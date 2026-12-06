import { count, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  aiAnalysis,
  auditLog,
  departments,
  fines,
  hotspotAggregates,
  jurisdictions,
  notifications,
  pointsLedger,
  reportMedia,
  reports,
  rewards,
  systemSettings,
  users,
  vehicleRecords,
} from '../db/schema.ts';
import { VIOLATION_CATEGORIES } from '../shared/indiaGeography.ts';

let seedPromise: Promise<void> | null = null;

// Seeded evidence image paths (generated via generate_image)
const IMG_FOOTPATH = '/src/assets/images/evidence_footpath_parking_1796472406432.jpg';
const IMG_NO_PARKING = '/src/assets/images/evidence_no_parking_1796472409683.jpg';
const IMG_DOUBLE_PARKING = '/src/assets/images/evidence_double_parking_1796472409959.jpg';

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    console.error('Seed check error:', err);
  });
  return seedPromise;
}

async function runSeed() {
  const [{ total }] = await db.select({ total: count() }).from(departments);
  if (Number(total) > 0) return;

  // 1. Departments across India (National, State, and City Commissions)
  const insertedDepts = await db
    .insert(departments)
    .values([
      {
        name: 'National Road Safety & Traffic Intelligence Directorate (MoRTH)',
        code: 'IN-NAT-HQ',
        state: 'Delhi (NCT)',
        district: 'New Delhi',
        city: 'New Delhi',
        jurisdictionLevel: 'NATIONAL',
        contactEmail: 'hq@authority.nagararaksha.in',
      },
      {
        name: 'Andhra Pradesh State Traffic Police & Vijayawada Commissionerate',
        code: 'AP-VJA-TC',
        state: 'Andhra Pradesh',
        district: 'NTR (Vijayawada)',
        city: 'Vijayawada',
        jurisdictionLevel: 'STATE',
        contactEmail: 'vijayawada@authority.nagararaksha.in',
      },
      {
        name: 'Brihanmumbai Traffic Police Commissionerate',
        code: 'MH-BOM-TC',
        state: 'Maharashtra',
        district: 'Mumbai Suburban',
        city: 'Mumbai',
        jurisdictionLevel: 'CITY',
        contactEmail: 'mumbai@authority.nagararaksha.in',
      },
      {
        name: 'Bengaluru City Traffic Police (BTP)',
        code: 'KA-BLR-TC',
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        city: 'Bengaluru',
        jurisdictionLevel: 'CITY',
        contactEmail: 'bengaluru@authority.nagararaksha.in',
      },
      {
        name: 'Delhi Traffic Police Headquarters',
        code: 'DL-NDL-TC',
        state: 'Delhi (NCT)',
        district: 'New Delhi',
        city: 'New Delhi',
        jurisdictionLevel: 'STATE',
        contactEmail: 'delhi@authority.nagararaksha.in',
      },
      {
        name: 'Greater Chennai Traffic Police',
        code: 'TN-MAA-TC',
        state: 'Tamil Nadu',
        district: 'Chennai',
        city: 'Chennai',
        jurisdictionLevel: 'CITY',
        contactEmail: 'chennai@authority.nagararaksha.in',
      },
      {
        name: 'Kolkata Traffic Police',
        code: 'WB-CCU-TC',
        state: 'West Bengal',
        district: 'Kolkata',
        city: 'Kolkata',
        jurisdictionLevel: 'CITY',
        contactEmail: 'kolkata@authority.nagararaksha.in',
      },
    ])
    .returning();

  const natDept = insertedDepts[0];
  const apDept = insertedDepts[1];
  const mhDept = insertedDepts[2];
  const kaDept = insertedDepts[3];
  const dlDept = insertedDepts[4];
  const tnDept = insertedDepts[5];
  const wbDept = insertedDepts[6];

  // 2. Jurisdictions
  const insertedJurs = await db
    .insert(jurisdictions)
    .values([
      {
        name: 'All India National Command',
        code: 'JUR-IN-ALL',
        level: 'NATIONAL',
        state: null,
        district: null,
        city: null,
        departmentId: natDept.id,
      },
      {
        name: 'Andhra Pradesh State Jurisdiction',
        code: 'JUR-AP-STATE',
        level: 'STATE',
        state: 'Andhra Pradesh',
        district: null,
        city: null,
        departmentId: apDept.id,
      },
      {
        name: 'Mumbai Metropolitan Traffic Zone',
        code: 'JUR-MH-MUM',
        level: 'CITY',
        state: 'Maharashtra',
        district: 'Mumbai Suburban',
        city: 'Mumbai',
        municipality: 'Brihanmumbai Municipal Corporation (BMC)',
        departmentId: mhDept.id,
      },
      {
        name: 'Bengaluru Urban Traffic Zone',
        code: 'JUR-KA-BLR',
        level: 'CITY',
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        city: 'Bengaluru',
        municipality: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
        departmentId: kaDept.id,
      },
      {
        name: 'Delhi NCT Traffic Zone',
        code: 'JUR-DL-NCT',
        level: 'STATE',
        state: 'Delhi (NCT)',
        district: 'New Delhi',
        city: 'New Delhi',
        departmentId: dlDept.id,
      },
      {
        name: 'Chennai Greater Traffic Zone',
        code: 'JUR-TN-MAA',
        level: 'CITY',
        state: 'Tamil Nadu',
        district: 'Chennai',
        city: 'Chennai',
        departmentId: tnDept.id,
      },
      {
        name: 'Kolkata Municipal Traffic Zone',
        code: 'JUR-WB-CCU',
        level: 'CITY',
        state: 'West Bengal',
        district: 'Kolkata',
        city: 'Kolkata',
        departmentId: wbDept.id,
      },
    ])
    .returning();

  // 3. Seed National Citizen Contributors (no plaintext credentials) & National Commissioner (linked to owner email for Google Sign-In)
  const seededUsers = await db
    .insert(users)
    .values([
      {
        uid: 'authority-nat-owner',
        email: 'koyyadileep7@gmail.com',
        phone: '+919800000001',
        fullName: 'National Traffic Commissioner',
        role: 'NATIONAL_ADMIN',
        badgeNumber: 'IPS-NAT-001',
        designation: 'Director General — National Traffic Intelligence',
        state: 'Delhi (NCT)',
        district: 'New Delhi',
        city: 'New Delhi',
        departmentId: natDept.id,
        jurisdictionId: insertedJurs[0].id,
        jurisdictionLevel: 'NATIONAL',
        privacyConsent: true,
        phoneVerified: true,
      },
      {
        uid: 'citizen-seed-ap',
        email: 'ananya.reddy@civicmail.in',
        phone: '+919848011223',
        fullName: 'Ananya Reddy',
        role: 'CITIZEN',
        state: 'Andhra Pradesh',
        district: 'NTR (Vijayawada)',
        city: 'Vijayawada',
        municipality: 'Vijayawada Municipal Corporation',
        points: 185,
        streakDays: 6,
        lastReportDate: new Date().toISOString().slice(0, 10),
        privacyConsent: true,
        phoneVerified: true,
        language: 'te',
      },
      {
        uid: 'citizen-seed-mh',
        email: 'rohan.deshmukh@civicmail.in',
        phone: '+919820044556',
        fullName: 'Rohan Deshmukh',
        role: 'CITIZEN',
        state: 'Maharashtra',
        district: 'Mumbai Suburban',
        city: 'Mumbai',
        municipality: 'Brihanmumbai Municipal Corporation (BMC)',
        points: 240,
        streakDays: 8,
        lastReportDate: new Date().toISOString().slice(0, 10),
        privacyConsent: true,
        phoneVerified: true,
        language: 'hi',
      },
      {
        uid: 'citizen-seed-ka',
        email: 'kavya.nair@civicmail.in',
        phone: '+919900177889',
        fullName: 'Kavya Nair',
        role: 'CITIZEN',
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        city: 'Bengaluru',
        municipality: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
        points: 145,
        streakDays: 4,
        lastReportDate: new Date().toISOString().slice(0, 10),
        privacyConsent: true,
        phoneVerified: true,
        language: 'en',
      },
      {
        uid: 'citizen-seed-dl',
        email: 'vikram.sharma@civicmail.in',
        phone: '+919811099887',
        fullName: 'Vikram Sharma',
        role: 'CITIZEN',
        state: 'Delhi (NCT)',
        district: 'New Delhi',
        city: 'New Delhi',
        municipality: 'New Delhi Municipal Council (NDMC)',
        points: 120,
        streakDays: 3,
        lastReportDate: new Date().toISOString().slice(0, 10),
        privacyConsent: true,
        phoneVerified: true,
        language: 'hi',
      },
    ])
    .returning();

  const commissioner = seededUsers[0];
  const [cAp, cMh, cKa, cDl] = seededUsers.slice(1);

  // 4. Seed Multi-State Nationwide Reports with Real Evidence Photos & AI Analysis
  const now = Date.now();
  const seededReports = await db
    .insert(reports)
    .values([
      {
        reportCode: 'NR-261205-AP01',
        citizenId: cAp.id,
        vehicleNumber: 'AP39AB4521',
        noPlate: false,
        violationCategory: 'FOOTPATH_PARKING',
        notes: 'Silver hatchback parked directly on pedestrian footpath near Benz Circle bus stop.',
        state: 'Andhra Pradesh',
        district: 'NTR (Vijayawada)',
        city: 'Vijayawada',
        municipality: 'Vijayawada Municipal Corporation',
        locality: 'Benz Circle',
        roadStreet: 'MG Road',
        address: 'MG Road, Benz Circle, Vijayawada, Andhra Pradesh 520010',
        latitude: 16.4971,
        longitude: 80.6562,
        status: 'VERIFIED',
        priorityScore: 86,
        priorityReason: 'High-severity violation (Footpath Parking) · Strong evidence clarity (92/100) · Repeat vehicle indicator',
        isRepeatVehicle: true,
        reviewedBy: commissioner.id,
        reviewedAt: new Date(now - 3600000 * 6),
        reviewNote: 'Verified footpath obstruction; e-Challan issued under MV Act Sec 122.',
        fineIssued: true,
        createdAt: new Date(now - 3600000 * 18),
      },
      {
        reportCode: 'NR-261205-MH02',
        citizenId: cMh.id,
        vehicleNumber: 'MH01DE7812',
        noPlate: false,
        violationCategory: 'NO_PARKING_ZONE',
        notes: 'Dark sedan parked directly beneath No Parking signboard during peak office hours.',
        state: 'Maharashtra',
        district: 'Mumbai Suburban',
        city: 'Mumbai',
        municipality: 'Brihanmumbai Municipal Corporation (BMC)',
        locality: 'Bandra Kurla Complex',
        roadStreet: 'G Block Road',
        address: 'G Block, Bandra Kurla Complex, Mumbai, Maharashtra 400051',
        latitude: 19.0653,
        longitude: 72.8686,
        status: 'PENDING',
        priorityScore: 78,
        priorityReason: 'Strong evidence clarity (94/100) · Active hotspot cluster zone',
        isRepeatVehicle: true,
        createdAt: new Date(now - 3600000 * 3),
      },
      {
        reportCode: 'NR-261205-KA03',
        citizenId: cKa.id,
        vehicleNumber: 'KA01MJ9034',
        noPlate: false,
        violationCategory: 'DOUBLE_PARKING',
        notes: 'Two vehicles double parked outside commercial storefronts causing lane bottleneck.',
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        city: 'Bengaluru',
        municipality: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
        locality: 'Indiranagar',
        roadStreet: '100 Feet Road',
        address: '100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038',
        latitude: 12.9784,
        longitude: 77.6408,
        status: 'VERIFIED',
        priorityScore: 82,
        priorityReason: 'High-severity violation (Double Parking) · Active hotspot cluster zone',
        reviewedBy: commissioner.id,
        reviewedAt: new Date(now - 3600000 * 12),
        reviewNote: 'Confirmed lane obstruction on 100 Feet Road.',
        fineIssued: true,
        createdAt: new Date(now - 3600000 * 28),
      },
      {
        reportCode: 'NR-261205-DL04',
        citizenId: cDl.id,
        vehicleNumber: 'DL3CAF6120',
        noPlate: false,
        violationCategory: 'BLOCKING_FIRE_EXIT',
        notes: 'SUV obstructing designated hospital emergency fire gate.',
        state: 'Delhi (NCT)',
        district: 'New Delhi',
        city: 'New Delhi',
        municipality: 'New Delhi Municipal Council (NDMC)',
        locality: 'Connaught Place',
        roadStreet: 'Outer Circle',
        address: 'Outer Circle, Connaught Place, New Delhi 110001',
        latitude: 28.6328,
        longitude: 77.2197,
        status: 'PENDING',
        priorityScore: 94,
        priorityReason: 'High-severity violation (Blocking Fire Exit) · Strong evidence clarity (89/100)',
        createdAt: new Date(now - 3600000 * 2),
      },
      {
        reportCode: 'NR-261205-WB05',
        citizenId: cMh.id,
        vehicleNumber: null,
        noPlate: true,
        violationCategory: 'NO_NUMBER_PLATE',
        notes: 'Two-wheeler parked illegally on footpath with rear registration plate missing.',
        state: 'West Bengal',
        district: 'Kolkata',
        city: 'Kolkata',
        municipality: 'Kolkata Municipal Corporation',
        locality: 'Park Street',
        roadStreet: 'Mother Teresa Sarani',
        address: 'Park Street, Kolkata, West Bengal 700016',
        latitude: 22.5535,
        longitude: 88.3531,
        status: 'UNDER_REVIEW',
        priorityScore: 91,
        priorityReason: 'High-severity violation (No Number Plate) · No number plate requires rapid manual triage',
        createdAt: new Date(now - 3600000 * 5),
      },
      {
        reportCode: 'NR-261205-TN06',
        citizenId: cKa.id,
        vehicleNumber: 'TN09CZ2218',
        noPlate: false,
        violationCategory: 'FOOTPATH_PARKING',
        notes: 'Hatchback parked across pedestrian walkway near T. Nagar shopping corridor.',
        state: 'Tamil Nadu',
        district: 'Chennai',
        city: 'Chennai',
        municipality: 'Greater Chennai Corporation',
        locality: 'T. Nagar',
        roadStreet: 'Usman Road',
        address: 'Usman Road, T. Nagar, Chennai, Tamil Nadu 600017',
        latitude: 13.0418,
        longitude: 80.2341,
        status: 'VERIFIED',
        priorityScore: 80,
        priorityReason: 'High-severity violation (Footpath Parking) · Strong evidence clarity (91/100)',
        reviewedBy: commissioner.id,
        reviewedAt: new Date(now - 3600000 * 24),
        fineIssued: false,
        createdAt: new Date(now - 3600000 * 48),
      },
      {
        reportCode: 'NR-261205-GJ07',
        citizenId: cDl.id,
        vehicleNumber: 'GJ01KH8890',
        noPlate: false,
        violationCategory: 'WRONG_SIDE_PARKING',
        notes: 'Vehicle parked against traffic flow on SG Highway service lane.',
        state: 'Gujarat',
        district: 'Ahmedabad',
        city: 'Ahmedabad',
        municipality: 'Ahmedabad Municipal Corporation',
        locality: 'SG Highway',
        roadStreet: 'Sarkhej-Gandhinagar Highway',
        address: 'SG Highway Service Lane, Ahmedabad, Gujarat 380054',
        latitude: 23.0389,
        longitude: 72.5112,
        status: 'PENDING',
        priorityScore: 71,
        priorityReason: 'Standard review priority · Strong evidence clarity (85/100)',
        createdAt: new Date(now - 3600000 * 9),
      },
      {
        reportCode: 'NR-261205-TG08',
        citizenId: cAp.id,
        vehicleNumber: 'AP39AB4521',
        noPlate: false,
        violationCategory: 'NO_PARKING_ZONE',
        notes: 'Same silver hatchback observed parked under No Parking board near Jubilee Hills.',
        state: 'Telangana',
        district: 'Hyderabad',
        city: 'Hyderabad',
        municipality: 'Greater Hyderabad Municipal Corporation (GHMC)',
        locality: 'Jubilee Hills',
        roadStreet: 'Road No. 36',
        address: 'Road No. 36, Jubilee Hills, Hyderabad, Telangana 500033',
        latitude: 17.4326,
        longitude: 78.4071,
        status: 'VERIFIED',
        priorityScore: 88,
        priorityReason: 'Repeat vehicle indicator (2 prior verified reports) · Active hotspot cluster zone',
        isRepeatVehicle: true,
        reviewedBy: commissioner.id,
        reviewedAt: new Date(now - 3600000 * 4),
        fineIssued: true,
        createdAt: new Date(now - 3600000 * 10),
      },
    ])
    .returning();

  // 5. Attach Real Evidence Photos & Structured AI Analyses
  const mediaImages = [
    IMG_FOOTPATH,
    IMG_NO_PARKING,
    IMG_DOUBLE_PARKING,
    IMG_NO_PARKING,
    IMG_FOOTPATH,
    IMG_FOOTPATH,
    IMG_DOUBLE_PARKING,
    IMG_NO_PARKING,
  ];

  for (let i = 0; i < seededReports.length; i++) {
    const rep = seededReports[i];
    const imgUrl = mediaImages[i % mediaImages.length];
    await db.insert(reportMedia).values({
      reportId: rep.id,
      fileName: `evidence_${rep.reportCode.toLowerCase()}.jpg`,
      mimeType: 'image/jpeg',
      mediaType: 'IMAGE',
      fileSize: 248000,
      storagePath: imgUrl,
      publicUrl: imgUrl,
      perceptualHash: `a1b2c3d4e5f6000${i}`,
      exifStripped: true,
    });

    await db.insert(aiAnalysis).values({
      reportId: rep.id,
      detectedPlate: rep.vehicleNumber,
      plateConfidence: rep.noPlate ? 0 : 94 - (i % 5),
      multipleVehicles: i === 2,
      candidateVehiclesJson: rep.vehicleNumber
        ? [{ description: 'Primary parked passenger vehicle', plate: rep.vehicleNumber, confidence: 94 }]
        : [],
      suggestedViolation: rep.violationCategory,
      violationConfidence: 91 - (i % 4),
      visualObservations: `Clear daylight frame showing vehicle relative to curb markings and urban traffic corridor in ${rep.city}.`,
      evidenceQualityScore: 88 + (i % 7),
      qualitySuggestionsJson: ['Include street landmark sign for complete geographic verification.'],
      authenticityFlag: 'CLEAR',
      authenticityNotes: 'Consistent lighting, natural street perspective, no screen-capture moiré detected.',
      neutralSummary: `Citizen report ${rep.reportCode} documents potential ${rep.violationCategory.replace(/_/g, ' ')} at ${rep.address}. Human officer review required prior to legal enforcement.`,
      needsHumanReview: true,
    });
  }

  // 6. Vehicle Repeat-Offender Records
  await db.insert(vehicleRecords).values([
    {
      plateNumber: 'AP39AB4521',
      verifiedViolationCount: 3,
      totalFinesAmount: 2500,
      lastIncidentAt: new Date(now - 3600000 * 4),
      lastState: 'Telangana',
      lastCity: 'Hyderabad',
      isRepeatOffender: true,
    },
    {
      plateNumber: 'MH01DE7812',
      verifiedViolationCount: 2,
      totalFinesAmount: 1500,
      lastIncidentAt: new Date(now - 3600000 * 36),
      lastState: 'Maharashtra',
      lastCity: 'Mumbai',
      isRepeatOffender: true,
    },
    {
      plateNumber: 'KA01MJ9034',
      verifiedViolationCount: 1,
      totalFinesAmount: 1000,
      lastIncidentAt: new Date(now - 3600000 * 12),
      lastState: 'Karnataka',
      lastCity: 'Bengaluru',
      isRepeatOffender: false,
    },
  ]);

  // 7. Seeded Fines (e-Challans)
  await db.insert(fines).values([
    {
      challanNumber: 'CH-AP-261205-001',
      reportId: seededReports[0].id,
      vehicleNumber: 'AP39AB4521',
      violationCategory: 'FOOTPATH_PARKING',
      amountInr: 1000,
      legalSection: 'MV Act Sec 122 / 177A',
      jurisdictionState: 'Andhra Pradesh',
      jurisdictionCity: 'Vijayawada',
      issuedBy: commissioner.id,
      status: 'ISSUED',
    },
    {
      challanNumber: 'CH-KA-261205-002',
      reportId: seededReports[2].id,
      vehicleNumber: 'KA01MJ9034',
      violationCategory: 'DOUBLE_PARKING',
      amountInr: 1000,
      legalSection: 'MV Act Sec 122 / 201',
      jurisdictionState: 'Karnataka',
      jurisdictionCity: 'Bengaluru',
      issuedBy: commissioner.id,
      status: 'PAID',
    },
    {
      challanNumber: 'CH-TG-261205-003',
      reportId: seededReports[7].id,
      vehicleNumber: 'AP39AB4521',
      violationCategory: 'NO_PARKING_ZONE',
      amountInr: 500,
      legalSection: 'MV Act Sec 122 / 177',
      jurisdictionState: 'Telangana',
      jurisdictionCity: 'Hyderabad',
      issuedBy: commissioner.id,
      status: 'ISSUED',
    },
  ]);

  // 8. Seeded Funded Rewards Catalogue
  await db.insert(rewards).values([
    {
      title: 'Indian Filter Coffee & Cafe Voucher (₹250)',
      category: 'CAFE_VOUCHER',
      description: 'Redeemable at participating civic-partner cafes across all Tier 1 & Tier 2 Indian cities.',
      pointsCost: 100,
      sponsorName: 'Civic Mobility CSR Fund',
      fundingVerified: true,
      stockAvailable: 120,
      active: true,
    },
    {
      title: 'Public Transit & Retail Voucher (₹500)',
      category: 'SHOPPING_VOUCHER',
      description: 'Verified e-voucher usable for metro smart-card recharge or partner retail stores.',
      pointsCost: 200,
      sponsorName: 'National Urban Mobility Alliance',
      fundingVerified: true,
      stockAvailable: 80,
      active: true,
    },
    {
      title: 'Road Safety Student Scholarship Grant (₹2,000)',
      category: 'SCHOLARSHIP_ASSISTANCE',
      description: 'Direct educational stipend contribution for college & university civic safety volunteers.',
      pointsCost: 500,
      sponsorName: 'Safe Roads India Foundation',
      fundingVerified: true,
      stockAvailable: 25,
      active: true,
    },
    {
      title: 'Verified Direct Civic Cash Incentive (₹1,000)',
      category: 'CASH_REWARD',
      description: 'Department-approved UPI civic incentive disbursed upon Commissioner approval.',
      pointsCost: 350,
      sponsorName: 'Municipal Traffic Enforcement Trust',
      fundingVerified: true,
      stockAvailable: 40,
      active: true,
    },
  ]);

  // 9. Points Ledger & Hotspot Aggregates & System Settings
  await db.insert(pointsLedger).values([
    {
      userId: cAp.id,
      reportId: seededReports[0].id,
      delta: 20,
      reason: 'Verified report + recorded fine bonus (NR-261205-AP01)',
      balanceAfter: 185,
    },
    {
      userId: cKa.id,
      reportId: seededReports[2].id,
      delta: 20,
      reason: 'Verified report + recorded fine bonus (NR-261205-KA03)',
      balanceAfter: 145,
    },
  ]);

  await db.insert(hotspotAggregates).values([
    {
      state: 'Andhra Pradesh',
      district: 'NTR (Vijayawada)',
      city: 'Vijayawada',
      locality: 'Benz Circle / MG Road',
      latitude: 16.4971,
      longitude: 80.6562,
      violationCategory: 'FOOTPATH_PARKING',
      reportCount: 14,
      verifiedCount: 11,
      riskScore: 86,
    },
    {
      state: 'Maharashtra',
      district: 'Mumbai Suburban',
      city: 'Mumbai',
      locality: 'Bandra Kurla Complex',
      latitude: 19.0653,
      longitude: 72.8686,
      violationCategory: 'NO_PARKING_ZONE',
      reportCount: 22,
      verifiedCount: 18,
      riskScore: 91,
    },
    {
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      city: 'Bengaluru',
      locality: 'Indiranagar 100 Feet Road',
      latitude: 12.9784,
      longitude: 77.6408,
      violationCategory: 'DOUBLE_PARKING',
      reportCount: 19,
      verifiedCount: 15,
      riskScore: 88,
    },
    {
      state: 'Delhi (NCT)',
      district: 'New Delhi',
      city: 'New Delhi',
      locality: 'Connaught Place Outer Circle',
      latitude: 28.6328,
      longitude: 77.2197,
      violationCategory: 'BLOCKING_FIRE_EXIT',
      reportCount: 17,
      verifiedCount: 13,
      riskScore: 93,
    },
    {
      state: 'Tamil Nadu',
      district: 'Chennai',
      city: 'Chennai',
      locality: 'T. Nagar Usman Road',
      latitude: 13.0418,
      longitude: 80.2341,
      violationCategory: 'FOOTPATH_PARKING',
      reportCount: 12,
      verifiedCount: 9,
      riskScore: 79,
    },
    {
      state: 'West Bengal',
      district: 'Kolkata',
      city: 'Kolkata',
      locality: 'Park Street Corridor',
      latitude: 22.5535,
      longitude: 88.3531,
      violationCategory: 'NO_NUMBER_PLATE',
      reportCount: 9,
      verifiedCount: 7,
      riskScore: 74,
    },
  ]);

  await db
    .insert(systemSettings)
    .values({
      key: 'violation_fine_tariffs',
      valueJson: Object.fromEntries(
        VIOLATION_CATEGORIES.map((v) => [
          v.code,
          { label: v.label, amountInr: v.defaultFineInr, legalSection: v.legalSection },
        ])
      ),
      updatedBy: commissioner.id,
    })
    .onConflictDoNothing();

  await db.insert(notifications).values({
    userId: cAp.id,
    title: 'Report Verified & Points Credited',
    message: 'Report NR-261205-AP01 was verified by Vijayawada Traffic Authority (+20 pts).',
    type: 'VERIFIED',
    link: '/citizen/reports',
  });

  await db.insert(auditLog).values({
    actorId: commissioner.id,
    actorRole: 'NATIONAL_ADMIN',
    action: 'SYSTEM_INITIALIZED',
    entityType: 'PLATFORM',
    entityId: 'NAGARARAKSHA-IN',
    detailsJson: { statesSupported: 28, unionTerritoriesSupported: 8 },
    ipAddress: '127.0.0.1',
  });
}

// Helper to ensure an authorized Google Sign-In user matching owner email gets National Admin
export async function findOrBootstrapOwnerOfficer(uid: string, email: string, fullName: string) {
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing.length && existing[0].role !== 'CITIZEN') {
    if (existing[0].uid !== uid) {
      const [updated] = await db
        .update(users)
        .set({ uid, fullName: existing[0].fullName || fullName })
        .where(eq(users.id, existing[0].id))
        .returning();
      return updated;
    }
    return existing[0];
  }
  return null;
}
