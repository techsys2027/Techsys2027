import { Router } from 'express';
import { getRepo } from '../db/index.js';
import { requireAdmin, requireRole } from '../middleware/auth.js';
import {
  eventSchema,
  messageSchema,
  prizeStatusSchema,
  scoreSheetSchema,
} from '../utils/validators.js';

import { invalidatePublicCache } from '../utils/publicCache.js';

const router = Router();
router.use(requireAdmin);
router.use((req, res, next) => {
  if (req.method === 'PUT' && req.path === '/my-event') {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 400) {
        invalidatePublicCache();
      }
    });
  }
  next();
});

// ── EVENT COORDINATOR: View own assigned event + live registered teams ──
router.get('/my-event', requireRole('event_coordinator'), async (req, res, next) => {
  try {
    const repo = await getRepo();
    const slug = req.admin.assignedEventSlug;
    if (!slug) {
      return res.status(400).json({ error: 'No event assigned to this account.' });
    }
    const event = await repo.findEventBySlug(slug);
    if (!event) {
      return res.status(404).json({ error: 'Assigned event not found.' });
    }

    const allRegistrations = await repo.listRegistrations();
    const targetLower = event.title.trim().toLowerCase();

    // Extract only teams registered for this coordinator's event
    const teams = [];
    for (const r of allRegistrations) {
      if (Array.isArray(r.event_teams) && r.event_teams.length > 0) {
        const matched = r.event_teams.find(
          (t) => String(t.event_title || '').trim().toLowerCase() === targetLower
        );
        if (matched) {
          teams.push({
            registration_id: r.id,
            pass_code: r.pass_code,
            college: r.college,
            department: r.department,
            staff_name: r.staff_name || '',
            staff_phone: r.staff_phone || '',
            status: r.status,
            members: matched.members || [],
            submitted_at: r.created_at,
          });
        }
      } else if (
        Array.isArray(r.events_selected) &&
        r.events_selected.some((ev) => String(ev).trim().toLowerCase() === targetLower)
      ) {
        teams.push({
          registration_id: r.id,
          pass_code: r.pass_code,
          college: r.college,
          department: r.department,
          staff_name: r.staff_name || '',
          staff_phone: r.staff_phone || '',
          status: r.status,
          members: [{ id: 'legacy', name: r.full_name, class_name: r.year_of_study }],
          submitted_at: r.created_at,
        });
      }
    }

    res.json({ event, teams });
  } catch (err) {
    next(err);
  }
});

// ── EVENT COORDINATOR: Full control to update their own assigned event ──
router.put('/my-event', requireRole('event_coordinator'), async (req, res, next) => {
  try {
    const slug = req.admin.assignedEventSlug;
    if (!slug) {
      return res.status(400).json({ error: 'No event assigned to this account.' });
    }
    const repo = await getRepo();
    const existing = await repo.findEventBySlug(slug);
    if (!existing) {
      return res.status(404).json({ error: 'Assigned event not found.' });
    }
    const parsed = eventSchema.safeParse({ ...existing, ...req.body, slug: existing.slug });
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      });
    }
    const updated = await repo.updateEvent(existing.id, {
      ...parsed.data,
      slug: existing.slug,
      sort_order: existing.sort_order,
    });
    res.json({ event: updated });
  } catch (err) {
    next(err);
  }
});

// ── SCORE SHEETS (base64 stored in Firestore; auto-notifies Admin + Prize Distributor!) ──
router.get(
  '/score-sheets',
  requireRole('event_coordinator', 'prize_distributor', 'registration'),
  async (req, res, next) => {
    try {
      const repo = await getRepo();
      const eventSlug =
        req.admin.role === 'event_coordinator' ? req.admin.assignedEventSlug : null;
      const sheets = await repo.listScoreSheets({ eventSlug });
      res.json({ scoreSheets: sheets });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/score-sheets',
  requireRole('event_coordinator'),
  async (req, res, next) => {
    try {
      const parsed = scoreSheetSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid score sheet payload',
        });
      }
      const repo = await getRepo();
      let eventSlug = req.admin.assignedEventSlug;
      let eventTitle = parsed.data.event_title || '';

      if (req.admin.role === 'super_admin' && parsed.data.event_slug) {
        eventSlug = parsed.data.event_slug;
      }
      if (eventSlug) {
        const ev = await repo.findEventBySlug(eventSlug);
        if (ev) eventTitle = ev.title;
      }
      if (!eventSlug || !eventTitle) {
        return res.status(400).json({ error: 'Valid event is required.' });
      }

      const sheet = await repo.createScoreSheet({
        event_slug: eventSlug,
        event_title: eventTitle,
        submitter_name: parsed.data.submitter_name,
        submitted_by_username: req.admin.username,
        file_name: parsed.data.file_name,
        file_mime: parsed.data.file_mime,
        file_base64: parsed.data.file_base64,
        winner_first: parsed.data.winner_first,
        winner_second: parsed.data.winner_second,
        winner_third: parsed.data.winner_third,
        notes: parsed.data.notes,
      });

      // Automatically notify BOTH Super Admin AND Prize Distributor!
      const winnerSummary = [
        parsed.data.winner_first ? `1st: ${parsed.data.winner_first}` : '',
        parsed.data.winner_second ? `2nd: ${parsed.data.winner_second}` : '',
        parsed.data.winner_third ? `3rd: ${parsed.data.winner_third}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      await repo.createMessage({
        to_roles: ['super_admin', 'prize_distributor'],
        from_username: req.admin.username,
        sender_name: parsed.data.submitter_name,
        sender_role: req.admin.role,
        event_title: eventTitle,
        score_sheet_id: sheet.id,
        subject: `Score Sheet Submitted — ${eventTitle}`,
        body:
          `Submitted by ${parsed.data.submitter_name} (${parsed.data.file_name}).` +
          (winnerSummary ? ` Winners: ${winnerSummary}.` : '') +
          (parsed.data.notes ? ` Note: ${parsed.data.notes}` : ''),
      });

      res.status(201).json({ scoreSheet: sheet });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/score-sheets/:id/prize-status',
  requireRole('prize_distributor'),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const parsed = prizeStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid prize status payload' });
      }
      const repo = await getRepo();
      const updated = await repo.updateScoreSheetPrizeStatus(id, parsed.data);
      if (!updated) {
        return res.status(404).json({ error: 'Score sheet not found' });
      }

      if (parsed.data.prize_status === 'distributed') {
        await repo.createMessage({
          to_roles: ['super_admin', 'prize_distributor'],
          from_username: req.admin.username,
          sender_name: req.admin.displayName || 'Prize Distributor',
          sender_role: req.admin.role,
          event_title: updated.event_title,
          score_sheet_id: updated.id,
          subject: `Prizes Distributed — ${updated.event_title}`,
          body:
            parsed.data.prize_note ||
            `Prizes have been marked as distributed for ${updated.event_title}.`,
        });
      }

      res.json({ scoreSheet: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/score-sheets/:id',
  requireRole('event_coordinator', 'prize_distributor'),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const repo = await getRepo();
      const list = await repo.listScoreSheets();
      const target = list.find((s) => s.id === id);
      if (!target) {
        return res.status(404).json({ error: 'Score sheet not found' });
      }
      if (
        req.admin.role === 'event_coordinator' &&
        target.event_slug !== req.admin.assignedEventSlug
      ) {
        return res.status(403).json({ error: 'Cannot delete another event score sheet.' });
      }
      await repo.deleteScoreSheet(id);
      res.json({ ok: true, id });
    } catch (err) {
      next(err);
    }
  }
);

// ── ROLE MESSAGES / NOTIFICATIONS INBOX ──
router.get('/messages', async (req, res, next) => {
  try {
    const repo = await getRepo();
    const messages = await repo.listMessagesForRole(req.admin.role, req.admin.username);
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

router.post('/messages', async (req, res, next) => {
  try {
    const parsed = messageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid message payload',
      });
    }
    const repo = await getRepo();
    const msg = await repo.createMessage({
      to_roles:
        parsed.data.to_role === 'all'
          ? ['all']
          : [parsed.data.to_role, 'super_admin'],
      from_username: req.admin.username,
      sender_name: parsed.data.sender_name,
      sender_role: req.admin.role,
      event_title: parsed.data.event_title,
      subject: parsed.data.subject,
      body: parsed.data.body,
    });
    res.status(201).json({ message: msg });
  } catch (err) {
    next(err);
  }
});

router.patch('/messages/:id/read', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const repo = await getRepo();
    await repo.markMessageRead(id, req.admin.username);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ── SUPER ADMIN: List all role accounts ──
router.get('/users', requireRole('super_admin'), async (_req, res, next) => {
  try {
    const repo = await getRepo();
    res.json({ users: await repo.listUsers() });
  } catch (err) {
    next(err);
  }
});

export default router;
