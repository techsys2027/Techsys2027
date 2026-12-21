export type CountdownPhase = 'upcoming' | 'live' | 'completed';

export interface CountdownSnapshot {
  phase: CountdownPhase;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSecondsLeft: number;
  progressPercent: number;
  targetValid: boolean;
  formattedTargetIst: string;
}

/**
 * Parses an ISO date string into UTC epoch milliseconds.
 * If no explicit timezone offset is provided, assumes Asia/Kolkata (+05:30).
 */
export function parseIstTimestamp(isoInput: string): number {
  if (!isoInput) return NaN;
  const trimmed = isoInput.trim();
  const hasZone = /([zZ]|[+-]\d{2}:\d{2})$/.test(trimmed);
  const normalized = hasZone ? trimmed : `${trimmed}:00`.replace(/:00:00$/, ':00') + '+05:30';
  const parsed = Date.parse(hasZone ? trimmed : normalized);
  return Number.isFinite(parsed) ? parsed : Date.parse(trimmed);
}

/**
 * Formats an ISO timestamp strictly in Asia/Kolkata timezone for display.
 */
export function formatInKolkata(isoInput: string): string {
  const ms = parseIstTimestamp(isoInput);
  if (!Number.isFinite(ms)) return isoInput;
  try {
    return (
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(new Date(ms)) + ' IST'
    );
  } catch {
    return isoInput;
  }
}

/**
 * Converts an ISO string to a `YYYY-MM-DDTHH:mm` value interpreted in Asia/Kolkata
 * so admin datetime-local inputs always match IST regardless of the admin's OS timezone.
 */
export function isoToIstLocalInput(isoInput: string): string {
  const ms = parseIstTimestamp(isoInput);
  if (!Number.isFinite(ms)) return '2027-01-21T09:30';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(ms));
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

export function istLocalInputToIso(localValue: string): string {
  if (!localValue) return '2027-01-21T09:30:00+05:30';
  const trimmed = localValue.trim();
  if (/([zZ]|[+-]\d{2}:\d{2})$/.test(trimmed)) return trimmed;
  return trimmed.length === 16 ? `${trimmed}:00+05:30` : `${trimmed}+05:30`;
}

export function computeCountdown(
  targetIso: string,
  endIso: string,
  nowMs: number = Date.now()
): CountdownSnapshot {
  const targetMs = parseIstTimestamp(targetIso);
  const endMs = parseIstTimestamp(endIso);

  if (!Number.isFinite(targetMs)) {
    return {
      phase: 'upcoming',
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalSecondsLeft: 0,
      progressPercent: 0,
      targetValid: false,
      formattedTargetIst: targetIso,
    };
  }

  const effectiveEndMs = Number.isFinite(endMs) && endMs > targetMs ? endMs : targetMs + 7.5 * 3600 * 1000;
  const formattedTargetIst = formatInKolkata(targetIso);

  if (nowMs >= effectiveEndMs) {
    return {
      phase: 'completed',
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalSecondsLeft: 0,
      progressPercent: 100,
      targetValid: true,
      formattedTargetIst,
    };
  }

  if (nowMs >= targetMs) {
    const elapsedRatio = Math.min(100, Math.max(0, ((nowMs - targetMs) / (effectiveEndMs - targetMs)) * 100));
    return {
      phase: 'live',
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalSecondsLeft: 0,
      progressPercent: elapsedRatio,
      targetValid: true,
      formattedTargetIst,
    };
  }

  const diffMs = Math.max(0, targetMs - nowMs);
  const totalSecondsLeft = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSecondsLeft / 86400);
  const hours = Math.floor((totalSecondsLeft % 86400) / 3600);
  const minutes = Math.floor((totalSecondsLeft % 3600) / 60);
  const seconds = totalSecondsLeft % 60;

  return {
    phase: 'upcoming',
    days,
    hours,
    minutes,
    seconds,
    totalSecondsLeft,
    progressPercent: Math.max(0, Math.min(100, (1 - Math.min(days, 90) / 90) * 100)),
    targetValid: true,
    formattedTargetIst,
  };
}
