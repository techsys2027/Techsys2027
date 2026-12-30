export const SITE_LOGO_URL = '/img/logo.png';
export const COLLEGE_LOGO_URL = '/img/clg.jpeg';

const EVENT_LOGO_BY_SLUG: Record<string, string> = {
  'mystery-awaits': '/img/thunt.png',
  'word-rush': '/img/word.png',
  'idea-ignite': '/img/ppt.png',
  promptopia: '/img/prompt.png',
  'e-sports': '/img/ff.png',
  'talent-spot-light': '/img/likeit.png',
  'eco-face': '/img/face.png',
  'fantasy-story': '/img/reels.png',
  valedictory: '/img/cup.png',
};

const EVENT_LOGO_BY_TITLE: Record<string, string> = {
  'mystery awaits': '/img/thunt.png',
  'word rush': '/img/word.png',
  'idea ignite': '/img/ppt.png',
  promptopia: '/img/prompt.png',
  'e-sports': '/img/ff.png',
  esports: '/img/ff.png',
  'talent spot light': '/img/likeit.png',
  'eco face': '/img/face.png',
  'face painting': '/img/face.png',
  'fantasy story': '/img/reels.png',
  'reels making': '/img/reels.png',
  valedictory: '/img/cup.png',
};

export function getEventLogoUrl(slug?: string | null, title?: string | null): string | null {
  if (slug && EVENT_LOGO_BY_SLUG[slug.toLowerCase()]) {
    return EVENT_LOGO_BY_SLUG[slug.toLowerCase()];
  }
  if (title && EVENT_LOGO_BY_TITLE[title.trim().toLowerCase()]) {
    return EVENT_LOGO_BY_TITLE[title.trim().toLowerCase()];
  }
  return null;
}
