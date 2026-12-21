import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { getRepo, nowSql } from '../db/index.js';
import {
  clearSessionCookie,
  extractToken,
  generateSessionToken,
  getActiveSession,
  hashToken,
  setSessionCookie,
} from '../middleware/auth.js';

const router = Router();

const loginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(200),
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait and try again.' },
});

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const { username, password } = parsed.data;
    const repo = await getRepo();
    const admin = await repo.findAdminByUsername(username);

    if (!admin) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const valid = await bcrypt.compare(password, admin.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    await repo.purgeExpiredSessions(nowSql());

    const token = generateSessionToken();
    const expiresAt = new Date(
      Date.now() + config.sessionTtlHours * 60 * 60 * 1000
    )
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ');

    await repo.createSession({
      id: hashToken(token),
      admin_id: admin.id,
      username: admin.username,
      display_name: admin.display_name,
      role: admin.role || 'super_admin',
      assigned_event_slug: admin.assigned_event_slug || null,
      expires_at: expiresAt,
    });

    setSessionCookie(res, token);
    return res.json({
      admin: {
        id: Number(admin.id),
        username: admin.username,
        displayName: admin.display_name,
        role: admin.role || 'super_admin',
        assignedEventSlug: admin.assigned_event_slug || null,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (token) {
      const repo = await getRepo();
      await repo.deleteSession(hashToken(token));
    }
    clearSessionCookie(res);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', async (req, res, next) => {
  try {
    const session = await getActiveSession(extractToken(req));
    if (!session) {
      return res.status(401).json({ authenticated: false });
    }
    return res.json({
      authenticated: true,
      admin: {
        id: Number(session.admin_id),
        username: session.username,
        displayName: session.display_name,
        role: session.role || 'super_admin',
        assignedEventSlug: session.assigned_event_slug || null,
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
