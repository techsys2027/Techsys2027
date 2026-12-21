import crypto from 'node:crypto';
import { config } from '../config.js';
import { getRepo, nowSql } from '../db/index.js';

export function extractToken(req) {
  const cookieToken = req.cookies?.[config.sessionCookieName];
  if (cookieToken && typeof cookieToken === 'string') return cookieToken;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

export async function getActiveSession(token) {
  if (!token) return null;
  const repo = await getRepo();
  return repo.getActiveSession(hashToken(token), nowSql());
}

export async function requireAdmin(req, res, next) {
  try {
    const token = extractToken(req);
    const session = await getActiveSession(token);
    if (!session) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    req.admin = {
      id: Number(session.admin_id),
      username: session.username,
      displayName: session.display_name,
      role: session.role || 'super_admin',
      assignedEventSlug: session.assigned_event_slug || null,
      sessionId: session.id,
    };
    return next();
  } catch (err) {
    console.error('[Auth] Session check failed:', err);
    return res.status(500).json({ error: 'Authentication service error' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.admin) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (req.admin.role === 'super_admin' || allowedRoles.includes(req.admin.role)) {
      return next();
    }
    return res.status(403).json({ error: 'You do not have permission for this module.' });
  };
}

export function setSessionCookie(res, token) {
  res.cookie(config.sessionCookieName, token, {
    httpOnly: true,
    sameSite: config.cookieSameSite,
    secure: config.cookieSecure,
    maxAge: config.sessionTtlHours * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(config.sessionCookieName, {
    httpOnly: true,
    sameSite: config.cookieSameSite,
    secure: config.cookieSecure,
    path: '/',
  });
}
