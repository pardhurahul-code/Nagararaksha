import crypto from 'node:crypto';
import { getViolationMeta } from '../../shared/indiaGeography.ts';

// 1. Indian Vehicle Registration Plate Validation & Normalization
// Supports Standard (e.g. AP39AB1234, MH01A1234, DL3CAF1234), BH-Series (22BH1234AA), and Legacy formats (AP09 1234)
const STANDARD_PLATE_REGEX = /^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{1,4}$/;
const BH_SERIES_REGEX = /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/;
const LEGACY_PLATE_REGEX = /^[A-Z]{2,3}[0-9]{1,2}[0-9]{3,4}$/;

export function normalizeIndianPlate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
  if (cleaned.length < 6 || cleaned.length > 12) return null;
  return cleaned;
}

export function validateIndianPlate(raw: string | null | undefined): {
  valid: boolean;
  normalized: string | null;
  format: 'STANDARD' | 'BH_SERIES' | 'LEGACY' | 'INVALID';
} {
  const normalized = normalizeIndianPlate(raw);
  if (!normalized) {
    return { valid: false, normalized: null, format: 'INVALID' };
  }
  if (BH_SERIES_REGEX.test(normalized)) {
    return { valid: true, normalized, format: 'BH_SERIES' };
  }
  if (STANDARD_PLATE_REGEX.test(normalized)) {
    return { valid: true, normalized, format: 'STANDARD' };
  }
  if (LEGACY_PLATE_REGEX.test(normalized)) {
    return { valid: true, normalized, format: 'LEGACY' };
  }
  return { valid: false, normalized, format: 'INVALID' };
}

// 2. Haversine Distance (meters)
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// 3. Perceptual Hash (64-bit structural fingerprint from buffer sampling) & Hamming Similarity
export function computePerceptualFingerprint(buffer: Buffer): string {
  if (!buffer || buffer.length === 0) return '0'.repeat(16);
  const samples = 64;
  const step = Math.max(1, Math.floor(buffer.length / samples));
  const values: number[] = [];
  for (let i = 0; i < samples; i++) {
    const idx = Math.min(buffer.length - 1, i * step);
    values.push(buffer[idx]);
  }
  const avg = values.reduce((s, v) => s + v, 0) / values.length;
  let bits = '';
  for (const v of values) {
    bits += v >= avg ? '1' : '0';
  }
  let hex = '';
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
}

export function perceptualSimilarity(hashA: string | null | undefined, hashB: string | null | undefined): number {
  if (!hashA || !hashB || hashA.length !== hashB.length) return 0;
  let matchingBits = 0;
  const totalBits = hashA.length * 4;
  for (let i = 0; i < hashA.length; i++) {
    const xor = parseInt(hashA[i], 16) ^ parseInt(hashB[i], 16);
    for (let b = 0; b < 4; b++) {
      if (((xor >> b) & 1) === 0) matchingBits++;
    }
  }
  return Math.round((matchingBits / totalBits) * 100);
}

// 4. JPEG EXIF Stripper (removes APP1 / Exif segments safely in pure Node)
export function stripJpegExif(buffer: Buffer): { cleaned: Buffer; stripped: boolean } {
  // Check JPEG SOI marker 0xFF 0xD8
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    return { cleaned: buffer, stripped: false };
  }
  const chunks: Buffer[] = [buffer.subarray(0, 2)];
  let offset = 2;
  let stripped = false;

  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) {
      chunks.push(buffer.subarray(offset));
      break;
    }
    const marker = buffer[offset + 1];
    // SOS (Start of Scan 0xDA) or EOI (0xD9) -> copy remainder
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(buffer.subarray(offset));
      break;
    }
    // Standalone markers
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(buffer.subarray(offset, offset + 2));
      offset += 2;
      continue;
    }
    const segLen = buffer.readUInt16BE(offset + 2);
    const nextOffset = offset + 2 + segLen;
    if (nextOffset > buffer.length) {
      chunks.push(buffer.subarray(offset));
      break;
    }
    // Strip APP1 (EXIF/XMP = 0xE1) and APP2-APP15 metadata blocks (keep APP0 JFIF = 0xE0)
    if (marker === 0xe1 || marker === 0xed) {
      stripped = true;
    } else {
      chunks.push(buffer.subarray(offset, nextOffset));
    }
    offset = nextOffset;
  }

  return { cleaned: Buffer.concat(chunks), stripped };
}

// 5. Smart Duplicate Detection Engine
export interface DuplicateCandidate {
  id: number;
  reportCode: string;
  vehicleNumber: string | null;
  latitude: number;
  longitude: number;
  createdAt: Date;
  perceptualHash?: string | null;
  duplicateGroupId?: string | null;
}

export function evaluateDuplicateMatch(
  incoming: {
    vehicleNumber: string | null;
    latitude: number;
    longitude: number;
    createdAt: Date;
    perceptualHash?: string | null;
  },
  existing: DuplicateCandidate
): { isProbableDuplicate: boolean; score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;

  const samePlate =
    Boolean(incoming.vehicleNumber) &&
    Boolean(existing.vehicleNumber) &&
    normalizeIndianPlate(incoming.vehicleNumber) === normalizeIndianPlate(existing.vehicleNumber);

  const distanceM = haversineMeters(
    incoming.latitude,
    incoming.longitude,
    existing.latitude,
    existing.longitude
  );

  const timeDiffMins = Math.abs(incoming.createdAt.getTime() - existing.createdAt.getTime()) / 60000;

  if (samePlate) {
    score += 45;
    reasons.push('Same normalized registration plate');
  }

  if (distanceM <= 150) {
    score += 30;
    reasons.push(`Within ${Math.round(distanceM)}m GPS radius`);
  } else if (distanceM <= 400) {
    score += 15;
    reasons.push(`Nearby GPS location (${Math.round(distanceM)}m)`);
  }

  if (timeDiffMins <= 60) {
    score += 20;
    reasons.push(`Submitted within ${Math.round(timeDiffMins)} minutes`);
  } else if (timeDiffMins <= 240) {
    score += 10;
    reasons.push('Submitted within 4-hour window');
  }

  if (incoming.perceptualHash && existing.perceptualHash) {
    const sim = perceptualSimilarity(incoming.perceptualHash, existing.perceptualHash);
    if (sim >= 92) {
      score += 55;
      reasons.push(`Perceptual image similarity ${sim}%`);
    } else if (sim >= 85) {
      score += 25;
      reasons.push(`Moderate visual similarity (${sim}%)`);
    }
  }

  return {
    isProbableDuplicate: score >= 70,
    score: Math.min(100, score),
    reasons,
  };
}

// 6. Intelligent Report Prioritization (AI Feature 9)
export function calculateReportPriority(params: {
  violationCategory: string;
  evidenceQualityScore: number;
  ageHours: number;
  repeatVehicleCount: number;
  nearbyHotspotCount: number;
  noPlate: boolean;
}): { score: number; reason: string } {
  const meta = getViolationMeta(params.violationCategory);
  const reasons: string[] = [];

  let score = meta.severityWeight * 12; // 24..60
  if (meta.severityWeight >= 4) {
    reasons.push(`High-severity violation (${meta.label})`);
  }

  if (params.noPlate) {
    score += 12;
    reasons.push('No number plate requires rapid manual triage');
  }

  if (params.evidenceQualityScore >= 75) {
    score += 12;
    reasons.push(`Strong evidence clarity (${params.evidenceQualityScore}/100)`);
  }

  if (params.repeatVehicleCount >= 2) {
    score += 16;
    reasons.push(`Repeat vehicle indicator (${params.repeatVehicleCount} prior verified reports)`);
  }

  if (params.nearbyHotspotCount >= 3) {
    score += 8;
    reasons.push('Active hotspot cluster zone');
  }

  if (params.ageHours >= 24) {
    score += Math.min(10, Math.floor(params.ageHours / 12) * 3);
    reasons.push(`Pending queue aging (${Math.round(params.ageHours)}h)`);
  }

  const finalScore = Math.max(10, Math.min(100, score));
  return {
    score: finalScore,
    reason: reasons.length > 0 ? reasons.join(' · ') : 'Standard review priority',
  };
}

// 7. Points & Gamification Calculator
export const POINTS_RULES = {
  VERIFIED_REPORT: 15,
  FINE_RECORDED_BONUS: 5,
  SEVEN_DAY_STREAK_BONUS: 25,
};

export function calculateVerificationPoints(params: {
  isDuplicate: boolean;
  fineRecorded: boolean;
  currentStreakDays: number;
  lastReportDate: string | null;
  todayIsoDate: string;
}): {
  pointsAwarded: number;
  newStreakDays: number;
  streakBonusAwarded: boolean;
  breakdown: string[];
} {
  if (params.isDuplicate) {
    return {
      pointsAwarded: 0,
      newStreakDays: params.currentStreakDays,
      streakBonusAwarded: false,
      breakdown: ['Duplicate submission: no repeat point credit'],
    };
  }

  let total = POINTS_RULES.VERIFIED_REPORT;
  const breakdown = [`+${POINTS_RULES.VERIFIED_REPORT} pts verified report`];

  if (params.fineRecorded) {
    total += POINTS_RULES.FINE_RECORDED_BONUS;
    breakdown.push(`+${POINTS_RULES.FINE_RECORDED_BONUS} pts recorded fine bonus`);
  }

  let newStreakDays = params.currentStreakDays;
  if (!params.lastReportDate) {
    newStreakDays = 1;
  } else if (params.lastReportDate === params.todayIsoDate) {
    newStreakDays = Math.max(1, params.currentStreakDays);
  } else {
    const prev = new Date(params.lastReportDate + 'T00:00:00Z');
    const curr = new Date(params.todayIsoDate + 'T00:00:00Z');
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
    newStreakDays = diffDays === 1 ? params.currentStreakDays + 1 : 1;
  }

  let streakBonusAwarded = false;
  if (newStreakDays > 0 && newStreakDays % 7 === 0 && params.lastReportDate !== params.todayIsoDate) {
    total += POINTS_RULES.SEVEN_DAY_STREAK_BONUS;
    streakBonusAwarded = true;
    breakdown.push(`+${POINTS_RULES.SEVEN_DAY_STREAK_BONUS} pts 7-day civic streak bonus`);
  }

  return {
    pointsAwarded: total,
    newStreakDays,
    streakBonusAwarded,
    breakdown,
  };
}

// 8. Strike & 7-Day Ban Policy
export const STRIKE_THRESHOLD = 3;
export const BAN_DURATION_DAYS = 7;

export function evaluateStrikeBanOutcome(activeStrikeCountAfterAdd: number, now: Date = new Date()): {
  triggersBan: boolean;
  banExpiresAt: Date | null;
} {
  if (activeStrikeCountAfterAdd >= STRIKE_THRESHOLD) {
    const expires = new Date(now.getTime() + BAN_DURATION_DAYS * 24 * 60 * 60 * 1000);
    return { triggersBan: true, banExpiresAt: expires };
  }
  return { triggersBan: false, banExpiresAt: null };
}

// 9. Role & Jurisdiction Isolation Enforcement
export type UserRole =
  | 'CITIZEN'
  | 'CITY_OFFICER'
  | 'DISTRICT_OFFICER'
  | 'STATE_ADMIN'
  | 'NATIONAL_ADMIN';

export const AUTHORITY_ROLES: UserRole[] = [
  'CITY_OFFICER',
  'DISTRICT_OFFICER',
  'STATE_ADMIN',
  'NATIONAL_ADMIN',
];

export function isAuthorityRole(role: string): boolean {
  return AUTHORITY_ROLES.includes(role as UserRole);
}

export function canOfficialAccessRecord(
  official: {
    role: string;
    jurisdictionLevel?: string | null;
    state?: string | null;
    district?: string | null;
    city?: string | null;
  },
  record: { state?: string | null; district?: string | null; city?: string | null }
): boolean {
  if (!isAuthorityRole(official.role)) return false;
  if (official.role === 'NATIONAL_ADMIN' || official.jurisdictionLevel === 'NATIONAL') {
    return true;
  }
  if (official.role === 'STATE_ADMIN' || official.jurisdictionLevel === 'STATE') {
    return Boolean(official.state && record.state && official.state.toLowerCase() === record.state.toLowerCase());
  }
  if (official.role === 'DISTRICT_OFFICER' || official.jurisdictionLevel === 'DISTRICT') {
    return Boolean(
      official.state &&
        record.state &&
        official.district &&
        record.district &&
        official.state.toLowerCase() === record.state.toLowerCase() &&
        official.district.toLowerCase() === record.district.toLowerCase()
    );
  }
  // CITY_OFFICER
  return Boolean(
    official.state &&
      record.state &&
      official.city &&
      record.city &&
      official.state.toLowerCase() === record.state.toLowerCase() &&
      official.city.toLowerCase() === record.city.toLowerCase()
  );
}

// 10. Badges Computation
export function computeCitizenBadges(stats: {
  verifiedReports: number;
  points: number;
  streakDays: number;
  finesResulted: number;
}): { id: string; title: string; unlocked: boolean; requirement: string }[] {
  return [
    {
      id: 'first-watch',
      title: 'Civic Sentinel',
      unlocked: stats.verifiedReports >= 1,
      requirement: '1 verified report',
    },
    {
      id: 'road-guardian',
      title: 'Road Guardian',
      unlocked: stats.verifiedReports >= 5,
      requirement: '5 verified reports',
    },
    {
      id: 'streak-7',
      title: '7-Day Discipline Streak',
      unlocked: stats.streakDays >= 7,
      requirement: '7 consecutive reporting days',
    },
    {
      id: 'enforcement-ally',
      title: 'Enforcement Ally',
      unlocked: stats.finesResulted >= 3,
      requirement: '3 verified reports resulting in challans',
    },
    {
      id: 'national-champion',
      title: 'National Road Champion',
      unlocked: stats.points >= 250,
      requirement: '250 civic points earned',
    },
  ];
}

// 11. Safe Report & Challan Codes + CSV Sanitization
export function generateCode(prefix: string): string {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `${prefix}-${datePart}-${rand}`;
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  // Prevent CSV formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
