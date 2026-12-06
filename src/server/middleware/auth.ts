import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { users, auditLog } from '../../db/schema.ts';
import { adminAuth } from '../../lib/firebase-admin.ts';
import { isAuthorityRole } from '../domain/rules.ts';

// Session signing key from env with secure in-memory ephemeral fallback (never hardcoded)
const SESSION_SECRET = process.env.SECRET_KEY || crypto.randomBytes(32).toString('hex');

export interface AuthenticatedUser {
  id: number;
  uid: string;
  email: string;
  phone: string | null;
  fullName: string;
  role: string;
  badgeNumber: string | null;
  designation: string | null;
  state: string;
  district: string;
  city: string;
  municipality: string | null;
  departmentId: number | null;
  jurisdictionId: number | null;
  jurisdictionLevel: string | null;
  points: number;
  streakDays: number;
  strikeCount: number;
  isBanned: boolean;
  banExpiresAt: Date | null;
  language: string;
  phoneVerified: boolean;
}

export interface AuthRequest extends Request {
  currentUser?: AuthenticatedUser;
}

export function signSessionToken(payload: { userId: number; uid: string; role: string; portal: 'citizen' | 'authority' }) {
  return jwt.sign(payload, SESSION_SECRET, { expiresIn: '24h' });
}

export function signMediaAccessToken(mediaId: number, userId: number, role: string): string {
  return jwt.sign({ mediaId, userId, role, scope: 'media' }, SESSION_SECRET, { expiresIn: '30m' });
}

export function verifyMediaAccessToken(token: string): { mediaId: number; userId: number; role: string } | null {
  try {
    const decoded = jwt.verify(token, SESSION_SECRET) as {
      mediaId: number;
      userId: number;
      role: string;
      scope: string;
    };
    if (decoded.scope !== 'media') return null;
    return { mediaId: decoded.mediaId, userId: decoded.userId, role: decoded.role };
  } catch {
    return null;
  }
}

async function resolveUserFromRequest(req: Request, expectedPortal: 'citizen' | 'authority'): Promise<{
  user: AuthenticatedUser | null;
  tokenPortal?: string;
  error?: string;
}> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { user: null, error: 'Missing Authorization Bearer token' };
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return { user: null, error: 'Empty token' };
  }

  // 1. Try server-signed JWT first
  try {
    const decoded = jwt.verify(token, SESSION_SECRET) as {
      userId: number;
      uid: string;
      role: string;
      portal: 'citizen' | 'authority';
    };
    const rows = await db.select().from(users).where(eq(users.id, decoded.userId)).limit(1);
    if (!rows.length) return { user: null, error: 'Account not found' };
    const u = rows[0];
    return { user: u, tokenPortal: decoded.portal };
  } catch {
    // 2. Fallback to Firebase ID Token verification
    try {
      const fbDecoded = await adminAuth.verifyIdToken(token);
      const rows = await db.select().from(users).where(eq(users.uid, fbDecoded.uid)).limit(1);
      if (rows.length) {
        return { user: rows[0], tokenPortal: isAuthorityRole(rows[0].role) ? 'authority' : 'citizen' };
      }
      if (expectedPortal === 'citizen') {
        // Safely upsert Firebase citizen profile on first authenticated call
        const inserted = await db
          .insert(users)
          .values({
            uid: fbDecoded.uid,
            email: fbDecoded.email || `${fbDecoded.uid}@citizen.nagararaksha.in`,
            fullName: fbDecoded.name || 'Indian Citizen',
            role: 'CITIZEN',
            state: 'Delhi (NCT)',
            district: 'New Delhi',
            city: 'New Delhi',
            privacyConsent: true,
            phoneVerified: true,
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: { email: fbDecoded.email || `${fbDecoded.uid}@citizen.nagararaksha.in` },
          })
          .returning();
        return { user: inserted[0], tokenPortal: 'citizen' };
      }
      return { user: null, error: 'Not a provisioned government officer account' };
    } catch {
      return { user: null, error: 'Invalid or expired authentication token' };
    }
  }
}

export async function requireCitizen(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { user, error } = await resolveUserFromRequest(req, 'citizen');
    if (!user) {
      return res.status(401).json({ error: error || 'Unauthorized' });
    }
    if (user.role !== 'CITIZEN') {
      return res.status(403).json({
        error: 'Government accounts must sign in through the dedicated Authority Portal.',
      });
    }
    // Auto-clear expired bans
    if (user.isBanned && user.banExpiresAt && new Date(user.banExpiresAt) <= new Date()) {
      await db
        .update(users)
        .set({ isBanned: false, banExpiresAt: null })
        .where(eq(users.id, user.id));
      user.isBanned = false;
      user.banExpiresAt = null;
    }
    req.currentUser = user;
    next();
  } catch (err) {
    console.error('Citizen auth error:', err);
    return res.status(401).json({ error: 'Authentication verification failed' });
  }
}

export async function requireAuthority(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { user, tokenPortal, error } = await resolveUserFromRequest(req, 'authority');
    if (!user) {
      return res.status(401).json({ error: error || 'Authority authentication required' });
    }
    // STRICT ROLE SEPARATION: Citizens can NEVER access government endpoints
    if (!isAuthorityRole(user.role) || tokenPortal === 'citizen') {
      await db.insert(auditLog).values({
        actorId: user.id,
        actorRole: user.role,
        action: 'UNAUTHORIZED_AUTHORITY_ACCESS_BLOCKED',
        entityType: 'SECURITY',
        entityId: req.path,
        detailsJson: { method: req.method, path: req.originalUrl },
        ipAddress: req.ip || 'unknown',
      });
      return res.status(403).json({
        error: 'Access Denied: Authorized Traffic Enforcement credentials are required.',
      });
    }
    req.currentUser = user;
    next();
  } catch (err) {
    console.error('Authority auth error:', err);
    return res.status(401).json({ error: 'Authority authentication verification failed' });
  }
}

export function requireAdminAuthority(req: AuthRequest, res: Response, next: NextFunction) {
  const user = req.currentUser;
  if (!user || (user.role !== 'NATIONAL_ADMIN' && user.role !== 'STATE_ADMIN')) {
    return res.status(403).json({
      error: 'Administrator privileges (State or National Admin) required for this operation.',
    });
  }
  next();
}
