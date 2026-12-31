import { z } from 'zod';
import { isValidLotName } from './lots.js';

export function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

const colorSchema = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Invalid hex color');

const safeUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === '' ||
      val.startsWith('/') ||
      val.startsWith('https://') ||
      val.startsWith('http://'),
    'URL must be relative or start with http:// or https://'
  );

export const eventSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: z.string().trim().max(100).optional(),
  category: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(2000),
  rules: z.array(z.string().trim().min(1).max(400)).default([]),
  topics: z.array(z.string().trim().min(1).max(300)).optional().default([]),
  participants: z.string().trim().min(1).max(120),
  duration: z.string().trim().min(1).max(80),
  timing: z.string().trim().min(1).max(120),
  venue: z.string().trim().min(1).max(120),
  registration_info: z.string().trim().max(255).optional().default(''),
  submission_deadline: z.string().trim().max(100).nullable().optional(),
  submission_email: z.string().trim().max(160).nullable().optional(),
  banner_url: safeUrlSchema.nullable().optional(),
  icon_key: z.string().trim().max(64).optional().default('cpu'),
  accent_color: colorSchema.optional().default('#00D9FF'),
  sort_order: z.number().int().min(0).max(9999).optional().default(0),
  is_published: z.boolean().optional().default(true),
});

export const scheduleSchema = z.object({
  title: z.string().trim().min(2).max(160),
  time_label: z.string().trim().min(2).max(100),
  venue: z.string().trim().min(1).max(120),
  session_type: z.enum(['ceremony', 'event', 'break']).default('event'),
  event_id: z.number().int().positive().nullable().optional(),
  sort_order: z.number().int().min(0).max(9999).optional().default(0),
});

export const reorderSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1),
});

const base64ImageSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === '' ||
      /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\r\n]+$/.test(val),
    'Must be a valid base64 image data URI'
  )
  .refine((val) => val.length <= 950_000, 'Image is too large after compression (max ~700 KB)');

export const scoreSheetSchema = z.object({
  submitter_name: z.string().trim().min(2, 'Submitter name is required').max(120),
  event_slug: z.string().trim().min(1).max(100).optional(),
  event_title: z.string().trim().min(1).max(160).optional(),
  file_name: z.string().trim().min(1).max(200),
  file_mime: z.string().trim().min(3).max(120),
  file_base64: z
    .string()
    .trim()
    .refine(
      (val) => /^data:[a-zA-Z0-9.+\-\/]+;base64,[A-Za-z0-9+/=\r\n]+$/.test(val),
      'Valid base64 file data URI is required'
    )
    .refine((val) => val.length <= 950_000, 'Score sheet file must be under ~700 KB after compression'),
  winner_first: z.string().trim().max(240).optional().default(''),
  winner_second: z.string().trim().max(240).optional().default(''),
  winner_third: z.string().trim().max(240).optional().default(''),
  notes: z.string().trim().max(800).optional().default(''),
});

export const prizeStatusSchema = z.object({
  prize_status: z.enum(['pending', 'distributed']),
  prize_note: z.string().trim().max(400).optional().default(''),
});

export const messageSchema = z.object({
  to_role: z.enum(['super_admin', 'prize_distributor', 'registration', 'all']),
  subject: z.string().trim().min(2).max(160),
  body: z.string().trim().min(2).max(1200),
  event_title: z.string().trim().max(160).optional().default(''),
  sender_name: z.string().trim().min(2).max(120),
});

export const participantEntrySchema = z.object({
  id: z.string().trim().min(1).max(60),
  name: z.string().trim().min(2, 'Participant name is required').max(120),
  class_name: z.string().trim().min(1, 'Class / Year is required').max(80),
  phone: z.string().trim().max(25).optional().default(''),
  food: z.enum(['veg', 'non_veg'], {
    errorMap: () => ({ message: 'Select Veg or Non-Veg for every participant' }),
  }),
});

export const eventTeamSchema = z.object({
  event_id: z.number().int().positive().optional(),
  event_title: z.string().trim().min(1).max(160),
  member_ids: z.array(z.string().trim().min(1).max(60)).min(1),
  members: z.array(
    z.object({
      id: z.string().trim().min(1).max(60),
      name: z.string().trim().min(1).max(120),
      class_name: z.string().trim().max(80).optional().default(''),
    })
  ),
});

export const registrationSubmissionSchema = z
  .object({
    college: z.string().trim().min(2, 'College name is required').max(200),
    department: z.string().trim().min(2, 'Department name is required').max(140),
    staff_attending: z.boolean({
      required_error: 'Please select Yes or No for staff accompanying',
    }),
    staff_name: z.string().trim().max(120).optional().default(''),
    staff_phone: z.string().trim().max(25).optional().default(''),
    staff_food: z.enum(['veg', 'non_veg', 'none']).optional(),
    email: z.string().trim().email('Valid email is required').max(160),
    participants: z
      .array(participantEntrySchema)
      .min(1, 'Add at least one participant')
      .max(19, 'Maximum 19 participants allowed per registration'),
    event_teams: z
      .array(eventTeamSchema)
      .min(1, 'Select at least one event and assign members')
      .max(12),
    lot_name: z
      .string()
      .trim()
      .min(1, 'Please select a Team Name')
      .refine((val) => isValidLotName(val), 'Please select a valid Team Name'),
    lot_session_id: z.string().trim().max(120).optional().default(''),
    transaction_id: z
      .string()
      .trim()
      .min(4, 'Transaction / UTR ID is required')
      .max(120),
    payment_proof_base64: base64ImageSchema.refine(
      (val) => val.length > 0,
      'Payment proof screenshot is required'
    ),
  })
  .superRefine((val, ctx) => {
    if (val.staff_attending) {
      if (!val.staff_name || val.staff_name.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Staff name is required when staff is accompanying',
          path: ['staff_name'],
        });
      }
      if (!/^[0-9+\-\s]{8,20}$/.test((val.staff_phone || '').trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Valid staff mobile number is required',
          path: ['staff_phone'],
        });
      }
      if (val.staff_food !== 'veg' && val.staff_food !== 'non_veg') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Please select Veg or Non-Veg for the accompanying staff',
          path: ['staff_food'],
        });
      }
    }
  });

export const registrationStatusSchema = z.object({
  status: z.enum(['pending', 'verified', 'rejected']),
  admin_note: z.string().trim().max(300).optional().default(''),
});

export const paymentQrUpdateSchema = z.object({
  paymentQrBase64: base64ImageSchema,
  upiId: z.string().trim().max(120).optional().default(''),
  paymentNote: z.string().trim().max(300).optional().default(''),
});

export const notificationEmailsUpdateSchema = z.object({
  notificationEmails: z
    .array(
      z
        .string()
        .trim()
        .max(160)
        .refine(
          (val) => val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
          'Please enter a valid email address'
        )
    )
    .max(3, 'You can add up to 3 notification email IDs'),
});

export const siteConfigSchema = z.object({
  brand: z.object({
    title: z.string().trim().min(1).max(80),
    tagline: z.string().trim().max(120).optional().default(''),
    college: z.string().trim().min(1).max(200),
    department: z.string().trim().min(1).max(200),
    eventType: z.string().trim().min(1).max(160),
    eventDateLabel: z.string().trim().min(1).max(80),
    introEnabled: z.boolean(),
    introSubtitle: z.string().trim().max(160),
    heroBadge: z.string().trim().max(120),
    heroDescription: z.string().trim().max(500),
    heroBannerUrl: safeUrlSchema.optional().default(''),
  }),
  about: z.object({
    heading: z.string().trim().min(1).max(80),
    statement: z.string().trim().min(5).max(800),
    secondaryText: z.string().trim().max(1000),
    bannerUrl: safeUrlSchema.optional().default(''),
    highlights: z.array(
      z.object({
        label: z.string().trim().min(1).max(60),
        value: z.string().trim().min(1).max(60),
      })
    ).max(6),
  }),
  countdown: z.object({
    targetIso: z.string().trim().min(10).max(64),
    endIso: z.string().trim().min(10).max(64),
    timezone: z.string().trim().min(2).max(64),
    label: z.string().trim().min(1).max(160),
    liveText: z.string().trim().min(1).max(80),
    completedText: z.string().trim().min(1).max(80),
  }),
  registration: z.object({
    fee: z.string().trim().min(1).max(40),
    feeNote: z.string().trim().max(240),
    includes: z.array(z.string().trim().min(1).max(80)).max(10),
    deadline: z.string().trim().min(1).max(80),
    registrationUrl: safeUrlSchema.optional().default('#register'),
    ctaLabel: z.string().trim().min(1).max(60),
    upiId: z.string().trim().max(120).optional().default(''),
    paymentNote: z.string().trim().max(300).optional().default(''),
    paymentQrBase64: base64ImageSchema.optional().default(''),
    notificationEmails: z.array(z.string().trim().max(160)).max(3).optional().default([]),
    instructions: z.array(z.string().trim().min(1).max(300)).max(12),
    generalInstructions: z.array(z.string().trim().min(1).max(300)).max(16),
  }),
  contact: z.object({
    email: z.string().trim().email().max(160),
    address: z.string().trim().max(300),
    coordinators: z.array(
      z.object({
        name: z.string().trim().min(1).max(100),
        phone: z.string().trim().min(5).max(30),
        role: z.string().trim().max(80).optional().default('Coordinator'),
      })
    ).max(8),
  }),
  theme: z.object({
    bgPrimary: colorSchema,
    bgSecondary: colorSchema,
    neonBlue: colorSchema,
    electricPink: colorSchema,
    purpleAccent: colorSchema,
    enableParticles: z.boolean(),
    enable3D: z.boolean(),
    backgroundStyle: z.enum(['grid-aurora', 'minimal', 'cyber-mesh']).default('grid-aurora'),
  }),
  footer: z.object({
    note: z.string().trim().max(240),
    copyright: z.string().trim().max(160),
  }),
});

export function serializeEvent(row) {
  if (!row) return null;
  let rules = [];
  let topics = [];
  try {
    rules = typeof row.rules_json === 'string' ? JSON.parse(row.rules_json) : row.rules_json || [];
  } catch {
    rules = [];
  }
  try {
    topics = typeof row.topics_json === 'string' ? JSON.parse(row.topics_json) : row.topics_json || [];
  } catch {
    topics = [];
  }
  return {
    id: Number(row.id),
    slug: row.slug,
    title: row.title,
    category: row.category,
    description: row.description,
    rules: Array.isArray(rules) ? rules : [],
    topics: Array.isArray(topics) ? topics : [],
    participants: row.participants,
    duration: row.duration,
    timing: row.timing,
    venue: row.venue,
    registration_info: row.registration_info || '',
    submission_deadline: row.submission_deadline || null,
    submission_email: row.submission_email || null,
    banner_url: row.banner_url || null,
    icon_key: row.icon_key || 'cpu',
    accent_color: row.accent_color || '#00D9FF',
    sort_order: Number(row.sort_order || 0),
    is_published: Boolean(row.is_published),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}
