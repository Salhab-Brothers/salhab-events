// Pure helpers for the calendar feed. No Deno APIs here, so vitest can import and test them.

/** The columns the feed reads: the public ones, never a phone number, a name or a note. */
export interface FeedRow { id: string; date: string; event_name: string; time_slot: string; status: string }

export const CALENDAR_NAME = 'مناسبات آل سلهب';
export const LOCATION = 'قاعة أفراح آل سلهب';

// Same words as TIME_SLOT_LABELS in src/lib/data.ts (a test keeps the two in step), with the legacy names.
export const SLOT_LABELS: Record<string, string> = {
  lunch: 'ظهراً', afternoon: 'عصراً', wedding: 'مساءً', full: 'اليوم كاملاً', morning: 'ظهراً', evening: 'مساءً',
};

const escapeText = (s: string) => s.replace(/[\\;,]/g, (m) => '\\' + m).replace(/\r?\n/g, '\\n');

const encoder = new TextEncoder();

/** Lines are cut at 75 bytes, and the rest continues on the next line after a space (RFC 5545), without splitting a character. */
export function foldLine(line: string): string {
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let size = 0;
  for (const ch of line) {
    const bytes = encoder.encode(ch).length;
    const room = parts.length === 0 ? 75 : 74;   // a continuation line starts with the space
    if (size + bytes > room) { parts.push(current); current = ''; size = 0; }
    current += ch;
    size += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const compact = (isoDate: string) => isoDate.replaceAll('-', '');

/** The day after yyyy-MM-dd, as yyyyMMdd (all-day events end on the next day). */
const nextDay = (isoDate: string) => {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10).replaceAll('-', '');
};

const stamp = (now: Date) => now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

/** One calendar with an all-day event for each booking: the title and the time of day, and where, nothing about who. */
export function buildFeed(rows: FeedRow[], now: Date): string {
  const events = rows.flatMap((r) => [
    'BEGIN:VEVENT',
    `UID:${r.id}@salhab-events`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART;VALUE=DATE:${compact(r.date)}`,
    `DTEND;VALUE=DATE:${nextDay(r.date)}`,
    `SUMMARY:${escapeText(`${r.event_name} (${SLOT_LABELS[r.time_slot] ?? r.time_slot})`)}`,
    `LOCATION:${LOCATION}`,
    'TRANSP:TRANSPARENT',   // informational: it does not mark the subscriber busy
    `STATUS:${r.status === 'pending' ? 'TENTATIVE' : 'CONFIRMED'}`,
    'END:VEVENT',
  ]);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Salhab Events//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${CALENDAR_NAME}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
    'X-PUBLISHED-TTL:PT6H',
    ...events,
    'END:VCALENDAR', '',
  ].map(foldLine).join('\r\n');
}

/**
 * The key the function uses to read the public tables. Prefers the new `default` publishable key from
 * SUPABASE_PUBLISHABLE_KEYS (a JSON dictionary) and falls back to the legacy SUPABASE_ANON_KEY.
 */
export function pickPublicKey(publishableKeysJson?: string, legacyKey?: string): string {
  if (publishableKeysJson) {
    try {
      const key = (JSON.parse(publishableKeysJson) as Record<string, unknown>).default;
      if (typeof key === 'string' && key) return key;
    } catch {
      // Not valid JSON: fall back to the legacy key.
    }
  }
  return legacyKey ?? '';
}
