import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { getRepo } from '../db/index.js';
import { extractToken, getActiveSession } from '../middleware/auth.js';
import { registrationSubmissionSchema } from '../utils/validators.js';
import { sendAdminRegistrationNotification } from '../utils/mailer.js';

import {
  getCachedEvents,
  getCachedSchedule,
  getCachedSite,
  setCachedSite,
} from '../utils/publicCache.js';

const router = Router();

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many registration submissions. Please wait a few minutes and try again.' },
});

// GET /api/public/site — returns published site config, published events, and schedule.
// Supports ?preview=draft only when caller has an active authenticated admin session.
router.get('/site', async (req, res, next) => {
  try {
    const repo = await getRepo();
    let isPreview = false;

    if (req.query.preview === 'draft') {
      const session = await getActiveSession(extractToken(req));
      if (session) isPreview = true;
    }

    if (!isPreview) {
      const cached = getCachedSite();
      if (cached) {
        res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
        return res.json(cached);
      }
    }

    const [settings, events, scheduleRows] = await Promise.all([
      repo.getSettings(),
      repo.listEvents({ onlyPublished: !isPreview }),
      repo.listSchedule({ withEventMeta: true }),
    ]);

    const rawSiteConfig = isPreview ? settings.draftConfig : settings.publishedConfig;
    const publicSiteConfig =
      !isPreview && rawSiteConfig?.registration
        ? {
            ...rawSiteConfig,
            registration: {
              ...rawSiteConfig.registration,
              notificationEmails: undefined,
            },
          }
        : rawSiteConfig;

    const payload = {
      isPreview,
      siteConfig: publicSiteConfig,
      events,
      schedule: scheduleRows.map((row) => ({
        id: Number(row.id),
        title: row.title,
        time_label: row.time_label,
        venue: row.venue,
        session_type: row.session_type,
        event_id: row.event_id ? Number(row.event_id) : null,
        event_slug:
          row.event_slug && (isPreview || row.event_published)
            ? row.event_slug
            : null,
        sort_order: Number(row.sort_order || 0),
      })),
      meta: {
        publishedAt: settings.publishedAt,
        updatedAt: settings.updatedAt,
      },
    };

    if (!isPreview) {
      setCachedSite(payload);
      res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    }

    res.json(payload);
  } catch (err) {
    next(err);
  }
});

router.get('/events', async (_req, res, next) => {
  try {
    const cached = getCachedEvents();
    if (cached) return res.json(cached);
    const repo = await getRepo();
    const events = await repo.listEvents({ onlyPublished: true });
    res.json({ events });
  } catch (err) {
    next(err);
  }
});

router.get('/schedule', async (_req, res, next) => {
  try {
    const cached = getCachedSchedule();
    if (cached) return res.json(cached);
    const repo = await getRepo();
    const schedule = await repo.listSchedule();
    res.json({ schedule });
  } catch (err) {
    next(err);
  }
});

// GET /api/public/lots — returns available and temporarily held lots (submitted lots are hidden)
router.get('/lots', async (req, res, next) => {
  try {
    const sessionId = String(req.query.session_id || '').trim();
    const repo = await getRepo();
    const lots = await repo.getLotStatuses(sessionId);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ lots });
  } catch (err) {
    next(err);
  }
});

// POST /api/public/lots/hold — atomically hold a lot name for the current user session
router.post('/lots/hold', async (req, res, next) => {
  try {
    const lotName = String(req.body?.lot_name || '').trim();
    const sessionId = String(req.body?.session_id || '').trim();
    const repo = await getRepo();
    const lots = await repo.holdLot(lotName, sessionId);
    res.json({ ok: true, lots });
  } catch (err) {
    if (err?.status === 400 || err?.status === 409) {
      return res.status(err.status).json({ error: err.message });
    }
    next(err);
  }
});

// POST /api/public/lots/release — release a temporary lot hold owned by the current session
router.post('/lots/release', async (req, res, next) => {
  try {
    const lotName = String(req.body?.lot_name || '').trim();
    const sessionId = String(req.body?.session_id || '').trim();
    const repo = await getRepo();
    await repo.releaseLot(sessionId, lotName);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/public/register — 5-step registration with clash matrix, exact team size check
// (all events except Talent Spot Light / As You Like It), lot name selection, staff toggle, max 16 participants,
// max 2 events per participant, server-side fee calculation, and base64 payment screenshot storage.
router.post('/register', registerLimiter, async (req, res, next) => {
  try {
    const parsed = registrationSubmissionSchema.safeParse(req.body);
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      const firstIssue = parsed.error.issues[0]?.message;
      const firstErr =
        firstIssue ||
        Object.values(flat.fieldErrors).flat()[0] ||
        'Please complete all required fields correctly.';
      return res.status(400).json({ error: firstErr, details: flat.fieldErrors });
    }

    const data = parsed.data;

    // Server-side event timing clash enforcement matching the official matrix
    // Parallel morning (10:45 AM – 12:30 PM): Mystery Awaits, Word Rush, Idea Ignite, E-Sports, Eco Face
    // Eco Face (11:00 AM – 12:30 PM) also overlaps Promptopia (12:00 PM – 1:00 PM).
    // Fantasy Story (Online) & Talent Spot Light (2:00–4:00 PM) do not clash with any event.
    const parallelMorning = new Set([
      'mystery awaits',
      'word rush',
      'idea ignite',
      'e-sports',
      'esports',
      'eco face',
    ]);
    const assignedEventsByMember = new Map();
    for (const team of data.event_teams) {
      const key = String(team.event_title || '').trim().toLowerCase();
      for (const m of team.members) {
        const prevList = assignedEventsByMember.get(m.id) || [];
        for (const prev of prevList) {
          const prevKey = prev.toLowerCase();
          if (prevKey === key) continue;
          const morningClash = parallelMorning.has(prevKey) && parallelMorning.has(key);
          const ecoPromptClash =
            (prevKey === 'eco face' && key === 'promptopia') ||
            (prevKey === 'promptopia' && key === 'eco face');
          if (morningClash || ecoPromptClash) {
            return res.status(400).json({
              error: `Timing clash: ${m.name} cannot be assigned to both ${prev} and ${team.event_title}.`,
            });
          }
        }
        prevList.push(team.event_title);
        assignedEventsByMember.set(m.id, prevList);
      }
    }

    // Server-side maximum 2 events per participant enforcement
    const eventCountByMember = new Map();
    for (const team of data.event_teams) {
      const evTitle = String(team.event_title || '').trim();
      for (const m of team.members) {
        const list = eventCountByMember.get(m.id) || [];
        if (!list.includes(evTitle)) list.push(evTitle);
        if (list.length > 2) {
          return res.status(400).json({
            error: `Limit exceeded: ${m.name} can participate in a maximum of 2 events only (${list.join(', ')}).`,
          });
        }
        eventCountByMember.set(m.id, list);
      }
    }

    const repo = await getRepo();

    // Server-side exact team size enforcement (all events EXCEPT Talent Spot Light / As You Like It)
    const allEvents = await repo.listEvents();
    const evByTitle = new Map(
      allEvents.map((e) => [String(e.title || '').trim().toLowerCase(), e])
    );
    for (const team of data.event_teams) {
      const ev = evByTitle.get(String(team.event_title || '').trim().toLowerCase());
      if (!ev) continue;
      const tLower = String(ev.title || '').toLowerCase();
      const cLower = String(ev.category || '').toLowerCase();
      const isFlexible =
        tLower.includes('talent spot light') || cLower.includes('as you like it');
      const m = String(ev.participants || '').match(/\d+/);
      const requiredCount = m ? Number(m[0]) : 0;
      if (!isFlexible && requiredCount > 0 && team.members.length !== requiredCount) {
        return res.status(400).json({
          error: `"${ev.title}" requires exactly ${requiredCount} participant${requiredCount > 1 ? 's' : ''} (got ${team.members.length}).`,
        });
      }
    }

    const settings = await repo.getSettings();

    // Authoritative fee & food calculation
    const feeStr = String(settings.publishedConfig?.registration?.fee || '₹250');
    const numericFeeMatch = feeStr.replace(/,/g, '').match(/\d+/);
    const feePerParticipant = numericFeeMatch ? Number(numericFeeMatch[0]) : 250;

    const totalParticipants = data.participants.length;
    const totalAmount = totalParticipants * feePerParticipant;

    const staffAttending = Boolean(data.staff_attending);
    const effectiveStaffFood = staffAttending ? data.staff_food : 'none';
    const studentVeg = data.participants.filter((p) => p.food === 'veg').length;
    const studentNonVeg = data.participants.filter((p) => p.food === 'non_veg').length;
    const staffVeg = effectiveStaffFood === 'veg' ? 1 : 0;
    const staffNonVeg = effectiveStaffFood === 'non_veg' ? 1 : 0;

    const foodSummary = {
      student_veg: studentVeg,
      student_non_veg: studentNonVeg,
      staff_food: effectiveStaffFood,
      total_veg: studentVeg + staffVeg,
      total_non_veg: studentNonVeg + staffNonVeg,
    };

    const eventsSelected = data.event_teams.map((t) => t.event_title);
    const teamMembersSummary = data.event_teams
      .map(
        (t) =>
          `${t.event_title}: ${t.members.map((m) => `${m.name}${m.class_name ? ` (${m.class_name})` : ''}`).join(', ')}`
      )
      .join(' | ');

    const registration = await repo.createRegistration({
      full_name: staffAttending ? data.staff_name : data.participants[0]?.name || data.college,
      college: data.college,
      department: data.department,
      year_of_study: staffAttending
        ? `${totalParticipants} Student${totalParticipants === 1 ? '' : 's'} + Staff`
        : `${totalParticipants} Student${totalParticipants === 1 ? '' : 's'} (No Staff)`,
      email: data.email,
      phone: staffAttending ? data.staff_phone : data.participants[0]?.phone || '',
      staff_attending: staffAttending,
      staff_name: staffAttending ? data.staff_name : '',
      staff_phone: staffAttending ? data.staff_phone : '',
      staff_food: effectiveStaffFood,
      participants: data.participants,
      event_teams: data.event_teams,
      events_selected: eventsSelected,
      team_members: teamMembersSummary,
      food_summary: foodSummary,
      total_participants: totalParticipants,
      fee_per_participant: feePerParticipant,
      total_amount: totalAmount,
      amount_label: `₹${totalAmount}`,
      transaction_id: data.transaction_id,
      payment_proof_base64: data.payment_proof_base64,
      lot_name: data.lot_name,
      lot_session_id: data.lot_session_id,
    });

    // Automatically notify configured admin email IDs (never fail registration if SMTP fails)
    try {
      await sendAdminRegistrationNotification({
        registration,
        siteConfig: settings.publishedConfig,
      });
    } catch (mailErr) {
      console.error(
        `[Mailer] Failed to send admin notification for ${registration.pass_code}:`,
        mailErr?.message || mailErr
      );
    }

    res.status(201).json({
      ok: true,
      registration: {
        id: registration.id,
        pass_code: registration.pass_code,
        lot_name: registration.lot_name || registration.pass_code,
        college: registration.college,
        department: registration.department,
        staff_attending: registration.staff_attending,
        staff_name: registration.staff_name,
        staff_phone: registration.staff_phone,
        total_participants: registration.total_participants,
        fee_per_participant: registration.fee_per_participant,
        total_amount: registration.total_amount,
        amount_label: registration.amount_label,
        food_summary: registration.food_summary,
        events_selected: registration.events_selected,
        event_teams: registration.event_teams,
        transaction_id: registration.transaction_id,
        status: registration.status,
        created_at: registration.created_at,
      },
    });
  } catch (err) {
    if (err?.status === 400 || err?.status === 409) {
      return res.status(err.status).json({ error: err.message });
    }
    next(err);
  }
});

export default router;
