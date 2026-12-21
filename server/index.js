import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { config } from './config.js';
import { initDatabase } from './db/index.js';
import publicRoutes from './routes/public.js';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import portalRoutes from './routes/portal.js';

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS for dev server and separated frontend hosting (e.g. Cloudflare Pages -> Render)
const configuredOrigins = String(config.corsOrigin || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const allowedOrigins = new Set([
  ...configuredOrigins,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : '';
  if (origin && allowedOrigins.has(normalizedOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization'
    );
    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, DELETE, OPTIONS'
    );
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  return next();
});

app.use(express.json({ limit: '6mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Ensure uploads directory exists and serve uploaded images safely
fs.mkdirSync(config.uploadsDir, { recursive: true });
app.use('/uploads', express.static(config.uploadsDir));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: "TECHSYS'27 API", dbClient: config.dbClient });
});

// Routes
app.use('/api/public', publicRoutes);
app.use('/api/admin', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/portal', portalRoutes);

// 404 for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Serve built frontend in production
if (fs.existsSync(config.distDir)) {
  app.use(express.static(config.distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(config.distDir, 'index.html'));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err);
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Image must be 6 MB or smaller.' });
  }
  if (err?.message?.includes('Only JPG, PNG')) {
    return res.status(400).json({ error: err.message });
  }
  return res.status(500).json({ error: 'Internal server error' });
});

async function start() {
  await initDatabase();
  app.listen(config.port, () => {
    console.log(
      `[TECHSYS'27] Server running on http://localhost:${config.port} (${config.dbClient})`
    );
  });
}

start().catch((err) => {
  console.error('[Startup Failed]', err);
  process.exit(1);
});
