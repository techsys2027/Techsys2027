export const LOT_NAMES = [
  'Vision',
  'Ultron',
  'Optimus',
  'Jarvis',
  'Alexa',
  'Siri',
  'Cursor',
  'DeepSeek',
  'Copilot',
  'ChatGPT',
  'Gemini',
  'Perplexity',
  'Sandbox',
  'Kimi',
  'Skynet',
  'Replit',
  'DeepMind',
  'Quantum',
  'Grok',
  'Watson',
  'Friday',
];

export const LOT_HOLD_TTL_MS = 10 * 60 * 1000; // 10 minutes (auto-renewed while user stays in modal)

const LOT_MAP = new Map(LOT_NAMES.map((name) => [name.toLowerCase(), name]));

export function normalizeLotKey(name) {
  return String(name || '').trim().toLowerCase();
}

export function getCanonicalLotName(name) {
  return LOT_MAP.get(normalizeLotKey(name)) || null;
}

export function isValidLotName(name) {
  return LOT_MAP.has(normalizeLotKey(name));
}
