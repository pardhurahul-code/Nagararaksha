import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeIndianPlate,
  validateIndianPlate,
  haversineMeters,
  computePerceptualFingerprint,
  perceptualSimilarity,
  stripJpegExif,
  evaluateDuplicateMatch,
  calculateReportPriority,
  calculateVerificationPoints,
  evaluateStrikeBanOutcome,
  canOfficialAccessRecord,
  isAuthorityRole,
  escapeCsvCell,
} from './rules';
import { INDIA_GEOGRAPHY, findNearestIndianCity } from '../../shared/indiaGeography';

test('National Indian geography covers all 28 States and 8 Union Territories', () => {
  const states = INDIA_GEOGRAPHY.filter((g) => g.type === 'STATE');
  const uts = INDIA_GEOGRAPHY.filter((g) => g.type === 'UT');
  assert.equal(states.length, 28);
  assert.equal(uts.length, 8);
  const nearest = findNearestIndianCity(16.5062, 80.648);
  assert.equal(nearest.state, 'Andhra Pradesh');
  assert.equal(nearest.city, 'Vijayawada');
});

test('Indian number plate normalization and format validation', () => {
  assert.equal(normalizeIndianPlate('ap-39 ab 1234'), 'AP39AB1234');
  assert.deepEqual(validateIndianPlate('AP 39 AB 1234'), {
    valid: true,
    normalized: 'AP39AB1234',
    format: 'STANDARD',
  });
  assert.deepEqual(validateIndianPlate('22 BH 4812 AA'), {
    valid: true,
    normalized: '22BH4812AA',
    format: 'BH_SERIES',
  });
  assert.equal(validateIndianPlate('123').valid, false);
});

test('Duplicate detection groups matching plate + GPS + time window', () => {
  const now = new Date();
  const existing = {
    id: 10,
    reportCode: 'NR-261205-ABC123',
    vehicleNumber: 'KA01MJ4521',
    latitude: 12.9716,
    longitude: 77.5946,
    createdAt: new Date(now.getTime() - 15 * 60000),
    perceptualHash: 'ffffffff00000000',
  };
  const match = evaluateDuplicateMatch(
    {
      vehicleNumber: 'KA-01-MJ-4521',
      latitude: 12.9717,
      longitude: 77.5947,
      createdAt: now,
      perceptualHash: 'ffffffff00000000',
    },
    existing
  );
  assert.equal(match.isProbableDuplicate, true);
  assert.ok(match.score >= 70);

  const distant = evaluateDuplicateMatch(
    {
      vehicleNumber: 'MH12DE9999',
      latitude: 19.076,
      longitude: 72.8777,
      createdAt: now,
      perceptualHash: '00000000ffffffff',
    },
    existing
  );
  assert.equal(distant.isProbableDuplicate, false);
});

test('Perceptual hash similarity and JPEG EXIF APP1 stripping', () => {
  const buf = Buffer.from([
    0xff, 0xd8, // SOI
    0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // APP1 EXIF
    0xff, 0xe0, 0x00, 0x04, 0x4a, 0x46, // APP0 JFIF
    0xff, 0xda, 0x01, 0x02, 0xff, 0xd9, // SOS + EOI
  ]);
  const res = stripJpegExif(buf);
  assert.equal(res.stripped, true);
  assert.ok(res.cleaned.length < buf.length);

  const h1 = computePerceptualFingerprint(Buffer.from('civic-evidence-sample-image-buffer-12345'));
  const h2 = computePerceptualFingerprint(Buffer.from('civic-evidence-sample-image-buffer-12345'));
  assert.equal(perceptualSimilarity(h1, h2), 100);
});

test('Priority ranking accounts for severity, repeat offender, and evidence quality', () => {
  const high = calculateReportPriority({
    violationCategory: 'BLOCKING_FIRE_EXIT',
    evidenceQualityScore: 90,
    ageHours: 2,
    repeatVehicleCount: 3,
    nearbyHotspotCount: 4,
    noPlate: false,
  });
  const low = calculateReportPriority({
    violationCategory: 'NO_PARKING_ZONE',
    evidenceQualityScore: 55,
    ageHours: 1,
    repeatVehicleCount: 0,
    nearbyHotspotCount: 1,
    noPlate: false,
  });
  assert.ok(high.score > low.score);
  assert.ok(high.reason.includes('Blocking Fire Exit'));
});

test('Points ledger credits +15 verified, +5 fine bonus, +25 7-day streak, and 0 for duplicates', () => {
  const dup = calculateVerificationPoints({
    isDuplicate: true,
    fineRecorded: true,
    currentStreakDays: 6,
    lastReportDate: '2026-12-04',
    todayIsoDate: '2026-12-05',
  });
  assert.equal(dup.pointsAwarded, 0);

  const streak7 = calculateVerificationPoints({
    isDuplicate: false,
    fineRecorded: true,
    currentStreakDays: 6,
    lastReportDate: '2026-12-04',
    todayIsoDate: '2026-12-05',
  });
  assert.equal(streak7.pointsAwarded, 45); // 15 + 5 + 25
  assert.equal(streak7.newStreakDays, 7);
  assert.equal(streak7.streakBonusAwarded, true);
});

test('Three-strike rule enforces 7-day automatic ban', () => {
  const strike2 = evaluateStrikeBanOutcome(2);
  assert.equal(strike2.triggersBan, false);

  const now = new Date('2026-12-05T10:00:00Z');
  const strike3 = evaluateStrikeBanOutcome(3, now);
  assert.equal(strike3.triggersBan, true);
  assert.equal(strike3.banExpiresAt?.toISOString(), '2026-12-12T10:00:00.000Z');
});

test('Role separation and multi-tier geographic jurisdiction isolation', () => {
  assert.equal(isAuthorityRole('CITIZEN'), false);
  assert.equal(isAuthorityRole('CITY_OFFICER'), true);

  const citizen = { role: 'CITIZEN', state: 'Maharashtra', city: 'Mumbai' };
  const cityOfficer = {
    role: 'CITY_OFFICER',
    jurisdictionLevel: 'CITY',
    state: 'Maharashtra',
    district: 'Mumbai Suburban',
    city: 'Mumbai',
  };
  const stateAdmin = {
    role: 'STATE_ADMIN',
    jurisdictionLevel: 'STATE',
    state: 'Maharashtra',
  };
  const nationalAdmin = {
    role: 'NATIONAL_ADMIN',
    jurisdictionLevel: 'NATIONAL',
  };

  const mumbaiReport = { state: 'Maharashtra', district: 'Mumbai Suburban', city: 'Mumbai' };
  const puneReport = { state: 'Maharashtra', district: 'Pune', city: 'Pune' };
  const delhiReport = { state: 'Delhi (NCT)', district: 'New Delhi', city: 'New Delhi' };

  assert.equal(canOfficialAccessRecord(citizen, mumbaiReport), false);
  assert.equal(canOfficialAccessRecord(cityOfficer, mumbaiReport), true);
  assert.equal(canOfficialAccessRecord(cityOfficer, puneReport), false);
  assert.equal(canOfficialAccessRecord(stateAdmin, puneReport), true);
  assert.equal(canOfficialAccessRecord(stateAdmin, delhiReport), false);
  assert.equal(canOfficialAccessRecord(nationalAdmin, delhiReport), true);
});

test('Haversine distance and CSV formula injection sanitization', () => {
  const dist = haversineMeters(28.6139, 77.209, 28.6148, 77.209);
  assert.ok(dist > 80 && dist < 120);
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
});
