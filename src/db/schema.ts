import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Departments
export const departments = pgTable('departments', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  state: text('state').notNull(),
  district: text('district'),
  city: text('city'),
  jurisdictionLevel: text('jurisdiction_level').notNull().default('CITY'), // NATIONAL | STATE | DISTRICT | CITY
  contactEmail: text('contact_email'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 2. Jurisdictions
export const jurisdictions = pgTable(
  'jurisdictions',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    code: text('code').notNull().unique(),
    level: text('level').notNull(), // NATIONAL | STATE | DISTRICT | CITY | MUNICIPALITY
    state: text('state'),
    district: text('district'),
    city: text('city'),
    municipality: text('municipality'),
    departmentId: integer('department_id').references(() => departments.id),
    boundsJson: jsonb('bounds_json'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_jurisdictions_state_city').on(table.state, table.city),
  ]
);

// 3. Users (Citizens & Government Officials strictly separated by role)
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(), // Firebase UID or local auth UID
    email: text('email').notNull(),
    phone: text('phone'),
    passwordHash: text('password_hash'),
    fullName: text('full_name').notNull(),
    role: text('role').notNull().default('CITIZEN'), // CITIZEN | CITY_OFFICER | DISTRICT_OFFICER | STATE_ADMIN | NATIONAL_ADMIN
    badgeNumber: text('badge_number'),
    designation: text('designation'),
    state: text('state').notNull().default('Delhi'),
    district: text('district').notNull().default('New Delhi'),
    city: text('city').notNull().default('New Delhi'),
    municipality: text('municipality'),
    departmentId: integer('department_id').references(() => departments.id),
    jurisdictionId: integer('jurisdiction_id').references(() => jurisdictions.id),
    jurisdictionLevel: text('jurisdiction_level').default('CITY'), // NATIONAL | STATE | DISTRICT | CITY
    points: integer('points').notNull().default(0),
    streakDays: integer('streak_days').notNull().default(0),
    lastReportDate: text('last_report_date'),
    strikeCount: integer('strike_count').notNull().default(0),
    isBanned: boolean('is_banned').notNull().default(false),
    banExpiresAt: timestamp('ban_expires_at'),
    language: text('language').notNull().default('en'), // en | hi | te
    privacyConsent: boolean('privacy_consent').notNull().default(false),
    phoneVerified: boolean('phone_verified').notNull().default(false),
    failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
    lockedUntil: timestamp('locked_until'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_users_email_role_portal').on(table.email, table.role),
    index('idx_users_role').on(table.role),
    index('idx_users_geo').on(table.state, table.district, table.city),
  ]
);

// 4. Officer Assignments
export const officerAssignments = pgTable('officer_assignments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  departmentId: integer('department_id')
    .references(() => departments.id)
    .notNull(),
  jurisdictionId: integer('jurisdiction_id')
    .references(() => jurisdictions.id)
    .notNull(),
  badgeNumber: text('badge_number').notNull(),
  designation: text('designation').notNull(),
  assignedBy: integer('assigned_by').references(() => users.id),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 5. OTP Codes
export const otpCodes = pgTable(
  'otp_codes',
  {
    id: serial('id').primaryKey(),
    identifier: text('identifier').notNull(), // phone or email
    codeHash: text('code_hash').notNull(),
    purpose: text('purpose').notNull().default('REGISTRATION'), // REGISTRATION | PASSWORD_RESET | LOGIN
    expiresAt: timestamp('expires_at').notNull(),
    consumed: boolean('consumed').notNull().default(false),
    attempts: integer('attempts').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_otp_identifier').on(table.identifier)]
);

// 6. Reports
export const reports = pgTable(
  'reports',
  {
    id: serial('id').primaryKey(),
    reportCode: text('report_code').notNull().unique(),
    citizenId: integer('citizen_id')
      .references(() => users.id)
      .notNull(),
    vehicleNumber: text('vehicle_number'),
    noPlate: boolean('no_plate').notNull().default(false),
    violationCategory: text('violation_category').notNull(),
    notes: text('notes'),
    state: text('state').notNull(),
    district: text('district').notNull(),
    city: text('city').notNull(),
    municipality: text('municipality'),
    locality: text('locality'),
    roadStreet: text('road_street'),
    address: text('address').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    status: text('status').notNull().default('PENDING'), // PENDING | UNDER_REVIEW | NEEDS_EVIDENCE | VERIFIED | REJECTED | DUPLICATE | ESCALATED
    priorityScore: integer('priority_score').notNull().default(50),
    priorityReason: text('priority_reason'),
    duplicateGroupId: text('duplicate_group_id'),
    isRepeatVehicle: boolean('is_repeat_vehicle').notNull().default(false),
    reviewedBy: integer('reviewed_by').references(() => users.id),
    reviewedAt: timestamp('reviewed_at'),
    reviewNote: text('review_note'),
    rejectionReason: text('rejection_reason'),
    fineIssued: boolean('fine_issued').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_reports_status').on(table.status),
    index('idx_reports_geo').on(table.state, table.district, table.city),
    index('idx_reports_plate').on(table.vehicleNumber),
    index('idx_reports_citizen').on(table.citizenId),
    index('idx_reports_created').on(table.createdAt),
  ]
);

// 7. Report Media
export const reportMedia = pgTable(
  'report_media',
  {
    id: serial('id').primaryKey(),
    reportId: integer('report_id')
      .references(() => reports.id, { onDelete: 'cascade' })
      .notNull(),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    mediaType: text('media_type').notNull(), // IMAGE | VIDEO
    fileSize: integer('file_size').notNull(),
    storagePath: text('storage_path').notNull(),
    publicUrl: text('public_url'),
    perceptualHash: text('perceptual_hash'),
    exifStripped: boolean('exif_stripped').notNull().default(true),
    exifLat: doublePrecision('exif_lat'),
    exifLng: doublePrecision('exif_lng'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_media_report').on(table.reportId),
    index('idx_media_phash').on(table.perceptualHash),
  ]
);

// 8. AI Analysis
export const aiAnalysis = pgTable(
  'ai_analysis',
  {
    id: serial('id').primaryKey(),
    reportId: integer('report_id')
      .references(() => reports.id, { onDelete: 'cascade' })
      .notNull(),
    detectedPlate: text('detected_plate'),
    plateConfidence: integer('plate_confidence').default(0),
    multipleVehicles: boolean('multiple_vehicles').notNull().default(false),
    candidateVehiclesJson: jsonb('candidate_vehicles_json'),
    suggestedViolation: text('suggested_violation'),
    violationConfidence: integer('violation_confidence').default(0),
    visualObservations: text('visual_observations'),
    evidenceQualityScore: integer('evidence_quality_score').default(0),
    qualitySuggestionsJson: jsonb('quality_suggestions_json'),
    authenticityFlag: text('authenticity_flag').notNull().default('CLEAR'), // CLEAR | REVIEW_RECOMMENDED | SUSPICIOUS
    authenticityNotes: text('authenticity_notes'),
    videoSummary: text('video_summary'),
    neutralSummary: text('neutral_summary'),
    needsHumanReview: boolean('needs_human_review').notNull().default(true),
    rawModelOutputJson: jsonb('raw_model_output_json'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_ai_report').on(table.reportId)]
);

// 9. Vehicle Records (Repeat Offenders - strictly authority-only access)
export const vehicleRecords = pgTable(
  'vehicle_records',
  {
    id: serial('id').primaryKey(),
    plateNumber: text('plate_number').notNull().unique(),
    verifiedViolationCount: integer('verified_violation_count').notNull().default(0),
    totalFinesAmount: integer('total_fines_amount').notNull().default(0),
    lastIncidentAt: timestamp('last_incident_at'),
    lastState: text('last_state'),
    lastCity: text('last_city'),
    isRepeatOffender: boolean('is_repeat_offender').notNull().default(false),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_vehicle_repeat').on(table.isRepeatOffender)]
);

// 10. Fines
export const fines = pgTable(
  'fines',
  {
    id: serial('id').primaryKey(),
    challanNumber: text('challan_number').notNull().unique(),
    reportId: integer('report_id')
      .references(() => reports.id)
      .notNull(),
    vehicleNumber: text('vehicle_number').notNull(),
    violationCategory: text('violation_category').notNull(),
    amountInr: integer('amount_inr').notNull(),
    legalSection: text('legal_section').notNull(),
    jurisdictionState: text('jurisdiction_state').notNull(),
    jurisdictionCity: text('jurisdiction_city').notNull(),
    issuedBy: integer('issued_by')
      .references(() => users.id)
      .notNull(),
    status: text('status').notNull().default('ISSUED'), // ISSUED | PAID | CONTESTED | REVERSED
    reversalReason: text('reversal_reason'),
    issuedAt: timestamp('issued_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_fines_report').on(table.reportId),
    index('idx_fines_geo').on(table.jurisdictionState, table.jurisdictionCity),
  ]
);

// 11. Strikes
export const strikes = pgTable(
  'strikes',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    reportId: integer('report_id').references(() => reports.id),
    reason: text('reason').notNull(),
    issuedBy: integer('issued_by')
      .references(() => users.id)
      .notNull(),
    reversed: boolean('reversed').notNull().default(false),
    reversedBy: integer('reversed_by').references(() => users.id),
    reversalReason: text('reversal_reason'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_strikes_user').on(table.userId)]
);

// 12. Bans
export const bans = pgTable(
  'bans',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    reason: text('reason').notNull(),
    startsAt: timestamp('starts_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    active: boolean('active').notNull().default(true),
    reversedBy: integer('reversed_by').references(() => users.id),
    reversalReason: text('reversal_reason'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_bans_user').on(table.userId)]
);

// 13. Points Ledger
export const pointsLedger = pgTable(
  'points_ledger',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    reportId: integer('report_id').references(() => reports.id),
    delta: integer('delta').notNull(),
    reason: text('reason').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_points_user').on(table.userId)]
);

// 14. Rewards Catalogue
export const rewards = pgTable('rewards', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(), // CAFE_VOUCHER | SHOPPING_VOUCHER | SCHOLARSHIP_ASSISTANCE | CASH_REWARD
  description: text('description').notNull(),
  pointsCost: integer('points_cost').notNull(),
  sponsorName: text('sponsor_name').notNull(),
  fundingVerified: boolean('funding_verified').notNull().default(true),
  stockAvailable: integer('stock_available').notNull().default(50),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 15. Redemptions
export const redemptions = pgTable(
  'redemptions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    rewardId: integer('reward_id')
      .references(() => rewards.id)
      .notNull(),
    pointsSpent: integer('points_spent').notNull(),
    status: text('status').notNull().default('PENDING'), // PENDING | APPROVED | REJECTED | FULFILLED
    reviewedBy: integer('reviewed_by').references(() => users.id),
    reviewNote: text('review_note'),
    voucherCode: text('voucher_code'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_redemptions_user').on(table.userId)]
);

// 16. Notifications
export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    type: text('type').notNull().default('INFO'), // INFO | VERIFIED | REJECTED | POINTS | REWARD | STRIKE
    read: boolean('read').notNull().default(false),
    link: text('link'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_notifications_user').on(table.userId)]
);

// 17. Audit Log
export const auditLog = pgTable(
  'audit_log',
  {
    id: serial('id').primaryKey(),
    actorId: integer('actor_id').references(() => users.id),
    actorRole: text('actor_role').notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    detailsJson: jsonb('details_json'),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_audit_created').on(table.createdAt)]
);

// 18. Hotspot Aggregates
export const hotspotAggregates = pgTable(
  'hotspot_aggregates',
  {
    id: serial('id').primaryKey(),
    state: text('state').notNull(),
    district: text('district').notNull(),
    city: text('city').notNull(),
    locality: text('locality').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    violationCategory: text('violation_category').notNull(),
    reportCount: integer('report_count').notNull().default(1),
    verifiedCount: integer('verified_count').notNull().default(0),
    riskScore: integer('risk_score').notNull().default(40),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_hotspots_geo').on(table.state, table.district, table.city)]
);

// 19. Data Deletion Requests (DPDP Compliance)
export const dataDeletionRequests = pgTable('data_deletion_requests', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('REQUESTED'), // REQUESTED | IN_REVIEW | COMPLETED
  createdAt: timestamp('created_at').defaultNow().notNull(),
  processedAt: timestamp('processed_at'),
});

// 20. System Settings (Jurisdiction fine tariffs, retention rules, first-run bootstrap)
export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  valueJson: jsonb('value_json').notNull(),
  updatedBy: integer('updated_by').references(() => users.id),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  department: one(departments, {
    fields: [users.departmentId],
    references: [departments.id],
  }),
  jurisdiction: one(jurisdictions, {
    fields: [users.jurisdictionId],
    references: [jurisdictions.id],
  }),
  reports: many(reports),
  pointsEntries: many(pointsLedger),
  redemptions: many(redemptions),
  notifications: many(notifications),
}));

export const reportsRelations = relations(reports, ({ one, many }) => ({
  citizen: one(users, {
    fields: [reports.citizenId],
    references: [users.id],
  }),
  media: many(reportMedia),
  analyses: many(aiAnalysis),
  fines: many(fines),
}));

export const reportMediaRelations = relations(reportMedia, ({ one }) => ({
  report: one(reports, {
    fields: [reportMedia.reportId],
    references: [reports.id],
  }),
}));

export const aiAnalysisRelations = relations(aiAnalysis, ({ one }) => ({
  report: one(reports, {
    fields: [aiAnalysis.reportId],
    references: [reports.id],
  }),
}));
