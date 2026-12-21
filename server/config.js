import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

export const config = {
  rootDir: ROOT_DIR,
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  dbClient: (process.env.DB_CLIENT || 'firebase').toLowerCase(),
  firebase: {
    apiKey: process.env.FIREBASE_API_KEY || 'AIzaSyDZJV2GwaOKFNsdkIwzcoBuz_3I6vcDFOw',
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || 'techsys2027-25d1d.firebaseapp.com',
    projectId: process.env.FIREBASE_PROJECT_ID || 'techsys2027-25d1d',
    storageBucket:
      process.env.FIREBASE_STORAGE_BUCKET || 'techsys2027-25d1d.firebasestorage.app',
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || '507359265412',
    appId: process.env.FIREBASE_APP_ID || '1:507359265412:web:941e95d97fcb52f25fb8d1',
    measurementId: process.env.FIREBASE_MEASUREMENT_ID || 'G-7D109Z1C66',
  },
  mysql: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'techsys27',
  },
  sqlitePath: path.resolve(
    ROOT_DIR,
    process.env.SQLITE_PATH || './server/data/techsys27.db'
  ),
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'techsys_admin_session',
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || 24),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  cookieSameSite:
    process.env.COOKIE_SAMESITE ||
    (process.env.COOKIE_SECURE === 'true' ? 'none' : 'lax'),
  googleScriptMail: {
    url: process.env.GOOGLE_SCRIPT_MAIL_URL || '',
    secret: process.env.GOOGLE_SCRIPT_MAIL_SECRET || '',
  },
  brevo: {
    apiKey: process.env.BREVO_API_KEY || '',
    senderEmail: process.env.BREVO_SENDER_EMAIL || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure:
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE === 'true'
        : Number(process.env.SMTP_PORT || 465) === 465,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || '',
  },
  uploadsDir: path.join(ROOT_DIR, 'server', 'uploads'),
  distDir: path.join(ROOT_DIR, 'dist'),
};
