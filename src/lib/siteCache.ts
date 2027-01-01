import type { PublicSiteResponse } from '../types';

const CACHE_KEY = 'techsys27_site_cache_v1';

export const INITIAL_SITE_SNAPSHOT: PublicSiteResponse = {
  isPreview: false,
  siteConfig: {
    brand: {
      title: "TECHSYS'27",
      tagline: '',
      college: "Rajapalayam Rajus' College, Rajapalayam",
      department: 'Department of Computer Science (UG & PG)',
      eventType: 'A State Level Intercollegiate Meet',
      eventDateLabel: '21 January 2027',
      introEnabled: true,
      introSubtitle: "RAJAPALAYAM RAJUS' COLLEGE",
      heroBadge: 'A STATE LEVEL INTERCOLLEGIATE MEET',
      heroDescription:
        'Enter an elite arena of innovation, strategy, intelligence, and performance engineered for the next generation of technologists.',
      heroBannerUrl: '',
    },
    about: {
      heading: 'ABOUT TECHSYS',
      statement:
        "TECHSYS'27 is a State Level Intercollegiate Meet organized by the Department of Computer Science (UG & PG), Rajapalayam Rajus' College, Rajapalayam.",
      secondaryText:
        'Bringing together sharp minds from institutions across the state for a single high-voltage day of problem solving, AI prompting, research presentation, competitive gaming, and live stage expression.',
      bannerUrl: '',
      highlights: [
        { label: 'Event Date', value: '21 JAN 2027' },
        { label: 'Edition', value: 'STATE LEVEL' },
        { label: 'Venue', value: 'RAJAPALAYAM' },
      ],
    },
    countdown: {
      targetIso: '2027-01-21T09:30:00+05:30',
      endIso: '2027-01-21T17:00:00+05:30',
      timezone: 'Asia/Kolkata',
      label: 'COUNTDOWN TO INAUGURATION',
      liveText: 'EVENT IS LIVE',
      completedText: 'EVENT COMPLETED',
    },
    registration: {
      fee: '₹250',
      feeNote: 'Per participant / team registration',
      includes: ['Refreshments', 'Lunch'],
      deadline: '18 January 2027',
      registrationUrl: '#register',
      ctaLabel: 'REGISTER NOW',
      upiId: '',
      paymentNote: 'Scan the QR code to pay ₹250 and upload your payment screenshot below.',
      paymentQrBase64: '',
      instructions: [
        'Select your events and fill in your participant & college details right here on the website.',
        'Scan the official QR code to pay the registration fee, then upload your payment screenshot.',
        'Reels must be submitted on or before 19th January 2027, 11:59 PM.',
        'Idea Ignite soft copies must be mailed on or before 18.01.2027 to techsys2027@gmail.com.',
        'Report at Seminar Hall between 9:30 AM and 10:00 AM with your College ID card and Bonafide Certificate.',
      ],
      generalInstructions: [
        'Registration: 9:30 AM – 10:00 AM.',
        'Only UG students are allowed. PG students are not allowed.',
        'Maximum 19 participants allowed per college/department.',
        'Each participant can participate in a maximum of 2 events only.',
        'Only one team per department.',
        'Ensure event timings do not clash.',
        'Carry College ID card and Bonafide Certificate.',
        'Certificates guaranteed for all participants.',
        "Judges' decision will be final.",
      ],
    },
    contact: {
      email: 'techsys2027@gmail.com',
      address: "Department of Computer Science (UG & PG), Rajapalayam Rajus' College, Rajapalayam",
      coordinators: [
        { name: 'Mrs. D. Jothi', phone: '8248856324', role: 'Coordinator' },
        { name: 'Mr. J. Maharaja', phone: '6385843391', role: 'Coordinator' },
      ],
    },
    theme: {
      bgPrimary: '#000000',
      bgSecondary: '#040705',
      neonBlue: '#10E86B',
      electricPink: '#C9A44C',
      purpleAccent: '#0B8A42',
      enableParticles: true,
      enable3D: true,
      backgroundStyle: 'minimal',
    },
    footer: {
      note: "Department of Computer Science (UG & PG) • Rajapalayam Rajus' College, Rajapalayam",
      copyright: "© 2027 TECHSYS'27. All rights reserved.",
    },
  },
  events: [],
  schedule: [],
  meta: { publishedAt: null, updatedAt: null },
};

export function readCachedSite(): PublicSiteResponse | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PublicSiteResponse;
    if (!parsed?.siteConfig?.theme || !parsed?.siteConfig?.brand) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCachedSite(payload: PublicSiteResponse): void {
  try {
    // Keep cache compact so localStorage read/write stays instant
    const qr = payload.siteConfig.registration?.paymentQrBase64 || '';
    const toStore: PublicSiteResponse =
      qr.length > 200_000
        ? {
            ...payload,
            siteConfig: {
              ...payload.siteConfig,
              registration: {
                ...payload.siteConfig.registration,
                paymentQrBase64: '',
              },
            },
          }
        : payload;
    localStorage.setItem(CACHE_KEY, JSON.stringify(toStore));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
