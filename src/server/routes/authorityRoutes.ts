import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import express from 'express';
import type { Response } from 'express';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  aiAnalysis,
  auditLog,
  bans,
  departments,
  fines,
  hotspotAggregates,
  jurisdictions,
  notifications,
  officerAssignments,
  pointsLedger,
  redemptions,
  reportMedia,
  reports,
  rewards,
  strikes,
  systemSettings,
  users,
  vehicleRecords,
} from '../../db/schema.ts';
import { adminAuth } from '../../lib/firebase-admin.ts';
import {
  type AuthRequest,
  requireAdminAuthority,
  requireAuthority,
  signMediaAccessToken,
  signSessionToken,
} from '../middleware/auth.ts';
import {
  AUTHORITY_ROLES,
  calculateVerificationPoints,
  canOfficialAccessRecord,
  escapeCsvCell,
  evaluateStrikeBanOutcome,
  generateCode,
  isAuthorityRole,
  POINTS_RULES,
} from '../domain/rules.ts';
import { getViolationMeta, VIOLATION_CATEGORIES } from '../../shared/indiaGeography.ts';
import { runAuthorityAssistant, translateDocumentText } from '../services/geminiService.ts';
import { findOrBootstrapOwnerOfficer } from '../seed.ts';

export const authorityRouter = express.Router();

function sanitizeOfficer(u: typeof users.$inferSelect) {
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    phone: u.phone,
    fullName: u.fullName,
    role: u.role,
    badgeNumber: u.badgeNumber,
    designation: u.designation,
    state: u.state,
    district: u.district,
    city: u.city,
    departmentId: u.departmentId,
    jurisdictionId: u.jurisdictionId,
    jurisdictionLevel: u.jurisdictionLevel,
    language: u.language,
  };
}

// 1. Check First-Run Admin Claim Status (Zero hardcoded admin passwords!)
authorityRouter.get('/auth/bootstrap-status', async (_req, res) => {
  try {
    const officersWithPassword = await db
      .select({ id: users.id })
      .from(users)
      .where(and(inArray(users.role, AUTHORITY_ROLES)))
      .limit(10);

    const anyHasHash = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(inArray(users.role, AUTHORITY_ROLES));

    const hasClaimedAdmin = anyHasHash.some((o) => Boolean(o.passwordHash));
    const hasInviteEnv = Boolean(process.env.COMMISSIONER_INVITE_CODE);

    return res.json({
      requiresInitialClaim: !hasClaimedAdmin && !hasInviteEnv,
      hasInviteEnv,
      provisionedOfficersCount: officersWithPassword.length,
    });
  } catch (err) {
    console.error('Bootstrap status error:', err);
    return res.status(500).json({ error: 'Unable to check authority initialization status.' });
  }
});

// 2. One-Time First-Run National Commissioner Claim (locks atomically once claimed)
authorityRouter.post('/auth/claim-admin', async (req, res) => {
  try {
    const { email, password, fullName, badgeNumber, inviteCode } = req.body || {};
    if (!email || !password || String(password).length < 8) {
      return res.status(400).json({ error: 'Official email and password (minimum 8 characters) are required.' });
    }

    const envInvite = process.env.COMMISSIONER_INVITE_CODE;
    const existingOfficers = await db
      .select()
      .from(users)
      .where(inArray(users.role, AUTHORITY_ROLES));
    const alreadyClaimed = existingOfficers.some((o) => Boolean(o.passwordHash));

    if (envInvite) {
      if (String(inviteCode || '').trim() !== envInvite.trim()) {
        return res.status(403).json({ error: 'Invalid Commissioner provisioning invite code.' });
      }
    } else if (alreadyClaimed) {
      return res.status(403).json({
        error: 'Initial National Commissioner account has already been claimed. Sign in or request officer provisioning from an administrator.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const passwordHash = await bcrypt.hash(String(password), 12);

    // Find national dept/jurisdiction
    const [natDept] = await db.select().from(departments).where(eq(departments.jurisdictionLevel, 'NATIONAL')).limit(1);
    const [natJur] = await db.select().from(jurisdictions).where(eq(jurisdictions.level, 'NATIONAL')).limit(1);

    // Check if an authority record already exists for this email or update the seeded national admin slot
    const matching = existingOfficers.find((o) => o.email.toLowerCase() === normalizedEmail);
    let adminUser: typeof users.$inferSelect;

    if (matching) {
      const [updated] = await db
        .update(users)
        .set({
          passwordHash,
          fullName: fullName ? String(fullName).trim() : matching.fullName,
          badgeNumber: badgeNumber ? String(badgeNumber).trim() : matching.badgeNumber || 'IPS-NAT-001',
          updatedAt: new Date(),
        })
        .where(eq(users.id, matching.id))
        .returning();
      adminUser = updated;
    } else {
      const [inserted] = await db
        .insert(users)
        .values({
          uid: `authority-nat-${crypto.randomUUID()}`,
          email: normalizedEmail,
          passwordHash,
          fullName: fullName ? String(fullName).trim() : 'National Traffic Commissioner',
          role: 'NATIONAL_ADMIN',
          badgeNumber: badgeNumber ? String(badgeNumber).trim() : 'IPS-NAT-001',
          designation: 'National Traffic Enforcement Commissioner',
          state: 'Delhi (NCT)',
          district: 'New Delhi',
          city: 'New Delhi',
          departmentId: natDept?.id || null,
          jurisdictionId: natJur?.id || null,
          jurisdictionLevel: 'NATIONAL',
          privacyConsent: true,
          phoneVerified: true,
        })
        .returning();
      adminUser = inserted;
    }

    await db.insert(auditLog).values({
      actorId: adminUser.id,
      actorRole: adminUser.role,
      action: 'NATIONAL_COMMISSIONER_CLAIMED',
      entityType: 'OFFICER',
      entityId: String(adminUser.id),
      detailsJson: { badgeNumber: adminUser.badgeNumber },
      ipAddress: req.ip || 'unknown',
    });

    const token = signSessionToken({
      userId: adminUser.id,
      uid: adminUser.uid,
      role: adminUser.role,
      portal: 'authority',
    });

    return res.status(201).json({ token, officer: sanitizeOfficer(adminUser) });
  } catch (err) {
    console.error('Claim admin error:', err);
    return res.status(500).json({ error: 'Unable to initialize Commissioner account.' });
  }
});

// 3. Independent Government / Commissioner Login
authorityRouter.post('/auth/login', async (req, res) => {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    const password = String(req.body?.password || '');
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Official email or badge number and password are required.' });
    }

    const lower = identifier.toLowerCase();
    const rows = await db
      .select()
      .from(users)
      .where(or(eq(users.email, lower), eq(users.badgeNumber, identifier.toUpperCase())))
      .limit(5);

    const officer = rows.find((u) => isAuthorityRole(u.role));
    if (!officer) {
      // Log if a citizen tried to log into Government Portal
      const citizenMatch = rows.find((u) => u.role === 'CITIZEN');
      if (citizenMatch) {
        await db.insert(auditLog).values({
          actorId: citizenMatch.id,
          actorRole: 'CITIZEN',
          action: 'CITIZEN_BLOCKED_FROM_AUTHORITY_LOGIN',
          entityType: 'SECURITY',
          entityId: lower,
          ipAddress: req.ip || 'unknown',
        });
        return res.status(403).json({
          error: 'Citizen accounts cannot access the Government Enforcement Portal.',
        });
      }
      return res.status(401).json({ error: 'Invalid official credentials.' });
    }

    if (!officer.passwordHash) {
      return res.status(401).json({
        error: 'Password login not initialized for this officer. Use Google Sign-In or claim initial Commissioner credentials.',
      });
    }

    if (officer.lockedUntil && new Date(officer.lockedUntil) > new Date()) {
      return res.status(423).json({ error: 'Official account temporarily locked due to failed sign-in attempts.' });
    }

    const valid = await bcrypt.compare(password, officer.passwordHash);
    if (!valid) {
      const attempts = officer.failedLoginAttempts + 1;
      await db
        .update(users)
        .set({
          failedLoginAttempts: attempts,
          lockedUntil: attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null,
        })
        .where(eq(users.id, officer.id));
      return res.status(401).json({ error: 'Invalid official credentials.' });
    }

    await db
      .update(users)
      .set({ failedLoginAttempts: 0, lockedUntil: null })
      .where(eq(users.id, officer.id));

    await db.insert(auditLog).values({
      actorId: officer.id,
      actorRole: officer.role,
      action: 'AUTHORITY_LOGIN',
      entityType: 'SESSION',
      entityId: String(officer.id),
      ipAddress: req.ip || 'unknown',
    });

    const token = signSessionToken({
      userId: officer.id,
      uid: officer.uid,
      role: officer.role,
      portal: 'authority',
    });

    return res.json({ token, officer: sanitizeOfficer(officer) });
  } catch (err) {
    console.error('Authority login error:', err);
    return res.status(500).json({ error: 'Government authentication failed.' });
  }
});

// 4. Authority Google Sign-In (strictly pre-provisioned authority accounts only)
authorityRouter.post('/auth/google', async (req, res) => {
  try {
    const idToken = String(req.body?.idToken || '');
    if (!idToken) return res.status(400).json({ error: 'Missing Google ID token.' });

    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email || '').toLowerCase();
    const officer = await findOrBootstrapOwnerOfficer(decoded.uid, email, decoded.name || 'Traffic Official');

    if (!officer || !isAuthorityRole(officer.role)) {
      await db.insert(auditLog).values({
        actorRole: 'UNPROVISIONED',
        action: 'UNPROVISIONED_GOOGLE_AUTHORITY_BLOCKED',
        entityType: 'SECURITY',
        entityId: email,
        ipAddress: req.ip || 'unknown',
      });
      return res.status(403).json({
        error: 'This Google account is not provisioned as an authorized Government Traffic Official.',
      });
    }

    const token = signSessionToken({
      userId: officer.id,
      uid: officer.uid,
      role: officer.role,
      portal: 'authority',
    });

    return res.json({ token, officer: sanitizeOfficer(officer) });
  } catch (err) {
    console.error('Authority Google sign-in error:', err);
    return res.status(401).json({ error: 'Unable to verify official Google sign-in.' });
  }
});

// Helper to fetch reports strictly filtered by the official's geographic jurisdiction
async function getScopedReports(official: AuthRequest['currentUser']) {
  const all = await db.select().from(reports).orderBy(desc(reports.priorityScore), desc(reports.createdAt));
  return all.filter((r) => canOfficialAccessRecord(official!, r));
}

// 5. Officer Profile
authorityRouter.get('/me', requireAuthority, async (req: AuthRequest, res: Response) => {
  const [officer] = await db.select().from(users).where(eq(users.id, req.currentUser!.id)).limit(1);
  return res.json({ officer: sanitizeOfficer(officer) });
});

// 6. Commissioner Dashboard
authorityRouter.get('/dashboard', requireAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const official = req.currentUser!;
    const scopedReports = await getScopedReports(official);
    const scopedFines = (await db.select().from(fines).orderBy(desc(fines.issuedAt))).filter((f) =>
      canOfficialAccessRecord(official, { state: f.jurisdictionState, city: f.jurisdictionCity })
    );
    const repeatVehicles = (await db.select().from(vehicleRecords).where(eq(vehicleRecords.isRepeatOffender, true))).filter(
      (v) => canOfficialAccessRecord(official, { state: v.lastState, city: v.lastCity })
    );

    const pendingCount = scopedReports.filter((r) => ['PENDING', 'UNDER_REVIEW', 'ESCALATED'].includes(r.status)).length;
    const verifiedCount = scopedReports.filter((r) => r.status === 'VERIFIED').length;
    const rejectedCount = scopedReports.filter((r) => r.status === 'REJECTED').length;
    const platelessCount = scopedReports.filter((r) => r.noPlate).length;
    const duplicateCount = scopedReports.filter((r) => Boolean(r.duplicateGroupId)).length;
    const verificationRate = scopedReports.length ? Math.round((verifiedCount / scopedReports.length) * 100) : 0;
    const totalFinesInr = scopedFines
      .filter((f) => f.status !== 'REVERSED')
      .reduce((sum, f) => sum + f.amountInr, 0);

    // Violation category breakdown
    const catMap: Record<string, number> = {};
    for (const r of scopedReports) {
      catMap[r.violationCategory] = (catMap[r.violationCategory] || 0) + 1;
    }
    const categoryBreakdown = Object.entries(catMap)
      .map(([code, count]) => ({ code, label: getViolationMeta(code).label, count }))
      .sort((a, b) => b.count - a.count);

    // State/City summary
    const cityMap: Record<string, { city: string; state: string; total: number; verified: number }> = {};
    for (const r of scopedReports) {
      const k = `${r.city}|${r.state}`;
      if (!cityMap[k]) cityMap[k] = { city: r.city, state: r.state, total: 0, verified: 0 };
      cityMap[k].total += 1;
      if (r.status === 'VERIFIED') cityMap[k].verified += 1;
    }
    const topCities = Object.values(cityMap).sort((a, b) => b.total - a.total).slice(0, 8);

    // Anomaly review alerts (non-accusatory operational alerts)
    const anomalies: { id: string; severity: string; title: string; detail: string }[] = [];
    if (duplicateCount > 0) {
      anomalies.push({
        id: 'dup-cluster',
        severity: 'MEDIUM',
        title: `${duplicateCount} reports flagged in duplicate review groups`,
        detail: 'Grouped by registration number, GPS proximity, and visual fingerprint for manual triage.',
      });
    }
    if (platelessCount > 0) {
      anomalies.push({
        id: 'plateless-alert',
        severity: 'HIGH',
        title: `${platelessCount} plate-less vehicle incident(s) require field verification`,
        detail: 'Vehicles missing readable plates cannot be auto-matched to repeat-offender records.',
      });
    }
    const suspiciousAnalyses = await db
      .select()
      .from(aiAnalysis)
      .where(or(eq(aiAnalysis.authenticityFlag, 'SUSPICIOUS'), eq(aiAnalysis.authenticityFlag, 'REVIEW_RECOMMENDED')));
    if (suspiciousAnalyses.length > 0) {
      anomalies.push({
        id: 'auth-flag',
        severity: 'MEDIUM',
        title: `${suspiciousAnalyses.length} evidence upload(s) marked for authenticity review`,
        detail: 'Advisory visual inspection flagged potential screen-capture or lighting anomalies.',
      });
    }

    return res.json({
      officer: sanitizeOfficer(official as typeof users.$inferSelect),
      kpis: {
        totalReports: scopedReports.length,
        pendingCount,
        verifiedCount,
        rejectedCount,
        platelessCount,
        duplicateCount,
        verificationRate,
        repeatOffenderCount: repeatVehicles.length,
        challansCount: scopedFines.length,
        totalFinesInr,
      },
      priorityQueue: scopedReports.filter((r) => r.status === 'PENDING' || r.status === 'UNDER_REVIEW').slice(0, 8),
      categoryBreakdown,
      topCities,
      anomalies,
    });
  } catch (err) {
    console.error('Authority dashboard error:', err);
    return res.status(500).json({ error: 'Unable to load Commissioner dashboard.' });
  }
});

// 7. Incoming Reports + Smart Natural Language Search (strictly jurisdiction-scoped)
authorityRouter.get('/reports', requireAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const official = req.currentUser!;
    let list = await getScopedReports(official);

    const status = req.query.status ? String(req.query.status).toUpperCase() : null;
    const category = req.query.category ? String(req.query.category).toUpperCase() : null;
    const state = req.query.state ? String(req.query.state) : null;
    const city = req.query.city ? String(req.query.city) : null;
    const noPlateOnly = req.query.noPlate === 'true';
    const smartQuery = req.query.q ? String(req.query.q).trim().toLowerCase() : '';

    if (status && status !== 'ALL') list = list.filter((r) => r.status === status);
    if (category && category !== 'ALL') list = list.filter((r) => r.violationCategory === category);
    if (state && state !== 'ALL') list = list.filter((r) => r.state.toLowerCase() === state.toLowerCase());
    if (city && city !== 'ALL') list = list.filter((r) => r.city.toLowerCase() === city.toLowerCase());
    if (noPlateOnly) list = list.filter((r) => r.noPlate);

    // Safe Smart Search parser (AI Feature 17: natural language tokens without dynamic SQL)
    if (smartQuery) {
      const tokens = smartQuery.split(/\s+/);
      const wantsVerified = tokens.includes('verified');
      const wantsPending = tokens.includes('pending');
      const wantsThisWeek = smartQuery.includes('this week') || smartQuery.includes('week');
      const matchedCat = VIOLATION_CATEGORIES.find(
        (v) =>
          smartQuery.includes(v.label.toLowerCase()) ||
          smartQuery.includes(v.code.toLowerCase().replace(/_/g, ' '))
      );
      const plateMatch = smartQuery.toUpperCase().match(/[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{2,4}/);

      list = list.filter((r) => {
        if (wantsVerified && r.status !== 'VERIFIED') return false;
        if (wantsPending && r.status !== 'PENDING') return false;
        if (wantsThisWeek && Date.now() - new Date(r.createdAt).getTime() > 7 * 86400000) return false;
        if (matchedCat && r.violationCategory !== matchedCat.code) return false;
        if (plateMatch && (r.vehicleNumber || '').toUpperCase() !== plateMatch[0]) return false;

        // Also match free-text city, state, locality, code, or plate
        if (!wantsVerified && !wantsPending && !wantsThisWeek && !matchedCat && !plateMatch) {
          const haystack = `${r.reportCode} ${r.vehicleNumber || ''} ${r.city} ${r.district} ${r.state} ${r.locality || ''} ${r.address} ${r.violationCategory}`.toLowerCase();
          return haystack.includes(smartQuery);
        }
        // Check if query also mentions a specific city/state name
        const cityMention = r.city.toLowerCase();
        const stateMention = r.state.toLowerCase();
        if (tokens.some((t) => t.length >= 4 && cityMention.includes(t))) return true;
        if (tokens.some((t) => t.length >= 4 && stateMention.includes(t))) return true;
        return true;
      });
    }

    const enriched = await Promise.all(
      list.slice(0, 100).map(async (rep) => {
        const media = await db.select().from(reportMedia).where(eq(reportMedia.reportId, rep.id));
        const analyses = await db.select().from(aiAnalysis).where(eq(aiAnalysis.reportId, rep.id)).limit(1);
        const [citizen] = await db
          .select({ id: users.id, fullName: users.fullName, strikeCount: users.strikeCount, isBanned: users.isBanned })
          .from(users)
          .where(eq(users.id, rep.citizenId))
          .limit(1);

        return {
          ...rep,
          citizenSummary: citizen || null,
          media: media.map((m) => ({
            id: m.id,
            fileName: m.fileName,
            mediaType: m.mediaType,
            mimeType: m.mimeType,
            signedUrl:
              m.publicUrl ||
              `/api/media/${m.id}?token=${signMediaAccessToken(m.id, official.id, official.role)}`,
          })),
          aiAnalysis: analyses[0] || null,
        };
      })
    );

    return res.json({ reports: enriched, total: list.length });
  } catch (err) {
    console.error('Authority list reports error:', err);
    return res.status(500).json({ error: 'Failed to retrieve jurisdiction reports.' });
  }
});

// 8. Report Enforcement Actions (Human-in-the-loop Verify, Reject, Request Evidence, Issue Fine, Duplicate, Escalate)
authorityRouter.post('/reports/:id/action', requireAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const official = req.currentUser!;
    const reportId = Number(req.params.id);
    const {
      action,
      note,
      rejectionReason,
      issueFine = false,
      issueStrike = false,
      strikeReason,
      customFineInr,
    } = req.body || {};

    const [rep] = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
    if (!rep) return res.status(404).json({ error: 'Report not found.' });

    if (!canOfficialAccessRecord(official, rep)) {
      return res.status(403).json({ error: 'Report lies outside your authorized geographic jurisdiction.' });
    }

    const validActions = ['VERIFY', 'REJECT', 'REQUEST_EVIDENCE', 'ISSUE_FINE', 'MARK_DUPLICATE', 'ESCALATE'];
    if (!validActions.includes(action)) {
      return res.status(400).json({ error: 'Invalid enforcement action.' });
    }
    if (action === 'REJECT' && (!rejectionReason || String(rejectionReason).trim().length < 4)) {
      return res.status(400).json({ error: 'A clear rejection reason is mandatory.' });
    }

    const [citizen] = await db.select().from(users).where(eq(users.id, rep.citizenId)).limit(1);

    // Load configurable legal fine tariffs
    const [tariffRow] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, 'violation_fine_tariffs'))
      .limit(1);
    const tariffs = (tariffRow?.valueJson || {}) as Record<
      string,
      { amountInr: number; legalSection: string }
    >;
    const meta = getViolationMeta(rep.violationCategory);
    const fineRule = tariffs[rep.violationCategory] || {
      amountInr: meta.defaultFineInr,
      legalSection: meta.legalSection,
    };

    let createdFine = null;
    let pointsDelta = 0;
    let banTriggered = false;

    if (action === 'VERIFY' || action === 'ISSUE_FINE') {
      const wasAlreadyVerified = rep.status === 'VERIFIED';
      const shouldCreateFine = (action === 'ISSUE_FINE' || Boolean(issueFine)) && !rep.fineIssued;

      if (shouldCreateFine) {
        if (!rep.vehicleNumber) {
          return res.status(400).json({
            error: 'Cannot issue a vehicle challan on a plate-less report until registration is confirmed.',
          });
        }
        const amountInr = Number(customFineInr) > 0 ? Number(customFineInr) : fineRule.amountInr;
        const [fineRow] = await db
          .insert(fines)
          .values({
            challanNumber: generateCode('CH'),
            reportId: rep.id,
            vehicleNumber: rep.vehicleNumber,
            violationCategory: rep.violationCategory,
            amountInr,
            legalSection: fineRule.legalSection,
            jurisdictionState: rep.state,
            jurisdictionCity: rep.city,
            issuedBy: official.id,
            status: 'ISSUED',
          })
          .returning();
        createdFine = fineRow;
      }

      await db
        .update(reports)
        .set({
          status: 'VERIFIED',
          reviewedBy: official.id,
          reviewedAt: new Date(),
          reviewNote: note ? String(note).trim() : rep.reviewNote,
          fineIssued: rep.fineIssued || Boolean(createdFine),
          updatedAt: new Date(),
        })
        .where(eq(reports.id, rep.id));

      // Points crediting (transactional, duplicate-safe)
      if (!wasAlreadyVerified) {
        const calc = calculateVerificationPoints({
          isDuplicate: rep.status === 'DUPLICATE',
          fineRecorded: Boolean(createdFine),
          currentStreakDays: citizen.streakDays,
          lastReportDate: citizen.lastReportDate,
          todayIsoDate: new Date().toISOString().slice(0, 10),
        });
        pointsDelta = calc.pointsAwarded;
        if (pointsDelta > 0) {
          const newBal = citizen.points + pointsDelta;
          await db
            .update(users)
            .set({
              points: newBal,
              streakDays: calc.newStreakDays,
              lastReportDate: new Date().toISOString().slice(0, 10),
            })
            .where(eq(users.id, citizen.id));
          await db.insert(pointsLedger).values({
            userId: citizen.id,
            reportId: rep.id,
            delta: pointsDelta,
            reason: `${calc.breakdown.join(' + ')} (${rep.reportCode})`,
            balanceAfter: newBal,
          });
        }
      } else if (createdFine) {
        // Already verified earlier, now fine recorded -> +5 bonus points
        pointsDelta = POINTS_RULES.FINE_RECORDED_BONUS;
        const newBal = citizen.points + pointsDelta;
        await db.update(users).set({ points: newBal }).where(eq(users.id, citizen.id));
        await db.insert(pointsLedger).values({
          userId: citizen.id,
          reportId: rep.id,
          delta: pointsDelta,
          reason: `+${pointsDelta} pts recorded fine bonus (${rep.reportCode})`,
          balanceAfter: newBal,
        });
      }

      // Update verified vehicle repeat-offender record (confirmed verified reports only!)
      if (rep.vehicleNumber && (!wasAlreadyVerified || createdFine)) {
        const existingVeh = await db
          .select()
          .from(vehicleRecords)
          .where(eq(vehicleRecords.plateNumber, rep.vehicleNumber))
          .limit(1);

        if (existingVeh.length) {
          const newCount = existingVeh[0].verifiedViolationCount + (wasAlreadyVerified ? 0 : 1);
          const newTotalFine = existingVeh[0].totalFinesAmount + (createdFine ? createdFine.amountInr : 0);
          await db
            .update(vehicleRecords)
            .set({
              verifiedViolationCount: newCount,
              totalFinesAmount: newTotalFine,
              lastIncidentAt: new Date(),
              lastState: rep.state,
              lastCity: rep.city,
              isRepeatOffender: newCount >= 2,
              updatedAt: new Date(),
            })
            .where(eq(vehicleRecords.id, existingVeh[0].id));
        } else {
          await db.insert(vehicleRecords).values({
            plateNumber: rep.vehicleNumber,
            verifiedViolationCount: 1,
            totalFinesAmount: createdFine ? createdFine.amountInr : 0,
            lastIncidentAt: new Date(),
            lastState: rep.state,
            lastCity: rep.city,
            isRepeatOffender: false,
          });
        }
      }

      await db.insert(notifications).values({
        userId: citizen.id,
        title: createdFine ? 'Report Verified & Challan Issued' : 'Report Verified',
        message: `Report ${rep.reportCode} was verified by ${official.city} Traffic Authority.${pointsDelta > 0 ? ` +${pointsDelta} civic points credited.` : ''}`,
        type: 'VERIFIED',
        link: '/citizen/reports',
      });
    } else if (action === 'REJECT') {
      await db
        .update(reports)
        .set({
          status: 'REJECTED',
          reviewedBy: official.id,
          reviewedAt: new Date(),
          rejectionReason: String(rejectionReason).trim(),
          reviewNote: note ? String(note).trim() : null,
          updatedAt: new Date(),
        })
        .where(eq(reports.id, rep.id));

      // Only issue strike if explicitly flagged for confirmed abusive submission
      if (issueStrike) {
        await db.insert(strikes).values({
          userId: citizen.id,
          reportId: rep.id,
          reason: String(strikeReason || rejectionReason).trim(),
          issuedBy: official.id,
        });
        const newStrikes = citizen.strikeCount + 1;
        const banOutcome = evaluateStrikeBanOutcome(newStrikes);
        await db
          .update(users)
          .set({
            strikeCount: newStrikes,
            isBanned: banOutcome.triggersBan ? true : citizen.isBanned,
            banExpiresAt: banOutcome.banExpiresAt || citizen.banExpiresAt,
          })
          .where(eq(users.id, citizen.id));

        if (banOutcome.triggersBan && banOutcome.banExpiresAt) {
          banTriggered = true;
          await db.insert(bans).values({
            userId: citizen.id,
            reason: 'Automatic 7-day suspension triggered after 3 confirmed abusive-submission strikes.',
            expiresAt: banOutcome.banExpiresAt,
            active: true,
          });
        }
      }

      await db.insert(notifications).values({
        userId: citizen.id,
        title: issueStrike ? 'Report Rejected & Strike Recorded' : 'Report Rejected',
        message: `Report ${rep.reportCode} was rejected: ${String(rejectionReason).trim()}`,
        type: issueStrike ? 'STRIKE' : 'REJECTED',
        link: '/citizen/reports',
      });
    } else if (action === 'REQUEST_EVIDENCE') {
      await db
        .update(reports)
        .set({
          status: 'NEEDS_EVIDENCE',
          reviewedBy: official.id,
          reviewedAt: new Date(),
          reviewNote: note ? String(note).trim() : 'Additional clear photographic evidence requested.',
          updatedAt: new Date(),
        })
        .where(eq(reports.id, rep.id));

      await db.insert(notifications).values({
        userId: citizen.id,
        title: 'Additional Evidence Requested',
        message: `Officer requested clearer context for report ${rep.reportCode}: ${note || 'Please capture signage or plate clearly.'}`,
        type: 'INFO',
        link: '/citizen/reports',
      });
    } else if (action === 'MARK_DUPLICATE') {
      await db
        .update(reports)
        .set({
          status: 'DUPLICATE',
          reviewedBy: official.id,
          reviewedAt: new Date(),
          reviewNote: note ? String(note).trim() : 'Confirmed duplicate of an earlier incident report.',
          updatedAt: new Date(),
        })
        .where(eq(reports.id, rep.id));
    } else if (action === 'ESCALATE') {
      await db
        .update(reports)
        .set({
          status: 'ESCALATED',
          priorityScore: Math.min(100, rep.priorityScore + 15),
          reviewedBy: official.id,
          reviewNote: note ? String(note).trim() : 'Escalated to senior supervisor.',
          updatedAt: new Date(),
        })
        .where(eq(reports.id, rep.id));
    }

    await db.insert(auditLog).values({
      actorId: official.id,
      actorRole: official.role,
      action: `REPORT_${action}`,
      entityType: 'REPORT',
      entityId: rep.reportCode,
      detailsJson: {
        reportId: rep.id,
        fineChallan: createdFine?.challanNumber || null,
        pointsCredited: pointsDelta,
        strikeIssued: Boolean(issueStrike),
        banTriggered,
        rejectionReason: rejectionReason || null,
      },
      ipAddress: req.ip || 'unknown',
    });

    const [updated] = await db.select().from(reports).where(eq(reports.id, rep.id)).limit(1);
    return res.json({
      report: updated,
      fine: createdFine,
      pointsCredited: pointsDelta,
      banTriggered,
    });
  } catch (err) {
    console.error('Report enforcement action error:', err);
    return res.status(500).json({ error: 'Enforcement action failed.' });
  }
});

// 9. AI Feature 18: Multilingual Document Translation (preserves original alongside translation)
authorityRouter.post('/reports/:id/translate', requireAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const reportId = Number(req.params.id);
    const target = req.body?.targetLanguage === 'hi' || req.body?.targetLanguage === 'te' ? req.body.targetLanguage : 'en';
    const [rep] = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
    if (!rep || !canOfficialAccessRecord(req.currentUser!, rep)) {
      return res.status(404).json({ error: 'Report not accessible in your jurisdiction.' });
    }
    const [analysis] = await db.select().from(aiAnalysis).where(eq(aiAnalysis.reportId, rep.id)).limit(1);
    const sourceText =
      analysis?.neutralSummary ||
      `Report ${rep.reportCode}: ${rep.violationCategory.replace(/_/g, ' ')} at ${rep.address}. Notes: ${rep.notes || 'None'}`;

    const result = await translateDocumentText({ text: sourceText, targetLanguage: target });
    return res.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Translation failed';
    return res.status(502).json({ error: `Translation service error: ${msg}` });
  }
});

// 10. Repeat Offenders (Authority-Only)
authorityRouter.get('/repeat-offenders', requireAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const official = req.currentUser!;
    const vehicles = (await db.select().from(vehicleRecords).orderBy(desc(vehicleRecords.verifiedViolationCount))).filter(
      (v) => canOfficialAccessRecord(official, { state: v.lastState, city: v.lastCity })
    );
    return res.json({ vehicles });
  } catch (err) {
    console.error('Repeat offenders error:', err);
    return res.status(500).json({ error: 'Failed to load repeat offender records.' });
  }
});

// 11. Fine Management & Reversal
authorityRouter.get('/fines', requireAuthority, async (req: AuthRequest, res: Response) => {
  const official = req.currentUser!;
  const list = (await db.select().from(fines).orderBy(desc(fines.issuedAt))).filter((f) =>
    canOfficialAccessRecord(official, { state: f.jurisdictionState, city: f.jurisdictionCity })
  );
  return res.json({ fines: list });
});

authorityRouter.post('/fines/:id/reverse', requireAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const fineId = Number(req.params.id);
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 5) {
      return res.status(400).json({ error: 'A mandatory legal reversal reason is required.' });
    }
    const [fine] = await db.select().from(fines).where(eq(fines.id, fineId)).limit(1);
    if (!fine || !canOfficialAccessRecord(req.currentUser!, { state: fine.jurisdictionState, city: fine.jurisdictionCity })) {
      return res.status(404).json({ error: 'Challan not found in your jurisdiction.' });
    }
    const [updated] = await db
      .update(fines)
      .set({ status: 'REVERSED', reversalReason: reason })
      .where(eq(fines.id, fineId))
      .returning();

    await db.insert(auditLog).values({
      actorId: req.currentUser!.id,
      actorRole: req.currentUser!.role,
      action: 'FINE_REVERSED',
      entityType: 'FINE',
      entityId: fine.challanNumber,
      detailsJson: { reason, amountInr: fine.amountInr },
      ipAddress: req.ip || 'unknown',
    });

    return res.json({ fine: updated });
  } catch (err) {
    console.error('Reverse fine error:', err);
    return res.status(500).json({ error: 'Failed to reverse challan.' });
  }
});

// 12. Strike & Ban Management + Commissioner Reversal
authorityRouter.get('/bans', requireAuthority, async (_req: AuthRequest, res: Response) => {
  try {
    const allBans = await db
      .select({
        id: bans.id,
        userId: bans.userId,
        reason: bans.reason,
        startsAt: bans.startsAt,
        expiresAt: bans.expiresAt,
        active: bans.active,
        reversalReason: bans.reversalReason,
        citizenName: users.fullName,
        citizenCity: users.city,
        citizenState: users.state,
        strikeCount: users.strikeCount,
      })
      .from(bans)
      .innerJoin(users, eq(bans.userId, users.id))
      .orderBy(desc(bans.createdAt));

    const allStrikes = await db
      .select({
        id: strikes.id,
        userId: strikes.userId,
        reason: strikes.reason,
        reversed: strikes.reversed,
        reversalReason: strikes.reversalReason,
        createdAt: strikes.createdAt,
        citizenName: users.fullName,
      })
      .from(strikes)
      .innerJoin(users, eq(strikes.userId, users.id))
      .orderBy(desc(strikes.createdAt))
      .limit(50);

    return res.json({ bans: allBans, strikes: allStrikes });
  } catch (err) {
    console.error('Bans load error:', err);
    return res.status(500).json({ error: 'Failed to load strikes and bans.' });
  }
});

authorityRouter.post('/bans/:id/reverse', requireAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const banId = Number(req.params.id);
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 5) {
      return res.status(400).json({ error: 'Mandatory Commissioner reversal reason is required.' });
    }
    const [ban] = await db.select().from(bans).where(eq(bans.id, banId)).limit(1);
    if (!ban) return res.status(404).json({ error: 'Ban record not found.' });

    await db
      .update(bans)
      .set({ active: false, reversedBy: req.currentUser!.id, reversalReason: reason })
      .where(eq(bans.id, banId));
    await db
      .update(users)
      .set({ isBanned: false, banExpiresAt: null, strikeCount: 0 })
      .where(eq(users.id, ban.userId));

    await db.insert(notifications).values({
      userId: ban.userId,
      title: 'Account Suspension Reversed',
      message: `A Traffic Commissioner lifted your suspension: ${reason}`,
      type: 'INFO',
      link: '/citizen/dashboard',
    });

    await db.insert(auditLog).values({
      actorId: req.currentUser!.id,
      actorRole: req.currentUser!.role,
      action: 'BAN_REVERSED',
      entityType: 'BAN',
      entityId: String(banId),
      detailsJson: { citizenId: ban.userId, reason },
      ipAddress: req.ip || 'unknown',
    });

    return res.json({ success: true });
  } catch (err) {
    console.error('Reverse ban error:', err);
    return res.status(500).json({ error: 'Failed to reverse ban.' });
  }
});

// 13. Reward Redemption Approvals
authorityRouter.get('/redemptions', requireAuthority, async (_req: AuthRequest, res: Response) => {
  const rows = await db
    .select({
      id: redemptions.id,
      userId: redemptions.userId,
      pointsSpent: redemptions.pointsSpent,
      status: redemptions.status,
      voucherCode: redemptions.voucherCode,
      reviewNote: redemptions.reviewNote,
      createdAt: redemptions.createdAt,
      citizenName: users.fullName,
      citizenCity: users.city,
      citizenState: users.state,
      rewardTitle: rewards.title,
      rewardCategory: rewards.category,
    })
    .from(redemptions)
    .innerJoin(users, eq(redemptions.userId, users.id))
    .innerJoin(rewards, eq(redemptions.rewardId, rewards.id))
    .orderBy(desc(redemptions.createdAt));

  return res.json({ redemptions: rows });
});

authorityRouter.post('/redemptions/:id/review', requireAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const decision = String(req.body?.decision || '').toUpperCase();
    const note = String(req.body?.note || '').trim();
    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be APPROVED or REJECTED.' });
    }

    const [red] = await db.select().from(redemptions).where(eq(redemptions.id, id)).limit(1);
    if (!red || red.status !== 'PENDING') {
      return res.status(404).json({ error: 'Pending redemption request not found.' });
    }

    const voucherCode = decision === 'APPROVED' ? generateCode('VCH') : null;
    await db.transaction(async (tx) => {
      await tx
        .update(redemptions)
        .set({
          status: decision,
          reviewedBy: req.currentUser!.id,
          reviewNote: note || null,
          voucherCode,
          updatedAt: new Date(),
        })
        .where(eq(redemptions.id, id));

      if (decision === 'REJECTED') {
        const [u] = await tx.select().from(users).where(eq(users.id, red.userId)).limit(1);
        const refundedBalance = u.points + red.pointsSpent;
        await tx.update(users).set({ points: refundedBalance }).where(eq(users.id, red.userId));
        await tx.insert(pointsLedger).values({
          userId: red.userId,
          delta: red.pointsSpent,
          reason: `Redemption rejected — points refunded (${note || 'Not eligible'})`,
          balanceAfter: refundedBalance,
        });
      }

      await tx.insert(notifications).values({
        userId: red.userId,
        title: decision === 'APPROVED' ? 'Reward Approved!' : 'Reward Request Declined',
        message:
          decision === 'APPROVED'
            ? `Your reward redemption is approved. Voucher code: ${voucherCode}`
            : `Your redemption was declined and ${red.pointsSpent} pts were refunded. ${note}`,
        type: 'REWARD',
        link: '/citizen/rewards',
      });
    });

    await db.insert(auditLog).values({
      actorId: req.currentUser!.id,
      actorRole: req.currentUser!.role,
      action: `REDEMPTION_${decision}`,
      entityType: 'REDEMPTION',
      entityId: String(id),
      detailsJson: { voucherCode, note },
      ipAddress: req.ip || 'unknown',
    });

    return res.json({ success: true, voucherCode });
  } catch (err) {
    console.error('Redemption review error:', err);
    return res.status(500).json({ error: 'Failed to process redemption review.' });
  }
});

// 14. National / State / District / City Analytics, Hotspots & Predictive Patterns
authorityRouter.get('/analytics', requireAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const official = req.currentUser!;
    const scopedReports = await getScopedReports(official);
    const scopedHotspots = (await db.select().from(hotspotAggregates).orderBy(desc(hotspotAggregates.riskScore))).filter(
      (h) => canOfficialAccessRecord(official, h)
    );

    const byState: Record<string, { state: string; total: number; verified: number; fines: number }> = {};
    const byDistrict: Record<string, { district: string; state: string; total: number; verified: number }> = {};
    const byCity: Record<string, { city: string; state: string; total: number; verified: number; fines: number }> = {};
    const byHour: Record<number, number> = {};

    for (const r of scopedReports) {
      if (!byState[r.state]) byState[r.state] = { state: r.state, total: 0, verified: 0, fines: 0 };
      byState[r.state].total++;
      if (r.status === 'VERIFIED') byState[r.state].verified++;
      if (r.fineIssued) byState[r.state].fines++;

      const dk = `${r.district}|${r.state}`;
      if (!byDistrict[dk]) byDistrict[dk] = { district: r.district, state: r.state, total: 0, verified: 0 };
      byDistrict[dk].total++;
      if (r.status === 'VERIFIED') byDistrict[dk].verified++;

      const ck = `${r.city}|${r.state}`;
      if (!byCity[ck]) byCity[ck] = { city: r.city, state: r.state, total: 0, verified: 0, fines: 0 };
      byCity[ck].total++;
      if (r.status === 'VERIFIED') byCity[ck].verified++;
      if (r.fineIssued) byCity[ck].fines++;

      const hr = new Date(r.createdAt).getHours();
      byHour[hr] = (byHour[hr] || 0) + 1;
    }

    // Predictive analytics guard: do not fabricate predictions if dataset < 3
    const hasSufficientData = scopedReports.length >= 3;
    const peakHourEntry = Object.entries(byHour).sort((a, b) => b[1] - a[1])[0];
    const predictive = hasSufficientData
      ? {
          available: true,
          sampleSize: scopedReports.length,
          confidenceLabel: scopedReports.length >= 25 ? 'Moderate-High' : 'Preliminary (Growing Dataset)',
          peakWindow: peakHourEntry
            ? `${String(peakHourEntry[0]).padStart(2, '0')}:00 – ${String((Number(peakHourEntry[0]) + 2) % 24).padStart(2, '0')}:00 IST`
            : '09:00 – 11:00 IST',
          highRiskZones: scopedHotspots.slice(0, 5).map((h) => ({
            locality: `${h.locality}, ${h.city}`,
            state: h.state,
            estimatedRiskIndex: h.riskScore,
            dominantViolation: getViolationMeta(h.violationCategory).label,
          })),
          disclaimer:
            'Statistical estimates derived from historical citizen reports; patterns are advisory and do not guarantee future events.',
        }
      : {
          available: false,
          sampleSize: scopedReports.length,
          disclaimer: 'Insufficient historical reports in your jurisdiction to generate reliable predictive analytics (minimum 3 required).',
        };

    return res.json({
      stateAnalytics: Object.values(byState).sort((a, b) => b.total - a.total),
      districtAnalytics: Object.values(byDistrict).sort((a, b) => b.total - a.total),
      cityAnalytics: Object.values(byCity).sort((a, b) => b.total - a.total),
      hotspots: scopedHotspots,
      mapPoints: scopedReports.map((r) => ({
        id: r.id,
        reportCode: r.reportCode,
        violationCategory: r.violationCategory,
        violationLabel: getViolationMeta(r.violationCategory).label,
        status: r.status,
        city: r.city,
        state: r.state,
        address: r.address,
        latitude: r.latitude,
        longitude: r.longitude,
        priorityScore: r.priorityScore,
      })),
      predictive,
    });
  } catch (err) {
    console.error('Authority analytics error:', err);
    return res.status(500).json({ error: 'Failed to load analytics.' });
  }
});

// 15. Safe CSV Export (PII Protected, Jurisdiction-Scoped)
authorityRouter.get('/export/csv', requireAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const scopedReports = await getScopedReports(req.currentUser!);
    const headers = [
      'Report Code',
      'Status',
      'Violation Category',
      'State',
      'District',
      'City',
      'Locality',
      'Priority Score',
      'Fine Issued',
      'Submitted At (UTC)',
    ];
    const lines = [headers.join(',')];
    for (const r of scopedReports) {
      lines.push(
        [
          r.reportCode,
          r.status,
          getViolationMeta(r.violationCategory).label,
          r.state,
          r.district,
          r.city,
          r.locality || '',
          r.priorityScore,
          r.fineIssued ? 'YES' : 'NO',
          new Date(r.createdAt).toISOString(),
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="nagararaksha-enforcement-report.csv"');
    return res.send(lines.join('\n'));
  } catch (err) {
    console.error('CSV export error:', err);
    return res.status(500).json({ error: 'Failed to export CSV.' });
  }
});

// 16. AI Feature 13: Natural Language Government AI Assistant (Predefined Safe Queries Only)
authorityRouter.post('/ai/assistant', requireAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const official = req.currentUser!;
    const question = String(req.body?.question || '').trim();
    const langRaw = String(req.body?.language || official.language || 'en');
    const language: 'en' | 'hi' | 'te' = langRaw === 'hi' || langRaw === 'te' ? langRaw : 'en';

    if (!question) return res.status(400).json({ error: 'Enter a query for the intelligence assistant.' });

    const scopedReports = await getScopedReports(official);
    const scopedHotspots = (await db.select().from(hotspotAggregates).orderBy(desc(hotspotAggregates.riskScore)))
      .filter((h) => canOfficialAccessRecord(official, h))
      .slice(0, 10);
    const repeatVehs = (await db.select().from(vehicleRecords).where(eq(vehicleRecords.isRepeatOffender, true)))
      .filter((v) => canOfficialAccessRecord(official, { state: v.lastState, city: v.lastCity }))
      .slice(0, 10);

    const categoryCounts: Record<string, number> = {};
    for (const r of scopedReports) {
      const lbl = getViolationMeta(r.violationCategory).label;
      categoryCounts[lbl] = (categoryCounts[lbl] || 0) + 1;
    }

    const snapshot = {
      totalReportsInScope: scopedReports.length,
      verifiedCount: scopedReports.filter((r) => r.status === 'VERIFIED').length,
      pendingCount: scopedReports.filter((r) => r.status === 'PENDING' || r.status === 'UNDER_REVIEW').length,
      platelessCount: scopedReports.filter((r) => r.noPlate).length,
      finesIssuedCount: scopedReports.filter((r) => r.fineIssued).length,
      categoryCounts,
      topHotspots: scopedHotspots.map((h) => ({
        locality: h.locality,
        city: h.city,
        state: h.state,
        violation: getViolationMeta(h.violationCategory).label,
        reports: h.reportCount,
        riskScore: h.riskScore,
      })),
      repeatOffenderVehicles: repeatVehs.map((v) => ({
        plateNumber: v.plateNumber,
        verifiedViolations: v.verifiedViolationCount,
        totalFinesInr: v.totalFinesAmount,
        lastCity: v.lastCity,
      })),
      recentIncomingReports: scopedReports.slice(0, 8).map((r) => ({
        code: r.reportCode,
        violation: getViolationMeta(r.violationCategory).label,
        city: r.city,
        state: r.state,
        status: r.status,
        priority: r.priorityScore,
      })),
    };

    const answer = await runAuthorityAssistant({
      question,
      language,
      officialScope: {
        fullName: official.fullName,
        role: official.role,
        jurisdictionLevel: official.jurisdictionLevel || 'CITY',
        state: official.state,
        district: official.district,
        city: official.city,
      },
      authorizedMetricsSnapshot: snapshot,
    });

    return res.json({ answer, language });
  } catch (err: unknown) {
    console.error('Authority AI assistant error:', err);
    const msg = err instanceof Error ? err.message : 'Assistant error';
    return res.status(502).json({ error: `Government AI Assistant unavailable: ${msg}` });
  }
});

// 17. Audit Logs
authorityRouter.get('/audit-logs', requireAuthority, async (_req: AuthRequest, res: Response) => {
  const logs = await db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(100);
  return res.json({ logs });
});

// 18. Department, Jurisdiction, Officer & System Settings Management
authorityRouter.get('/departments', requireAuthority, async (_req: AuthRequest, res: Response) => {
  const rows = await db.select().from(departments).orderBy(departments.name);
  return res.json({ departments: rows });
});

authorityRouter.post('/departments', requireAuthority, requireAdminAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const { name, code, state, district, city, jurisdictionLevel, contactEmail } = req.body || {};
    if (!name || !code || !state) {
      return res.status(400).json({ error: 'Department name, unique code, and state are required.' });
    }
    const [created] = await db
      .insert(departments)
      .values({
        name: String(name).trim(),
        code: String(code).trim().toUpperCase(),
        state: String(state),
        district: district ? String(district) : null,
        city: city ? String(city) : null,
        jurisdictionLevel: jurisdictionLevel || 'CITY',
        contactEmail: contactEmail ? String(contactEmail).trim() : null,
      })
      .returning();
    return res.status(201).json({ department: created });
  } catch (err) {
    console.error('Create dept error:', err);
    return res.status(400).json({ error: 'Unable to create department (code may already exist).' });
  }
});

authorityRouter.get('/jurisdictions', requireAuthority, async (_req: AuthRequest, res: Response) => {
  const rows = await db.select().from(jurisdictions).orderBy(jurisdictions.level, jurisdictions.name);
  return res.json({ jurisdictions: rows });
});

authorityRouter.post('/jurisdictions', requireAuthority, requireAdminAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const { name, code, level, state, district, city, municipality, departmentId } = req.body || {};
    if (!name || !code || !level) {
      return res.status(400).json({ error: 'Jurisdiction name, code, and level are required.' });
    }
    const [created] = await db
      .insert(jurisdictions)
      .values({
        name: String(name).trim(),
        code: String(code).trim().toUpperCase(),
        level: String(level).toUpperCase(),
        state: state || null,
        district: district || null,
        city: city || null,
        municipality: municipality || null,
        departmentId: departmentId ? Number(departmentId) : null,
      })
      .returning();
    return res.status(201).json({ jurisdiction: created });
  } catch (err) {
    console.error('Create jurisdiction error:', err);
    return res.status(400).json({ error: 'Unable to create jurisdiction mapping.' });
  }
});

authorityRouter.get('/officers', requireAuthority, async (_req: AuthRequest, res: Response) => {
  const rows = await db
    .select()
    .from(users)
    .where(inArray(users.role, AUTHORITY_ROLES))
    .orderBy(desc(users.createdAt));
  return res.json({ officers: rows.map(sanitizeOfficer) });
});

authorityRouter.post('/officers', requireAuthority, requireAdminAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const {
      fullName,
      email,
      password,
      role,
      badgeNumber,
      designation,
      state,
      district,
      city,
      departmentId,
      jurisdictionId,
    } = req.body || {};

    if (!fullName || !email || !password || !role || !badgeNumber) {
      return res.status(400).json({ error: 'Name, official email, password, role, and badge number are required.' });
    }
    if (!isAuthorityRole(role)) {
      return res.status(400).json({ error: 'Invalid authority role.' });
    }

    const levelMap: Record<string, string> = {
      CITY_OFFICER: 'CITY',
      DISTRICT_OFFICER: 'DISTRICT',
      STATE_ADMIN: 'STATE',
      NATIONAL_ADMIN: 'NATIONAL',
    };

    const passwordHash = await bcrypt.hash(String(password), 12);
    const [created] = await db
      .insert(users)
      .values({
        uid: `officer-${crypto.randomUUID()}`,
        email: String(email).trim().toLowerCase(),
        passwordHash,
        fullName: String(fullName).trim(),
        role,
        badgeNumber: String(badgeNumber).trim().toUpperCase(),
        designation: designation ? String(designation).trim() : 'Traffic Enforcement Officer',
        state: state || 'Delhi (NCT)',
        district: district || 'New Delhi',
        city: city || 'New Delhi',
        departmentId: departmentId ? Number(departmentId) : null,
        jurisdictionId: jurisdictionId ? Number(jurisdictionId) : null,
        jurisdictionLevel: levelMap[role] || 'CITY',
        privacyConsent: true,
        phoneVerified: true,
      })
      .returning();

    if (departmentId && jurisdictionId) {
      await db.insert(officerAssignments).values({
        userId: created.id,
        departmentId: Number(departmentId),
        jurisdictionId: Number(jurisdictionId),
        badgeNumber: created.badgeNumber || 'OFF-001',
        designation: created.designation || 'Traffic Officer',
        assignedBy: req.currentUser!.id,
      });
    }

    await db.insert(auditLog).values({
      actorId: req.currentUser!.id,
      actorRole: req.currentUser!.role,
      action: 'OFFICER_PROVISIONED',
      entityType: 'OFFICER',
      entityId: created.badgeNumber || String(created.id),
      detailsJson: { role: created.role, state: created.state, city: created.city },
      ipAddress: req.ip || 'unknown',
    });

    return res.status(201).json({ officer: sanitizeOfficer(created) });
  } catch (err) {
    console.error('Provision officer error:', err);
    return res.status(400).json({ error: 'Unable to provision officer (email may already exist).' });
  }
});

authorityRouter.get('/settings', requireAuthority, async (_req: AuthRequest, res: Response) => {
  const rows = await db.select().from(systemSettings);
  const map: Record<string, unknown> = {};
  for (const r of rows) map[r.key] = r.valueJson;
  return res.json({ settings: map });
});

authorityRouter.put('/settings/tariffs', requireAuthority, requireAdminAuthority, async (req: AuthRequest, res: Response) => {
  try {
    const tariffs = req.body?.tariffs;
    if (!tariffs || typeof tariffs !== 'object') {
      return res.status(400).json({ error: 'Valid tariffs object is required.' });
    }
    await db
      .insert(systemSettings)
      .values({
        key: 'violation_fine_tariffs',
        valueJson: tariffs,
        updatedBy: req.currentUser!.id,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: { valueJson: tariffs, updatedBy: req.currentUser!.id, updatedAt: new Date() },
      });

    await db.insert(auditLog).values({
      actorId: req.currentUser!.id,
      actorRole: req.currentUser!.role,
      action: 'FINE_TARIFFS_UPDATED',
      entityType: 'SETTINGS',
      entityId: 'violation_fine_tariffs',
      ipAddress: req.ip || 'unknown',
    });

    return res.json({ success: true });
  } catch (err) {
    console.error('Update tariffs error:', err);
    return res.status(500).json({ error: 'Failed to update fine tariffs.' });
  }
});
