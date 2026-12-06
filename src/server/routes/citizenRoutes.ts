import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import express from 'express';
import type { Response } from 'express';
import multer from 'multer';
import { and, desc, eq, gte, or, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  aiAnalysis,
  auditLog,
  dataDeletionRequests,
  hotspotAggregates,
  notifications,
  otpCodes,
  pointsLedger,
  redemptions,
  reportMedia,
  reports,
  rewards,
  users,
} from '../../db/schema.ts';
import { adminAuth } from '../../lib/firebase-admin.ts';
import {
  type AuthRequest,
  requireCitizen,
  signMediaAccessToken,
  signSessionToken,
} from '../middleware/auth.ts';
import {
  calculateReportPriority,
  computeCitizenBadges,
  computePerceptualFingerprint,
  evaluateDuplicateMatch,
  generateCode,
  normalizeIndianPlate,
  stripJpegExif,
} from '../domain/rules.ts';
import { analyzeEvidenceWithGemini, runCitizenAssistant } from '../services/geminiService.ts';

export const citizenRouter = express.Router();

const PRIVATE_UPLOAD_DIR = path.resolve(process.cwd(), 'private_uploads');
if (!fs.existsSync(PRIVATE_UPLOAD_DIR)) {
  fs.mkdirSync(PRIVATE_UPLOAD_DIR, { recursive: true });
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/quicktime']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 3 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.has(file.mimetype) || ALLOWED_VIDEO_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file format. Accepted: JPG, JPEG, PNG, MP4, MOV.'));
    }
  },
});

// Temporary staging map in memory for uploaded files before report submission (scoped per citizen)
interface StagedUpload {
  id: string;
  citizenId: number;
  fileName: string;
  mimeType: string;
  mediaType: 'IMAGE' | 'VIDEO';
  fileSize: number;
  storagePath: string;
  perceptualHash: string;
  exifStripped: boolean;
  createdAt: number;
}
const stagedUploads = new Map<string, StagedUpload>();

function sanitizeUser(u: typeof users.$inferSelect) {
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    phone: u.phone,
    fullName: u.fullName,
    role: u.role,
    state: u.state,
    district: u.district,
    city: u.city,
    municipality: u.municipality,
    points: u.points,
    streakDays: u.streakDays,
    strikeCount: u.strikeCount,
    isBanned: u.isBanned,
    banExpiresAt: u.banExpiresAt,
    language: u.language,
    phoneVerified: u.phoneVerified,
    privacyConsent: u.privacyConsent,
    createdAt: u.createdAt,
  };
}

// 1. Send OTP (Twilio in prod if configured, console/dev OTP in dev)
citizenRouter.post('/auth/send-otp', async (req, res) => {
  try {
    const identifier = String(req.body?.identifier || '').trim().toLowerCase();
    const purpose = String(req.body?.purpose || 'REGISTRATION').toUpperCase();
    if (!identifier || identifier.length < 5) {
      return res.status(400).json({ error: 'Valid email or mobile number is required.' });
    }

    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await db.insert(otpCodes).values({
      identifier,
      codeHash,
      purpose,
      expiresAt,
      consumed: false,
    });

    const isTwilioConfigured = Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_PHONE_NUMBER
    );

    if (isTwilioConfigured && identifier.startsWith('+')) {
      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`;
      const body = new URLSearchParams({
        To: identifier,
        From: process.env.TWILIO_PHONE_NUMBER!,
        Body: `NAGARARAKSHA verification OTP: ${code}. Valid for 10 minutes.`,
      });
      await fetch(twilioUrl, {
        method: 'POST',
        headers: {
          Authorization:
            'Basic ' +
            Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
      });
      return res.json({
        sent: true,
        channel: 'SMS',
        message: 'OTP dispatched via SMS.',
      });
    }

    // Development mode console OTP (explicitly noted per spec)
    console.log(`[NAGARARAKSHA DEV OTP] Identifier: ${identifier} | Purpose: ${purpose} | Code: ${code}`);
    return res.json({
      sent: true,
      channel: 'DEV_CONSOLE',
      message: 'Development OTP generated (Twilio not configured in this environment).',
      devOtp: process.env.APP_ENV === 'production' ? undefined : code,
    });
  } catch (err) {
    console.error('Send OTP error:', err);
    return res.status(500).json({ error: 'Failed to generate OTP. Please try again.' });
  }
});

// 2. Citizen Registration (with OTP verification + bcrypt hashing)
citizenRouter.post('/auth/register', async (req, res) => {
  try {
    const {
      fullName,
      email,
      phone,
      password,
      state,
      district,
      city,
      municipality,
      privacyConsent,
      otpCode,
      language,
    } = req.body || {};

    if (!fullName || !email || !password || !state || !district || !city) {
      return res.status(400).json({ error: 'All required registration fields must be completed.' });
    }
    if (!privacyConsent) {
      return res.status(400).json({ error: 'Privacy consent under DPDP guidelines is mandatory.' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedPhone = phone ? String(phone).trim() : null;

    // Verify OTP against either phone or email
    const otpIdentifier = (normalizedPhone || normalizedEmail).toLowerCase();
    if (!otpCode) {
      return res.status(400).json({ error: 'Please enter the 6-digit verification OTP.' });
    }

    const otpRows = await db
      .select()
      .from(otpCodes)
      .where(
        and(
          or(eq(otpCodes.identifier, otpIdentifier), eq(otpCodes.identifier, normalizedEmail)),
          eq(otpCodes.consumed, false),
          gte(otpCodes.expiresAt, new Date())
        )
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    if (!otpRows.length) {
      return res.status(400).json({ error: 'OTP expired or not found. Please request a new OTP.' });
    }
    const otpValid = await bcrypt.compare(String(otpCode).trim(), otpRows[0].codeHash);
    if (!otpValid) {
      await db
        .update(otpCodes)
        .set({ attempts: otpRows[0].attempts + 1 })
        .where(eq(otpCodes.id, otpRows[0].id));
      return res.status(400).json({ error: 'Incorrect OTP code. Please verify and try again.' });
    }

    // Check duplicate citizen account
    const existing = await db
      .select()
      .from(users)
      .where(and(eq(users.email, normalizedEmail), eq(users.role, 'CITIZEN')))
      .limit(1);
    if (existing.length) {
      return res.status(409).json({ error: 'A citizen account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(String(password), 12);
    const uid = `citizen-${crypto.randomUUID()}`;

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        phone: normalizedPhone,
        passwordHash,
        fullName: String(fullName).trim(),
        role: 'CITIZEN',
        state: String(state),
        district: String(district),
        city: String(city),
        municipality: municipality ? String(municipality) : null,
        privacyConsent: true,
        phoneVerified: true,
        language: ['en', 'hi', 'te'].includes(language) ? language : 'en',
      })
      .returning();

    await db.update(otpCodes).set({ consumed: true }).where(eq(otpCodes.id, otpRows[0].id));

    await db.insert(notifications).values({
      userId: created.id,
      title: 'Welcome to NAGARARAKSHA',
      message: `Your citizen account for ${created.city}, ${created.state} is verified. Submit your first traffic violation report to earn civic points.`,
      type: 'INFO',
      link: '/citizen/report',
    });

    const token = signSessionToken({
      userId: created.id,
      uid: created.uid,
      role: 'CITIZEN',
      portal: 'citizen',
    });

    return res.status(201).json({ token, user: sanitizeUser(created) });
  } catch (err) {
    console.error('Citizen register error:', err);
    return res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

// 3. Citizen Login (with lockout protection)
citizenRouter.post('/auth/login', async (req, res) => {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    const password = String(req.body?.password || '');
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/phone and password are required.' });
    }

    const lower = identifier.toLowerCase();
    const rows = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.role, 'CITIZEN'),
          or(eq(users.email, lower), eq(users.phone, identifier))
        )
      )
      .limit(1);

    if (!rows.length || !rows[0].passwordHash) {
      return res.status(401).json({ error: 'Invalid citizen credentials.' });
    }

    const user = rows[0];
    const passwordHash = user.passwordHash;
    if (!passwordHash) {
      return res.status(401).json({ error: 'Invalid citizen credentials.' });
    }
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      const mins = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 60000);
      return res.status(423).json({
        error: `Account temporarily locked after repeated failed attempts. Try again in ${mins} minute(s).`,
      });
    }

    const valid = await bcrypt.compare(password, passwordHash);
    if (!valid) {
      const attempts = user.failedLoginAttempts + 1;
      const lockedUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
      await db
        .update(users)
        .set({ failedLoginAttempts: attempts, lockedUntil })
        .where(eq(users.id, user.id));
      return res.status(401).json({ error: 'Invalid citizen credentials.' });
    }

    await db
      .update(users)
      .set({ failedLoginAttempts: 0, lockedUntil: null })
      .where(eq(users.id, user.id));

    const token = signSessionToken({
      userId: user.id,
      uid: user.uid,
      role: 'CITIZEN',
      portal: 'citizen',
    });

    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Citizen login error:', err);
    return res.status(500).json({ error: 'Sign-in failed. Please try again.' });
  }
});

// 4. Citizen Google Sign-In (Firebase ID Token)
citizenRouter.post('/auth/google', async (req, res) => {
  try {
    const idToken = String(req.body?.idToken || '');
    if (!idToken) {
      return res.status(400).json({ error: 'Missing Google ID token.' });
    }
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email || `${decoded.uid}@citizen.nagararaksha.in`).toLowerCase();

    const existing = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email), eq(users.role, 'CITIZEN')))
      .limit(1);

    let citizen = existing[0];
    if (!citizen) {
      const [inserted] = await db
        .insert(users)
        .values({
          uid: `citizen-fb-${decoded.uid}`,
          email,
          fullName: decoded.name || 'Indian Citizen',
          role: 'CITIZEN',
          state: 'Delhi (NCT)',
          district: 'New Delhi',
          city: 'New Delhi',
          privacyConsent: true,
          phoneVerified: true,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { fullName: decoded.name || 'Indian Citizen' },
        })
        .returning();
      citizen = inserted;
    }

    const token = signSessionToken({
      userId: citizen.id,
      uid: citizen.uid,
      role: 'CITIZEN',
      portal: 'citizen',
    });

    return res.json({ token, user: sanitizeUser(citizen) });
  } catch (err) {
    console.error('Google citizen auth error:', err);
    return res.status(401).json({ error: 'Unable to verify Google account.' });
  }
});

// 5. Forgot Password Reset via OTP
citizenRouter.post('/auth/reset-password', async (req, res) => {
  try {
    const identifier = String(req.body?.identifier || '').trim().toLowerCase();
    const otpCode = String(req.body?.otpCode || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!identifier || !otpCode || newPassword.length < 8) {
      return res.status(400).json({ error: 'Identifier, valid OTP, and new password (8+ chars) are required.' });
    }

    const otpRows = await db
      .select()
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.identifier, identifier),
          eq(otpCodes.consumed, false),
          gte(otpCodes.expiresAt, new Date())
        )
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    if (!otpRows.length || !(await bcrypt.compare(otpCode, otpRows[0].codeHash))) {
      return res.status(400).json({ error: 'Invalid or expired OTP.' });
    }

    const hash = await bcrypt.hash(newPassword, 12);
    await db
      .update(users)
      .set({ passwordHash: hash, failedLoginAttempts: 0, lockedUntil: null })
      .where(and(eq(users.role, 'CITIZEN'), or(eq(users.email, identifier), eq(users.phone, identifier))));

    await db.update(otpCodes).set({ consumed: true }).where(eq(otpCodes.id, otpRows[0].id));
    return res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    console.error('Password reset error:', err);
    return res.status(500).json({ error: 'Password reset failed.' });
  }
});

// 6. Authenticated Citizen Profile
citizenRouter.get('/me', requireCitizen, async (req: AuthRequest, res: Response) => {
  const rows = await db.select().from(users).where(eq(users.id, req.currentUser!.id)).limit(1);
  return res.json({ user: sanitizeUser(rows[0]) });
});

citizenRouter.patch('/me', requireCitizen, async (req: AuthRequest, res: Response) => {
  try {
    const { fullName, phone, state, district, city, municipality, language } = req.body || {};
    const [updated] = await db
      .update(users)
      .set({
        fullName: fullName ? String(fullName).trim() : req.currentUser!.fullName,
        phone: phone !== undefined ? String(phone).trim() : req.currentUser!.phone,
        state: state ? String(state) : req.currentUser!.state,
        district: district ? String(district) : req.currentUser!.district,
        city: city ? String(city) : req.currentUser!.city,
        municipality: municipality !== undefined ? String(municipality) : req.currentUser!.municipality,
        language: ['en', 'hi', 'te'].includes(language) ? language : req.currentUser!.language,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.currentUser!.id))
      .returning();

    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    console.error('Update citizen profile error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// DPDP Act Data Deletion Request
citizenRouter.post('/data-deletion', requireCitizen, async (req: AuthRequest, res: Response) => {
  try {
    const reason = String(req.body?.reason || '').trim();
    if (!reason || reason.length < 5) {
      return res.status(400).json({ error: 'Please provide a brief reason for your data deletion request.' });
    }
    const [record] = await db
      .insert(dataDeletionRequests)
      .values({ userId: req.currentUser!.id, reason, status: 'REQUESTED' })
      .returning();

    await db.insert(auditLog).values({
      actorId: req.currentUser!.id,
      actorRole: 'CITIZEN',
      action: 'DPDP_DATA_DELETION_REQUESTED',
      entityType: 'USER',
      entityId: String(req.currentUser!.id),
      detailsJson: { requestId: record.id },
      ipAddress: req.ip || 'unknown',
    });

    return res.status(201).json({ request: record });
  } catch (err) {
    console.error('Data deletion request error:', err);
    return res.status(500).json({ error: 'Failed to submit deletion request.' });
  }
});

// 7. Citizen Dashboard (100% Real PostgreSQL Data)
citizenRouter.get('/dashboard', requireCitizen, async (req: AuthRequest, res: Response) => {
  try {
    const citizenId = req.currentUser!.id;
    const [freshUser] = await db.select().from(users).where(eq(users.id, citizenId)).limit(1);
    const myReports = await db
      .select()
      .from(reports)
      .where(eq(reports.citizenId, citizenId))
      .orderBy(desc(reports.createdAt));

    const totalReports = myReports.length;
    const verifiedReports = myReports.filter((r) => r.status === 'VERIFIED').length;
    const pendingReports = myReports.filter((r) =>
      ['PENDING', 'UNDER_REVIEW', 'NEEDS_EVIDENCE', 'ESCALATED'].includes(r.status)
    ).length;
    const rejectedReports = myReports.filter((r) => r.status === 'REJECTED').length;
    const finesResulted = myReports.filter((r) => r.fineIssued).length;

    // 7-day activity series
    const weeklyActivity: { day: string; reports: number; verified: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { weekday: 'short' });
      const dayReps = myReports.filter((r) => new Date(r.createdAt).toISOString().slice(0, 10) === iso);
      weeklyActivity.push({
        day: label,
        reports: dayReps.length,
        verified: dayReps.filter((r) => r.status === 'VERIFIED').length,
      });
    }

    // Leaderboard rank
    const allCitizens = await db
      .select({ id: users.id, points: users.points })
      .from(users)
      .where(eq(users.role, 'CITIZEN'))
      .orderBy(desc(users.points));
    const rank = allCitizens.findIndex((c) => c.id === citizenId) + 1;

    // Unread notifications
    const userNotifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, citizenId))
      .orderBy(desc(notifications.createdAt))
      .limit(10);

    // Anonymized public national traffic stats (NO PII, NO vehicle plates)
    const allReports = await db
      .select({ state: reports.state, status: reports.status, fineIssued: reports.fineIssued })
      .from(reports);
    const statesActive = new Set(allReports.map((r) => r.state)).size;

    const badges = computeCitizenBadges({
      verifiedReports,
      points: freshUser.points,
      streakDays: freshUser.streakDays,
      finesResulted,
    });

    return res.json({
      user: sanitizeUser(freshUser),
      kpis: {
        totalReports,
        verifiedReports,
        pendingReports,
        rejectedReports,
        finesResulted,
        points: freshUser.points,
        streakDays: freshUser.streakDays,
        leaderboardRank: rank || 1,
        totalCitizens: allCitizens.length,
      },
      badges,
      weeklyActivity,
      recentReports: myReports.slice(0, 6),
      notifications: userNotifs,
      unreadCount: userNotifs.filter((n) => !n.read).length,
      publicNationalStats: {
        totalReportsNationwide: allReports.length,
        verifiedNationwide: allReports.filter((r) => r.status === 'VERIFIED').length,
        challansIssuedNationwide: allReports.filter((r) => r.fineIssued).length,
        activeStatesCount: statesActive,
      },
    });
  } catch (err) {
    console.error('Citizen dashboard error:', err);
    return res.status(500).json({ error: 'Unable to load citizen dashboard.' });
  }
});

// 8. Upload Evidence Media (Images <= 10MB, Videos <= 50MB, EXIF Stripping + pHash)
citizenRouter.post(
  '/media/upload',
  requireCitizen,
  upload.array('files', 3),
  async (req: AuthRequest, res: Response) => {
    try {
      const files = (req.files as Express.Multer.File[]) || [];
      if (!files.length) {
        return res.status(400).json({ error: 'Please upload at least one image or video file.' });
      }

      const uploaded: Array<{
        uploadId: string;
        fileName: string;
        mimeType: string;
        mediaType: 'IMAGE' | 'VIDEO';
        fileSize: number;
        exifStripped: boolean;
        perceptualHash: string;
        previewDataUrl?: string;
      }> = [];

      for (const file of files) {
        const isVideo = ALLOWED_VIDEO_TYPES.has(file.mimetype);
        if (!isVideo && file.size > 10 * 1024 * 1024) {
          return res.status(400).json({ error: `Image "${file.originalname}" exceeds 10 MB limit.` });
        }
        if (isVideo && file.size > 50 * 1024 * 1024) {
          return res.status(400).json({ error: `Video "${file.originalname}" exceeds 50 MB limit.` });
        }

        let processedBuffer = file.buffer;
        let exifStripped = false;
        if (!isVideo && (file.mimetype === 'image/jpeg' || file.mimetype === 'image/jpg')) {
          const strippedRes = stripJpegExif(file.buffer);
          processedBuffer = strippedRes.cleaned;
          exifStripped = strippedRes.stripped;
        }

        const perceptualHash = computePerceptualFingerprint(processedBuffer);
        const uploadId = crypto.randomUUID();
        const ext = path.extname(file.originalname).toLowerCase() || (isVideo ? '.mp4' : '.jpg');
        const safeFileName = `${uploadId}${ext}`;
        const fullPath = path.resolve(PRIVATE_UPLOAD_DIR, safeFileName);
        if (!fullPath.startsWith(PRIVATE_UPLOAD_DIR + path.sep)) {
          return res.status(400).json({ error: 'Invalid filename.' });
        }
        fs.writeFileSync(fullPath, processedBuffer);

        stagedUploads.set(uploadId, {
          id: uploadId,
          citizenId: req.currentUser!.id,
          fileName: file.originalname,
          mimeType: file.mimetype,
          mediaType: isVideo ? 'VIDEO' : 'IMAGE',
          fileSize: processedBuffer.length,
          storagePath: fullPath,
          perceptualHash,
          exifStripped: isVideo ? true : exifStripped,
          createdAt: Date.now(),
        });

        uploaded.push({
          uploadId,
          fileName: file.originalname,
          mimeType: file.mimetype,
          mediaType: isVideo ? 'VIDEO' : 'IMAGE',
          fileSize: processedBuffer.length,
          exifStripped: isVideo ? true : exifStripped,
          perceptualHash,
          previewDataUrl:
            !isVideo && processedBuffer.length < 3 * 1024 * 1024
              ? `data:${file.mimetype};base64,${processedBuffer.toString('base64')}`
              : undefined,
        });
      }

      return res.json({ files: uploaded });
    } catch (err: unknown) {
      console.error('Upload error:', err);
      const message = err instanceof Error ? err.message : 'Evidence upload failed.';
      return res.status(400).json({ error: message });
    }
  }
);

// 9. AI Feature 1-5: Server-Side Gemini Vision ANPR + Violation + Quality + Authenticity Analysis
citizenRouter.post('/ai/analyze-evidence', requireCitizen, async (req: AuthRequest, res: Response) => {
  try {
    const uploadIds: string[] = Array.isArray(req.body?.uploadIds) ? req.body.uploadIds : [];
    const { state, city, address, notes } = req.body || {};

    if (!uploadIds.length) {
      return res.status(400).json({ error: 'Upload photographic or video evidence before running AI extraction.' });
    }

    const mediaParts: { mimeType: string; base64Data: string; mediaType: 'IMAGE' | 'VIDEO'; fileName: string }[] = [];
    for (const id of uploadIds.slice(0, 3)) {
      const staged = stagedUploads.get(id);
      if (!staged || staged.citizenId !== req.currentUser!.id) {
        return res.status(404).json({ error: 'Uploaded evidence file not found or expired. Please re-upload.' });
      }
      const resolved = path.resolve(staged.storagePath);
      if (!resolved.startsWith(PRIVATE_UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
        return res.status(404).json({ error: 'Evidence file unavailable on server.' });
      }
      const buf = fs.readFileSync(resolved);
      // Cap inline Gemini payload to 12MB per file
      if (buf.length > 12 * 1024 * 1024) {
        return res.status(400).json({
          error: 'Video file exceeds inline AI analysis limit (12MB). You may still submit it directly for Commissioner review.',
        });
      }
      mediaParts.push({
        mimeType: staged.mimeType,
        base64Data: buf.toString('base64'),
        mediaType: staged.mediaType,
        fileName: staged.fileName,
      });
    }

    const analysis = await analyzeEvidenceWithGemini({
      mediaParts,
      locationContext: { state, city, address },
      userNotes: notes,
    });

    return res.json({ analysis });
  } catch (err: unknown) {
    console.error('AI evidence analysis error:', err);
    const msg = err instanceof Error ? err.message : 'AI analysis failed.';
    return res.status(502).json({ error: `AI Vision service unavailable: ${msg}` });
  }
});

// 10. Submit Violation Report (with Server-Side Ban Check, Duplicate Detection & Priority Scoring)
citizenRouter.post('/reports', requireCitizen, async (req: AuthRequest, res: Response) => {
  try {
    const citizen = req.currentUser!;
    if (citizen.isBanned && citizen.banExpiresAt && new Date(citizen.banExpiresAt) > new Date()) {
      return res.status(403).json({
        error: 'Your account is currently suspended from submitting reports due to the 3-strike policy.',
        banExpiresAt: citizen.banExpiresAt,
      });
    }

    const {
      uploadIds = [],
      vehicleNumber,
      noPlate = false,
      violationCategory,
      notes,
      state,
      district,
      city,
      municipality,
      locality,
      roadStreet,
      address,
      latitude,
      longitude,
      aiResult,
    } = req.body || {};

    if (!violationCategory || !state || !district || !city || !address) {
      return res.status(400).json({ error: 'Location hierarchy, address, and violation category are required.' });
    }
    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return res.status(400).json({ error: 'Valid GPS coordinates (latitude and longitude) are required.' });
    }
    if (!noPlate && !vehicleNumber) {
      return res.status(400).json({ error: 'Enter the vehicle registration number or select "No Number Plate".' });
    }

    const normalizedPlate = noPlate ? null : normalizeIndianPlate(vehicleNumber);

    // Resolve uploaded files belonging to this citizen
    const resolvedUploads: StagedUpload[] = [];
    for (const id of Array.isArray(uploadIds) ? uploadIds.slice(0, 3) : []) {
      const staged = stagedUploads.get(String(id));
      if (staged && staged.citizenId === citizen.id) {
        resolvedUploads.push(staged);
      }
    }

    // Smart Duplicate Detection against recent 24h reports in same state
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentStateReports = await db
      .select()
      .from(reports)
      .where(and(eq(reports.state, String(state)), gte(reports.createdAt, since24h)))
      .orderBy(desc(reports.createdAt))
      .limit(100);

    let duplicateGroupId: string | null = null;
    let duplicateMatchInfo: { matchedCode: string; score: number; reasons: string[] } | null = null;
    const primaryHash = resolvedUploads[0]?.perceptualHash || null;

    for (const existing of recentStateReports) {
      const existingMedia = await db
        .select({ perceptualHash: reportMedia.perceptualHash })
        .from(reportMedia)
        .where(eq(reportMedia.reportId, existing.id))
        .limit(1);

      const dupCheck = evaluateDuplicateMatch(
        {
          vehicleNumber: normalizedPlate,
          latitude,
          longitude,
          createdAt: new Date(),
          perceptualHash: primaryHash,
        },
        {
          id: existing.id,
          reportCode: existing.reportCode,
          vehicleNumber: existing.vehicleNumber,
          latitude: existing.latitude,
          longitude: existing.longitude,
          createdAt: existing.createdAt,
          perceptualHash: existingMedia[0]?.perceptualHash,
          duplicateGroupId: existing.duplicateGroupId,
        }
      );

      if (dupCheck.isProbableDuplicate) {
        duplicateGroupId = existing.duplicateGroupId || `DUP-${existing.reportCode}`;
        duplicateMatchInfo = {
          matchedCode: existing.reportCode,
          score: dupCheck.score,
          reasons: dupCheck.reasons,
        };
        if (!existing.duplicateGroupId) {
          await db
            .update(reports)
            .set({ duplicateGroupId })
            .where(eq(reports.id, existing.id));
        }
        break;
      }
    }

    // Check repeat vehicle count & nearby hotspot density for prioritization
    let repeatCount = 0;
    if (normalizedPlate) {
      const priorVerified = await db
        .select({ cnt: sql<number>`count(*)::int` })
        .from(reports)
        .where(and(eq(reports.vehicleNumber, normalizedPlate), eq(reports.status, 'VERIFIED')));
      repeatCount = priorVerified[0]?.cnt || 0;
    }

    const priority = calculateReportPriority({
      violationCategory: String(violationCategory),
      evidenceQualityScore: Number(aiResult?.evidenceQualityScore) || 70,
      ageHours: 0,
      repeatVehicleCount: repeatCount,
      nearbyHotspotCount: recentStateReports.filter((r) => r.city === city).length,
      noPlate: Boolean(noPlate),
    });

    const reportCode = generateCode('NR');
    const [createdReport] = await db
      .insert(reports)
      .values({
        reportCode,
        citizenId: citizen.id,
        vehicleNumber: normalizedPlate,
        noPlate: Boolean(noPlate),
        violationCategory: String(violationCategory),
        notes: notes ? String(notes).trim() : null,
        state: String(state),
        district: String(district),
        city: String(city),
        municipality: municipality ? String(municipality) : null,
        locality: locality ? String(locality) : null,
        roadStreet: roadStreet ? String(roadStreet) : null,
        address: String(address).trim(),
        latitude,
        longitude,
        status: duplicateGroupId ? 'UNDER_REVIEW' : 'PENDING',
        priorityScore: priority.score,
        priorityReason: duplicateMatchInfo
          ? `${priority.reason} · Probable duplicate of ${duplicateMatchInfo.matchedCode}`
          : priority.reason,
        duplicateGroupId,
        isRepeatVehicle: repeatCount >= 1,
      })
      .returning();

    // Save uploaded media rows
    for (const u of resolvedUploads) {
      await db.insert(reportMedia).values({
        reportId: createdReport.id,
        fileName: u.fileName,
        mimeType: u.mimeType,
        mediaType: u.mediaType,
        fileSize: u.fileSize,
        storagePath: u.storagePath,
        perceptualHash: u.perceptualHash,
        exifStripped: u.exifStripped,
      });
      stagedUploads.delete(u.id);
    }

    // Save AI analysis if provided
    if (aiResult && typeof aiResult === 'object') {
      await db.insert(aiAnalysis).values({
        reportId: createdReport.id,
        detectedPlate: aiResult.detectedPlate || null,
        plateConfidence: Number(aiResult.plateConfidence) || 0,
        multipleVehicles: Boolean(aiResult.multipleVehicles),
        candidateVehiclesJson: aiResult.candidateVehicles || [],
        suggestedViolation: aiResult.suggestedViolation || violationCategory,
        violationConfidence: Number(aiResult.violationConfidence) || 0,
        visualObservations: aiResult.visualObservations || null,
        evidenceQualityScore: Number(aiResult.evidenceQualityScore) || 70,
        qualitySuggestionsJson: aiResult.qualitySuggestions || [],
        authenticityFlag: aiResult.authenticityFlag || 'CLEAR',
        authenticityNotes: aiResult.authenticityNotes || null,
        videoSummary: aiResult.videoSummary || null,
        neutralSummary: aiResult.neutralSummary || null,
        needsHumanReview: true,
        rawModelOutputJson: aiResult,
      });
    }

    // Update hotspot aggregates
    const existingHotspot = await db
      .select()
      .from(hotspotAggregates)
      .where(
        and(
          eq(hotspotAggregates.state, String(state)),
          eq(hotspotAggregates.city, String(city)),
          eq(hotspotAggregates.violationCategory, String(violationCategory))
        )
      )
      .limit(1);

    if (existingHotspot.length) {
      await db
        .update(hotspotAggregates)
        .set({
          reportCount: existingHotspot[0].reportCount + 1,
          riskScore: Math.min(99, existingHotspot[0].riskScore + 2),
          updatedAt: new Date(),
        })
        .where(eq(hotspotAggregates.id, existingHotspot[0].id));
    } else {
      await db.insert(hotspotAggregates).values({
        state: String(state),
        district: String(district),
        city: String(city),
        locality: locality ? String(locality) : String(city),
        latitude,
        longitude,
        violationCategory: String(violationCategory),
        reportCount: 1,
        verifiedCount: 0,
        riskScore: 48,
      });
    }

    await db.insert(notifications).values({
      userId: citizen.id,
      title: 'Violation Report Submitted',
      message: duplicateMatchInfo
        ? `Report ${reportCode} submitted and grouped for Commissioner duplicate review (${duplicateMatchInfo.matchedCode}).`
        : `Report ${reportCode} has been routed to ${city}, ${state} Traffic Authorities for review.`,
      type: 'INFO',
      link: '/citizen/reports',
    });

    return res.status(201).json({
      report: createdReport,
      duplicateAlert: duplicateMatchInfo,
    });
  } catch (err) {
    console.error('Submit report error:', err);
    return res.status(500).json({ error: 'Failed to submit traffic violation report.' });
  }
});

// 11. Citizen's Own Reports (with Signed Media URLs)
citizenRouter.get('/reports', requireCitizen, async (req: AuthRequest, res: Response) => {
  try {
    const citizenId = req.currentUser!.id;
    const rows = await db
      .select()
      .from(reports)
      .where(eq(reports.citizenId, citizenId))
      .orderBy(desc(reports.createdAt));

    const enriched = await Promise.all(
      rows.map(async (rep) => {
        const media = await db.select().from(reportMedia).where(eq(reportMedia.reportId, rep.id));
        const analyses = await db.select().from(aiAnalysis).where(eq(aiAnalysis.reportId, rep.id)).limit(1);
        return {
          ...rep,
          media: media.map((m) => ({
            id: m.id,
            fileName: m.fileName,
            mediaType: m.mediaType,
            mimeType: m.mimeType,
            exifStripped: m.exifStripped,
            signedUrl: m.publicUrl || `/api/media/${m.id}?token=${signMediaAccessToken(m.id, citizenId, 'CITIZEN')}`,
          })),
          aiAnalysis: analyses[0] || null,
        };
      })
    );

    return res.json({ reports: enriched });
  } catch (err) {
    console.error('List citizen reports error:', err);
    return res.status(500).json({ error: 'Failed to load your reports.' });
  }
});

// 12. Points Ledger, Funded Rewards & Redemption
citizenRouter.get('/rewards', requireCitizen, async (req: AuthRequest, res: Response) => {
  try {
    const citizenId = req.currentUser!.id;
    const [freshUser] = await db.select().from(users).where(eq(users.id, citizenId)).limit(1);
    const catalogue = await db
      .select()
      .from(rewards)
      .where(and(eq(rewards.active, true), eq(rewards.fundingVerified, true)))
      .orderBy(rewards.pointsCost);
    const ledger = await db
      .select()
      .from(pointsLedger)
      .where(eq(pointsLedger.userId, citizenId))
      .orderBy(desc(pointsLedger.createdAt))
      .limit(40);
    const userRedemptions = await db
      .select({
        id: redemptions.id,
        pointsSpent: redemptions.pointsSpent,
        status: redemptions.status,
        voucherCode: redemptions.voucherCode,
        reviewNote: redemptions.reviewNote,
        createdAt: redemptions.createdAt,
        rewardTitle: rewards.title,
        rewardCategory: rewards.category,
      })
      .from(redemptions)
      .innerJoin(rewards, eq(redemptions.rewardId, rewards.id))
      .where(eq(redemptions.userId, citizenId))
      .orderBy(desc(redemptions.createdAt));

    return res.json({
      points: freshUser.points,
      isBanned: freshUser.isBanned,
      banExpiresAt: freshUser.banExpiresAt,
      catalogue,
      ledger,
      redemptions: userRedemptions,
    });
  } catch (err) {
    console.error('Load rewards error:', err);
    return res.status(500).json({ error: 'Failed to load rewards.' });
  }
});

citizenRouter.post('/rewards/redeem', requireCitizen, async (req: AuthRequest, res: Response) => {
  try {
    const citizenId = req.currentUser!.id;
    const rewardId = Number(req.body?.rewardId);
    if (!rewardId) return res.status(400).json({ error: 'Reward ID is required.' });

    const [freshUser] = await db.select().from(users).where(eq(users.id, citizenId)).limit(1);
    if (freshUser.isBanned && freshUser.banExpiresAt && new Date(freshUser.banExpiresAt) > new Date()) {
      return res.status(403).json({ error: 'Banned accounts cannot redeem rewards until the ban expires.' });
    }

    const [reward] = await db.select().from(rewards).where(eq(rewards.id, rewardId)).limit(1);
    if (!reward || !reward.active || !reward.fundingVerified) {
      return res.status(404).json({ error: 'Reward not currently available.' });
    }
    if (reward.stockAvailable <= 0) {
      return res.status(400).json({ error: 'This reward is currently out of stock.' });
    }
    if (freshUser.points < reward.pointsCost) {
      return res.status(400).json({
        error: `Insufficient points. Need ${reward.pointsCost} pts, available: ${freshUser.points} pts.`,
      });
    }

    const newBalance = freshUser.points - reward.pointsCost;
    const [redemption] = await db.transaction(async (tx) => {
      await tx.update(users).set({ points: newBalance }).where(eq(users.id, citizenId));
      await tx
        .update(rewards)
        .set({ stockAvailable: reward.stockAvailable - 1 })
        .where(eq(rewards.id, reward.id));
      await tx.insert(pointsLedger).values({
        userId: citizenId,
        delta: -reward.pointsCost,
        reason: `Reward redemption requested: ${reward.title}`,
        balanceAfter: newBalance,
      });
      const created = await tx
        .insert(redemptions)
        .values({
          userId: citizenId,
          rewardId: reward.id,
          pointsSpent: reward.pointsCost,
          status: 'PENDING',
        })
        .returning();
      await tx.insert(notifications).values({
        userId: citizenId,
        title: 'Redemption Request Submitted',
        message: `Your request for "${reward.title}" (${reward.pointsCost} pts) is pending Commissioner approval.`,
        type: 'REWARD',
        link: '/citizen/rewards',
      });
      return created;
    });

    return res.status(201).json({ redemption, newBalance });
  } catch (err) {
    console.error('Redeem reward error:', err);
    return res.status(500).json({ error: 'Failed to process redemption.' });
  }
});

// 13. Anonymized Leaderboard (Daily & Monthly Champions)
citizenRouter.get('/leaderboard', requireCitizen, async (req: AuthRequest, res: Response) => {
  try {
    const stateFilter = req.query.state ? String(req.query.state) : null;
    const rows = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        city: users.city,
        state: users.state,
        points: users.points,
        streakDays: users.streakDays,
      })
      .from(users)
      .where(
        stateFilter
          ? and(eq(users.role, 'CITIZEN'), eq(users.state, stateFilter))
          : eq(users.role, 'CITIZEN')
      )
      .orderBy(desc(users.points))
      .limit(25);

    // Anonymize last name to initial for public privacy compliance
    const leaderboard = rows.map((r, idx) => {
      const parts = r.fullName.trim().split(/\s+/);
      const displayName =
        parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
      return {
        rank: idx + 1,
        displayName,
        city: r.city,
        state: r.state,
        points: r.points,
        streakDays: r.streakDays,
        isCurrentUser: r.id === req.currentUser!.id,
      };
    });

    return res.json({
      leaderboard,
      monthlyChampion: leaderboard[0] || null,
    });
  } catch (err) {
    console.error('Leaderboard error:', err);
    return res.status(500).json({ error: 'Failed to load leaderboard.' });
  }
});

// 14. Notifications
citizenRouter.get('/notifications', requireCitizen, async (req: AuthRequest, res: Response) => {
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, req.currentUser!.id))
    .orderBy(desc(notifications.createdAt))
    .limit(50);
  return res.json({ notifications: rows });
});

citizenRouter.post('/notifications/read-all', requireCitizen, async (req: AuthRequest, res: Response) => {
  await db
    .update(notifications)
    .set({ read: true })
    .where(eq(notifications.userId, req.currentUser!.id));
  return res.json({ success: true });
});

// 15. AI Feature 8: Conversational Citizen Report Assistant (EN / HI / TE)
citizenRouter.post('/ai/assistant', requireCitizen, async (req: AuthRequest, res: Response) => {
  try {
    const question = String(req.body?.question || '').trim();
    const langRaw = String(req.body?.language || req.currentUser!.language || 'en');
    const language: 'en' | 'hi' | 'te' = langRaw === 'hi' || langRaw === 'te' ? langRaw : 'en';

    if (!question) {
      return res.status(400).json({ error: 'Please enter a question.' });
    }

    const recent = await db
      .select({
        reportCode: reports.reportCode,
        category: reports.violationCategory,
        status: reports.status,
        rejectionReason: reports.rejectionReason,
      })
      .from(reports)
      .where(eq(reports.citizenId, req.currentUser!.id))
      .orderBy(desc(reports.createdAt))
      .limit(5);

    const answer = await runCitizenAssistant({
      question,
      language,
      citizenContext: {
        fullName: req.currentUser!.fullName,
        city: req.currentUser!.city,
        state: req.currentUser!.state,
        points: req.currentUser!.points,
        streakDays: req.currentUser!.streakDays,
        recentReports: recent,
      },
    });

    return res.json({ answer, language });
  } catch (err: unknown) {
    console.error('Citizen AI assistant error:', err);
    const msg = err instanceof Error ? err.message : 'Assistant error';
    return res.status(502).json({ error: `AI Guide unavailable: ${msg}` });
  }
});
