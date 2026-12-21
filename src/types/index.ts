export interface Coordinator {
  name: string;
  phone: string;
  role?: string;
}

export interface Highlight {
  label: string;
  value: string;
}

export interface SiteConfig {
  brand: {
    title: string;
    tagline: string;
    college: string;
    department: string;
    eventType: string;
    eventDateLabel: string;
    introEnabled: boolean;
    introSubtitle: string;
    heroBadge: string;
    heroDescription: string;
    heroBannerUrl?: string;
  };
  about: {
    heading: string;
    statement: string;
    secondaryText: string;
    bannerUrl?: string;
    highlights: Highlight[];
  };
  countdown: {
    targetIso: string;
    endIso: string;
    timezone: string;
    label: string;
    liveText: string;
    completedText: string;
  };
  registration: {
    fee: string;
    feeNote: string;
    includes: string[];
    deadline: string;
    registrationUrl: string;
    ctaLabel: string;
    upiId?: string;
    paymentNote?: string;
    paymentQrBase64?: string;
    notificationEmails?: string[];
    instructions: string[];
    generalInstructions: string[];
  };
  contact: {
    email: string;
    address: string;
    coordinators: Coordinator[];
  };
  theme: {
    bgPrimary: string;
    bgSecondary: string;
    neonBlue: string;
    electricPink: string;
    purpleAccent: string;
    enableParticles: boolean;
    enable3D: boolean;
    backgroundStyle: 'grid-aurora' | 'minimal' | 'cyber-mesh';
  };
  footer: {
    note: string;
    copyright: string;
  };
}

export interface EventItem {
  id: number;
  slug: string;
  title: string;
  category: string;
  description: string;
  rules: string[];
  topics: string[];
  participants: string;
  duration: string;
  timing: string;
  venue: string;
  registration_info: string;
  submission_deadline: string | null;
  submission_email: string | null;
  banner_url: string | null;
  icon_key: string;
  accent_color: string;
  sort_order: number;
  is_published: boolean;
  created_at?: string;
  updated_at?: string;
}

export type SessionType = 'ceremony' | 'event' | 'break';

export interface ScheduleItem {
  id: number;
  title: string;
  time_label: string;
  venue: string;
  session_type: SessionType;
  event_id: number | null;
  event_slug?: string | null;
  sort_order: number;
}

export interface PublicSiteResponse {
  isPreview: boolean;
  siteConfig: SiteConfig;
  events: EventItem[];
  schedule: ScheduleItem[];
  meta: {
    publishedAt: string | null;
    updatedAt: string | null;
  };
}

export type UserRole =
  | 'super_admin'
  | 'event_coordinator'
  | 'registration'
  | 'prize_distributor';

export interface AdminUser {
  id: number;
  username: string;
  displayName: string;
  role: UserRole;
  assignedEventSlug?: string | null;
}

export interface ScoreSheetItem {
  id: number;
  event_slug: string;
  event_title: string;
  submitter_name: string;
  submitted_by_username: string;
  file_name: string;
  file_mime: string;
  file_base64: string;
  winner_first: string;
  winner_second: string;
  winner_third: string;
  notes: string;
  prize_status: 'pending' | 'distributed';
  prize_note: string;
  created_at: string;
  updated_at?: string;
}

export interface PortalMessage {
  id: number;
  to_roles: string[];
  from_username: string;
  sender_name: string;
  sender_role: string;
  event_title: string;
  score_sheet_id?: number | null;
  subject: string;
  body: string;
  is_read?: boolean;
  created_at: string;
}

export interface EventTeamRegistration {
  registration_id: number;
  pass_code: string;
  college: string;
  department: string;
  staff_name: string;
  staff_phone: string;
  status: RegistrationStatus;
  members: Array<{ id: string; name: string; class_name?: string }>;
  submitted_at: string;
}

export interface MediaAsset {
  id: number;
  filename: string;
  original_name: string;
  url: string;
  mime_type: string;
  size_bytes: number;
  label: string;
  created_at: string;
}

export interface RevisionItem {
  id: number;
  summary: string;
  created_by: string;
  created_at: string;
}

export type RegistrationStatus = 'pending' | 'verified' | 'rejected';
export type FoodChoice = 'veg' | 'non_veg' | '';
export type StaffFoodChoice = 'veg' | 'non_veg' | 'none' | '';

export interface ParticipantEntry {
  id: string;
  name: string;
  class_name: string;
  phone?: string;
  food: FoodChoice;
}

export interface EventTeamEntry {
  event_id?: number;
  event_title: string;
  member_ids: string[];
  members: Array<{
    id: string;
    name: string;
    class_name?: string;
  }>;
}

export interface FoodSummary {
  student_veg: number;
  student_non_veg: number;
  staff_food: StaffFoodChoice;
  total_veg: number;
  total_non_veg: number;
}

export interface RegistrationItem {
  id: number;
  pass_code: string;
  full_name: string;
  college: string;
  department: string;
  year_of_study: string;
  email: string;
  phone: string;
  staff_attending?: boolean;
  staff_name?: string;
  staff_phone?: string;
  staff_food?: StaffFoodChoice;
  participants?: ParticipantEntry[];
  event_teams?: EventTeamEntry[];
  events_selected: string[];
  team_members: string;
  food_summary?: FoodSummary | null;
  total_participants?: number;
  fee_per_participant?: number;
  total_amount?: number;
  transaction_id: string;
  payment_proof_base64: string;
  amount_label: string;
  status: RegistrationStatus;
  admin_note: string;
  created_at: string;
  updated_at?: string;
}

export interface AdminOverview {
  stats: {
    totalEvents: number;
    publishedEvents: number;
    draftEvents: number;
    scheduleSessions: number;
    mediaAssets: number;
    revisions: number;
    totalRegistrations?: number;
    pendingRegistrations?: number;
    verifiedRegistrations?: number;
  };
  contentStatus: {
    hasUnpublishedChanges: boolean;
    publishedAt: string | null;
    updatedAt: string | null;
    targetIso?: string;
    endIso?: string;
  };
  recentRevisions: RevisionItem[];
  schedulePreview: ScheduleItem[];
}
