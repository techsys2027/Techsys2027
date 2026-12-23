import { Router } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { getRepo } from '../db/index.js';
import { requireAdmin, requireRole } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import {
  eventSchema,
  notificationEmailsUpdateSchema,
  paymentQrUpdateSchema,
  registrationStatusSchema,
  reorderSchema,
  scheduleSchema,
  siteConfigSchema,
  slugify,
} from '../utils/validators.js';
import { sendRegistrationStatusEmail } from '../utils/mailer.js';
import { invalidatePublicCache } from '../utils/publicCache.js';

const router = Router();
router.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 400) {
        invalidatePublicCache();
      }
    });
  }
  next();
});
router.use(requireAdmin);

// Protect CMS routes strictly for super_admin, while letting registration desk access
// /registrations* and /payment-qr (and /settings read for QR preview).
router.use((req, res, next) => {
  if (req.admin.role === 'super_admin') return next();
  const p = req.path;
  if (
    req.admin.role === 'registration' &&
    (p.startsWith('/registrations') ||
      p === '/payment-qr' ||
      p === '/notification-emails' ||
      (p === '/settings' && req.method === 'GET'))
  ) {
    return next();
  }
  return res.status(403).json({ error: 'Restricted to Super Admin.' });
});

// ── OVERVIEW ──
router.get('/overview', async (_req, res, next) => {
  try {
    const repo = await getRepo();
    const [events, schedule, media, revisions, settings, registrations] = await Promise.all([
      repo.listEvents(),
      repo.listSchedule(),
      repo.listMedia(),
      repo.listRevisions(30),
      repo.getSettings(),
      repo.listRegistrations(),
    ]);

    const publishedEvents = events.filter((e) => e.is_published).length;
    const pendingRegistrations = registrations.filter((r) => r.status === 'pending').length;
    const verifiedRegistrations = registrations.filter((r) => r.status === 'verified').length;

    res.json({
      stats: {
        totalEvents: events.length,
        publishedEvents,
        draftEvents: events.length - publishedEvents,
        scheduleSessions: schedule.length,
        mediaAssets: media.length,
        revisions: revisions.length,
        totalRegistrations: registrations.length,
        pendingRegistrations,
        verifiedRegistrations,
      },
      contentStatus: {
        hasUnpublishedChanges: settings.hasUnpublishedChanges,
        publishedAt: settings.publishedAt,
        updatedAt: settings.updatedAt,
        targetIso: settings.publishedConfig?.countdown?.targetIso,
        endIso: settings.publishedConfig?.countdown?.endIso,
      },
      recentRevisions: revisions.slice(0, 5),
      schedulePreview: schedule.slice(0, 6),
    });
  } catch (err) {
    next(err);
  }
});

// ── EVENTS CRUD ──
router.get('/events', async (_req, res, next) => {
  try {
    const repo = await getRepo();
    res.json({ events: await repo.listEvents() });
  } catch (err) {
    next(err);
  }
});

router.post('/events', async (req, res, next) => {
  try {
    const parsed = eventSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      });
    }
    const data = parsed.data;
    const repo = await getRepo();

    const baseSlug = slugify(data.slug || data.title) || `event-${Date.now()}`;
    let finalSlug = baseSlug;
    let suffix = 1;
    while (await repo.findEventBySlug(finalSlug)) {
      finalSlug = `${baseSlug}-${suffix++}`;
    }

    const event = await repo.createEvent({ ...data, slug: finalSlug });
    res.status(201).json({ event });
  } catch (err) {
    next(err);
  }
});

router.put('/events/reorder', async (req, res, next) => {
  try {
    const parsed = reorderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid reorder payload' });
    }
    const repo = await getRepo();
    res.json({ events: await repo.reorderEvents(parsed.data.ids) });
  } catch (err) {
    next(err);
  }
});

router.put('/events/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid event ID' });
    }
    const parsed = eventSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      });
    }
    const repo = await getRepo();
    const existing = await repo.findEventById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const data = parsed.data;
    const requestedSlug = slugify(data.slug || existing.slug || data.title);
    let finalSlug = existing.slug;
    if (requestedSlug && requestedSlug !== existing.slug) {
      const collision = await repo.findEventBySlug(requestedSlug);
      if (!collision || collision.id === id) finalSlug = requestedSlug;
    }

    const event = await repo.updateEvent(id, { ...data, slug: finalSlug });
    res.json({ event });
  } catch (err) {
    next(err);
  }
});

router.patch('/events/:id/publish', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const repo = await getRepo();
    const explicit =
      typeof req.body?.is_published === 'boolean' ? req.body.is_published : undefined;
    const event = await repo.toggleEventPublish(id, explicit);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json({ event });
  } catch (err) {
    next(err);
  }
});

router.delete('/events/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const repo = await getRepo();
    const ok = await repo.deleteEvent(id);
    if (!ok) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json({ ok: true, id });
  } catch (err) {
    next(err);
  }
});

// ── SCHEDULE CRUD ──
router.get('/schedule', async (_req, res, next) => {
  try {
    const repo = await getRepo();
    res.json({ schedule: await repo.listSchedule() });
  } catch (err) {
    next(err);
  }
});

router.post('/schedule', async (req, res, next) => {
  try {
    const parsed = scheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      });
    }
    const repo = await getRepo();
    const item = await repo.createScheduleItem(parsed.data);
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

router.put('/schedule/reorder', async (req, res, next) => {
  try {
    const parsed = reorderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid reorder payload' });
    }
    const repo = await getRepo();
    res.json({ schedule: await repo.reorderSchedule(parsed.data.ids) });
  } catch (err) {
    next(err);
  }
});

router.put('/schedule/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = scheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      });
    }
    const repo = await getRepo();
    const item = await repo.updateScheduleItem(id, parsed.data);
    if (!item) {
      return res.status(404).json({ error: 'Schedule item not found' });
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

router.delete('/schedule/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const repo = await getRepo();
    const ok = await repo.deleteScheduleItem(id);
    if (!ok) {
      return res.status(404).json({ error: 'Schedule item not found' });
    }
    res.json({ ok: true, id });
  } catch (err) {
    next(err);
  }
});

// ── SITE SETTINGS (DRAFT / PUBLISH / REVISIONS / RESTORE) ──
router.get('/settings', async (_req, res, next) => {
  try {
    const repo = await getRepo();
    res.json(await repo.getSettings());
  } catch (err) {
    next(err);
  }
});

router.put('/settings/draft', async (req, res, next) => {
  try {
    const parsed = siteConfigSchema.safeParse(req.body?.config);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten(),
      });
    }
    const repo = await getRepo();
    const result = await repo.saveDraft(parsed.data);
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.post('/settings/publish', async (req, res, next) => {
  try {
    let configObj;
    if (req.body?.config) {
      const parsed = siteConfigSchema.safeParse(req.body.config);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Validation failed',
          details: parsed.error.flatten(),
        });
      }
      configObj = parsed.data;
    }
    const summary = String(req.body?.summary || 'Published site update').slice(0, 250);
    const repo = await getRepo();
    const result = await repo.publishConfig({
      configObj,
      summary,
      createdBy: req.admin.username,
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.post('/settings/discard-draft', async (_req, res, next) => {
  try {
    const repo = await getRepo();
    res.json({ ok: true, ...(await repo.discardDraft()) });
  } catch (err) {
    next(err);
  }
});

router.get('/revisions', async (_req, res, next) => {
  try {
    const repo = await getRepo();
    res.json({ revisions: await repo.listRevisions(30) });
  } catch (err) {
    next(err);
  }
});

router.post('/revisions/:id/restore', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const repo = await getRepo();
    const result = await repo.restoreRevision(id, req.admin.username);
    if (!result) {
      return res.status(404).json({ error: 'Revision not found' });
    }
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

// ── MEDIA ASSETS ──
router.get('/media', async (_req, res, next) => {
  try {
    const repo = await getRepo();
    res.json({ media: await repo.listMedia() });
  } catch (err) {
    next(err);
  }
});

router.post('/media/upload', uploadImage.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Image file is required' });
    }
    const repo = await getRepo();
    const label = String(req.body?.label || req.file.originalname || '').slice(0, 150);
    const asset = await repo.createMediaAsset({
      filename: req.file.filename,
      original_name: req.file.originalname,
      url: `/uploads/${req.file.filename}`,
      mime_type: req.file.mimetype,
      size_bytes: req.file.size,
      label,
    });
    res.status(201).json({ asset });
  } catch (err) {
    next(err);
  }
});

router.delete('/media/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const repo = await getRepo();
    const asset = await repo.deleteMediaAsset(id);
    if (!asset) {
      return res.status(404).json({ error: 'Media asset not found' });
    }
    const filePath = path.join(config.uploadsDir, path.basename(asset.filename));
    await fs.unlink(filePath).catch(() => {});
    res.json({ ok: true, id });
  } catch (err) {
    next(err);
  }
});

// ── REGISTRATIONS & PAYMENT QR MANAGER ──
router.get('/registrations', async (_req, res, next) => {
  try {
    const repo = await getRepo();
    const registrations = await repo.listRegistrations();
    res.json({ registrations });
  } catch (err) {
    next(err);
  }
});

router.patch('/registrations/:id/status', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = registrationStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid status payload' });
    }
    const repo = await getRepo();
    const updated = await repo.updateRegistrationStatus(id, parsed.data);
    if (!updated) {
      return res.status(404).json({ error: 'Registration not found' });
    }

    let emailResult = null;
    if (parsed.data.status === 'verified' || parsed.data.status === 'rejected') {
      try {
        const settings = await repo.getSettings();
        emailResult = await sendRegistrationStatusEmail({
          registration: updated,
          siteConfig: settings.publishedConfig,
          status: parsed.data.status,
          adminNote: parsed.data.admin_note || '',
        });
      } catch (mailErr) {
        const detail = String(mailErr?.code || mailErr?.message || 'unknown error').slice(0, 140);
        console.error(
          `[Mailer] Failed to send ${parsed.data.status} email for ${updated.pass_code}:`,
          detail
        );
        emailResult = { sent: false, reason: 'smtp_error', error: detail };
      }
    }

    res.json({ registration: updated, emailResult });
  } catch (err) {
    next(err);
  }
});

router.delete('/registrations/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const repo = await getRepo();
    const ok = await repo.deleteRegistration(id);
    if (!ok) {
      return res.status(404).json({ error: 'Registration not found' });
    }
    res.json({ ok: true, id });
  } catch (err) {
    next(err);
  }
});

router.put('/payment-qr', async (req, res, next) => {
  try {
    const parsed = paymentQrUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid QR payload',
      });
    }
    const repo = await getRepo();
    const current = await repo.getSettings();
    const base = current.publishedConfig;
    const nextConfig = {
      ...base,
      registration: {
        ...base.registration,
        paymentQrBase64: parsed.data.paymentQrBase64,
        upiId: parsed.data.upiId,
        paymentNote:
          parsed.data.paymentNote ||
          base.registration.paymentNote ||
          'Scan the QR code to pay and upload your payment screenshot.',
      },
    };
    const result = await repo.publishConfig({
      configObj: nextConfig,
      summary: parsed.data.paymentQrBase64
        ? 'Updated payment QR scanner'
        : 'Cleared payment QR scanner',
      createdBy: req.admin.username,
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.put('/notification-emails', async (req, res, next) => {
  try {
    const parsed = notificationEmailsUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid notification email list',
      });
    }

    const cleaned = [];
    const seen = new Set();
    for (const raw of parsed.data.notificationEmails) {
      const email = raw.trim();
      if (!email) continue;
      const key = email.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      cleaned.push(email);
    }

    const repo = await getRepo();
    const current = await repo.getSettings();
    const base = current.publishedConfig;
    const nextConfig = {
      ...base,
      registration: {
        ...base.registration,
        notificationEmails: cleaned,
      },
    };
    const result = await repo.publishConfig({
      configObj: nextConfig,
      summary: 'Updated notification email IDs',
      createdBy: req.admin.username,
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

export default router;
