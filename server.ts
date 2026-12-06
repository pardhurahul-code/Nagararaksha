import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { reportMedia, reports } from './src/db/schema.ts';
import { ensureSeeded } from './src/server/seed.ts';
import { citizenRouter } from './src/server/routes/citizenRoutes.ts';
import { authorityRouter } from './src/server/routes/authorityRoutes.ts';
import { verifyMediaAccessToken } from './src/server/middleware/auth.ts';
import { findNearestIndianCity } from './src/shared/indiaGeography.ts';

const PORT = Number(process.env.PORT || 3000);
const PRIVATE_UPLOAD_DIR = path.resolve(process.cwd(), 'private_uploads');

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers (preserve iframe embedding in AI Studio)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));

  // Instant healthcheck (registered before DB seed middleware for fast Cloud Run probes)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'NAGARARAKSHA API' });
  });

  // API Rate Limiting
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down and try again shortly.' },
  });
  app.use('/api', apiLimiter);

  // Lazy database seed on first API traffic (never eager startup probe)
  app.use('/api', async (_req, _res, next) => {
    await ensureSeeded();
    next();
  });

  // Public Anonymized National Civic Statistics (No PII, no vehicle plates)
  app.get('/api/public/stats', async (_req, res) => {
    try {
      const allReports = await db
        .select({
          state: reports.state,
          city: reports.city,
          status: reports.status,
          fineIssued: reports.fineIssued,
        })
        .from(reports);

      const states = new Set(allReports.map((r) => r.state));
      const cities = new Set(allReports.map((r) => r.city));

      return res.json({
        totalReports: allReports.length,
        verifiedReports: allReports.filter((r) => r.status === 'VERIFIED').length,
        challansIssued: allReports.filter((r) => r.fineIssued).length,
        activeStates: states.size,
        activeCities: cities.size,
        supportedStatesAndUTs: 36,
      });
    } catch (err) {
      console.error('Public stats error:', err);
      return res.status(500).json({ error: 'Unable to load national metrics.' });
    }
  });

  // Server-side Reverse Geocoding Proxy (Google Geocoding REST API + Indian Geography Fallback)
  app.get('/api/geocode/reverse', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    }

    const nearest = findNearestIndianCity(lat, lng);
    const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY;

    if (mapsKey) {
      try {
        const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(`${lat},${lng}`)}&region=in&key=${encodeURIComponent(mapsKey)}`;
        const gRes = await fetch(url);
        if (gRes.status === 429) {
          return res.status(429).json({
            error: 'RESOURCE_EXHAUSTED',
            fallback: {
              address: `${nearest.city}, ${nearest.district}, ${nearest.state}, India`,
              ...nearest,
            },
          });
        }
        const data = (await gRes.json()) as {
          status?: string;
          results?: Array<{
            formatted_address?: string;
            address_components?: Array<{ long_name: string; types: string[] }>;
          }>;
        };

        if (data.status === 'OK' && data.results && data.results.length > 0) {
          const top = data.results[0];
          const comps = top.address_components || [];
          const findComp = (type: string) => comps.find((c) => c.types.includes(type))?.long_name;
          return res.json({
            source: 'GOOGLE_GEOCODING',
            address: top.formatted_address || `${nearest.city}, ${nearest.state}`,
            roadStreet: findComp('route') || '',
            locality: findComp('sublocality_level_1') || findComp('sublocality') || findComp('neighborhood') || '',
            city: findComp('locality') || nearest.city,
            district: findComp('administrative_area_level_2') || nearest.district,
            state: findComp('administrative_area_level_1') || nearest.state,
            municipality: nearest.municipality,
          });
        }
      } catch (err) {
        console.warn('Google reverse geocoding proxy fallback:', err);
      }
    }

    return res.json({
      source: 'INDIA_GEO_FALLBACK',
      address: `Near ${nearest.city} Corridor, ${nearest.district}, ${nearest.state}, India`,
      roadStreet: '',
      locality: nearest.city,
      city: nearest.city,
      district: nearest.district,
      state: nearest.state,
      municipality: nearest.municipality,
    });
  });

  // Signed Private Evidence Media Endpoint (Blocks unauthorized media access!)
  app.get('/api/media/:id', async (req, res) => {
    try {
      const mediaId = Number(req.params.id);
      const token = String(req.query.token || '');
      const verified = verifyMediaAccessToken(token);
      if (!verified || verified.mediaId !== mediaId) {
        return res.status(403).json({ error: 'Unauthorized or expired signed media token.' });
      }

      const [media] = await db.select().from(reportMedia).where(eq(reportMedia.id, mediaId)).limit(1);
      if (!media) return res.status(404).json({ error: 'Media record not found.' });

      const resolved = path.resolve(media.storagePath);
      if (!resolved.startsWith(PRIVATE_UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
        return res.status(404).json({ error: 'Media file not found on storage.' });
      }

      res.setHeader('Content-Type', media.mimeType);
      res.setHeader('Cache-Control', 'private, max-age=1800');
      return res.sendFile(resolved);
    } catch (err) {
      console.error('Signed media access error:', err);
      return res.status(500).json({ error: 'Unable to stream evidence file.' });
    }
  });

  // Separate Portal API Namespaces
  app.use('/api/citizen', citizenRouter);
  app.use('/api/authority', authorityRouter);

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NAGARARAKSHA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
