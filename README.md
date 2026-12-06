# NAGARARAKSHA — National Civic Traffic Intelligence Network
**"Smarter Citizens. Safer Roads. Stronger India."**

NAGARARAKSHA is a nationwide, multi-state, multi-city civic traffic violation reporting and government enforcement platform built for all **28 Indian States and 8 Union Territories**.

## Architecture: Two Completely Separate Portals

1. **Platform A — Citizen Portal (`/citizen/*` · `citizen.nagararaksha.in`)**
   - OTP mobile verification, email/password registration, and Google Sign-In.
   - Photographic & video violation reporting with server-side EXIF metadata stripping, perceptual hashing duplicate detection, and Gemini Vision advisory ANPR plate extraction & violation classification.
   - Dual-engine interactive location pinning (Google Maps Platform + OpenStreetMap) with reverse geocoding across India's 8-level geographic hierarchy.
   - My Reports tracker, Points & Civic Rewards ledger (+15 verified, +5 challan bonus, +25 7-day streak), anonymized city/national leaderboards, multilingual UI & AI Assistant (English, Hindi, Telugu), and DPDP Act privacy & deletion controls.

2. **Platform B — Government / Commissioner Portal (`/authority/*` · `authority.nagararaksha.in`)**
   - Completely isolated authentication, layout, and API authorization (citizen tokens are rejected with `HTTP 403` and logged).
   - Zero public self-registration for officials; supports first-run atomic National Commissioner claim, Badge/Email password login, and pre-provisioned Google SSO.
   - Multi-tier jurisdiction data isolation (`CITY_OFFICER`, `DISTRICT_OFFICER`, `STATE_ADMIN`, `NATIONAL_ADMIN`).
   - Human-in-the-loop case review, Motor Vehicles Act e-challan issuance & mandatory-reason reversal, 3-strike 7-day ban enforcement & reversal, repeat-offender vehicle registry, national hotspot map, State/District/City comparative analytics, safe CSV export, immutable audit ledger, and Gemini Government AI Assistant.

## Local & Production Setup

### Environment Variables
Copy `.env.example` to `.env` and set the required server-side secrets (never commit `.env`):
- `GEMINI_API_KEY` — Google Gemini API key (server-side only).
- `VITE_GOOGLE_MAPS_API_KEY` — Google Maps Platform key (JavaScript Maps + Geocoding APIs).
- `SQL_HOST`, `SQL_PORT`, `SQL_DATABASE`, `SQL_USER`, `SQL_PASSWORD` — PostgreSQL / Cloud SQL connection parameters.
- `JWT_SECRET` — Strong random signing secret for Bearer sessions and signed media tokens.
- `COMMISSIONER_INVITE_CODE` — Optional provisioning secret required to claim additional National Commissioner accounts.
- Optional integrations: Twilio (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`), S3 private bucket (`S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`), SMTP email (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`).

### Commands
```bash
npm install
npm test          # Run domain rule unit tests (node:test)
npm run dev       # Start Express API + Vite dev server on port 3000
npm run build     # Build production frontend bundle
npm start         # Run production server on port 3000
```

### Deployment (Docker / Render / Railway / Cloud Run)
- **Docker Compose**: `docker compose up --build`
- **Render / Railway**: Connect repository, select Docker runtime, configure the environment variables above, and attach a managed PostgreSQL instance.
