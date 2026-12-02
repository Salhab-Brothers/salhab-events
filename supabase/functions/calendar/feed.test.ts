import { describe, it, expect } from 'vitest';
import { buildFeed, foldLine, pickPublicKey, SLOT_LABELS, CALENDAR_NAME, LOCATION, type FeedRow } from './feed.ts';
import { TIME_SLOT_LABELS } from '@/lib/data';

const NOW = new Date('2026-12-02T10:05:09.123Z');
const row = (over: Partial<FeedRow> = {}): FeedRow => ({ id: 'b1', date: '2026-12-31', event_name: 'عرس سامي', time_slot: 'wedding', status: 'confirmed', ...over });
const lines = (text: string) => text.split('\r\n');

describe('buildFeed', () => {
  it('is a complete calendar with one all-day event per booking, in the exact shape calendar apps expect', () => {
    expect(lines(buildFeed([row()], NOW))).toEqual([
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Salhab Events//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      `X-WR-CALNAME:${CALENDAR_NAME}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H',
      'BEGIN:VEVENT', 'UID:b1@salhab-events', 'DTSTAMP:20261202T100509Z',
      'DTSTART;VALUE=DATE:20261231', 'DTEND;VALUE=DATE:20270101',
      'SUMMARY:عرس سامي (مساءً)', `LOCATION:${LOCATION}`, 'TRANSP:TRANSPARENT', 'STATUS:CONFIRMED', 'END:VEVENT',
      'END:VCALENDAR', '',
    ]);
  });

  it('is still a valid calendar with no events', () => {
    const out = lines(buildFeed([], NOW));
    expect(out[0]).toBe('BEGIN:VCALENDAR');
    expect(out.at(-2)).toBe('END:VCALENDAR');
    expect(out.some(l => l.startsWith('BEGIN:VEVENT'))).toBe(false);
  });

  it('lists every booking, in the order given', () => {
    const out = buildFeed([row({ id: 'a', date: '2026-12-05' }), row({ id: 'b', date: '2026-12-06' })], NOW);
    expect(out.match(/UID:([^\r]+)/g)).toEqual(['UID:a@salhab-events', 'UID:b@salhab-events']);
  });

  it('ends an event on the next day, across a month, a year and a leap day', () => {
    const end = (date: string) => /DTEND;VALUE=DATE:(\d+)/.exec(buildFeed([row({ date })], NOW))![1];
    expect([end('2026-12-31'), end('2026-11-30'), end('2028-02-28'), end('2027-02-28'), end('2026-12-05')])
      .toEqual(['20270101', '20261201', '20280229', '20270301', '20261206']);
  });

  it('names the time of day, also for the old slot names, and keeps an unknown one as it is', () => {
    const title = (time_slot: string) => /SUMMARY:([^\r]+)/.exec(buildFeed([row({ event_name: 'x', time_slot })], NOW))![1];
    expect([title('lunch'), title('afternoon'), title('full'), title('morning'), title('evening'), title('brunch')])
      .toEqual(['x (ظهراً)', 'x (عصراً)', 'x (اليوم كاملاً)', 'x (ظهراً)', 'x (مساءً)', 'x (brunch)']);
  });

  it('marks a pending booking as tentative and any other as confirmed', () => {
    expect(buildFeed([row({ status: 'pending' })], NOW)).toContain('STATUS:TENTATIVE');
    expect(buildFeed([row({ status: 'confirmed' })], NOW)).toContain('STATUS:CONFIRMED');
  });

  it('escapes commas, semicolons, backslashes and line breaks in a title', () => {
    const out = buildFeed([row({ event_name: 'أ, ب; ج\\د\nهـ', time_slot: 'lunch' })], NOW).replace(/\r\n /g, '');
    expect(out).toContain('SUMMARY:أ\\, ب\\; ج\\\\د\\nهـ (ظهراً)');
  });

  it('says nothing about who booked: a name, a phone or a note in the data never reaches the feed', () => {
    const out = buildFeed([{ ...row(), person_name: 'سر', phone: '0509998877', notes: 'خاص' } as FeedRow], NOW);
    for (const secret of ['سر', '0509998877', 'خاص']) expect(out).not.toContain(secret);
  });

  it('never has a line longer than 75 bytes, and unfolding gives the title back whole', () => {
    const name = 'حفل زفاف عبدالرحمن أمجد عمران سلهب وفادي محمد وائل تحسين سلهب بن أبو عبدالله'.repeat(2);
    const out = buildFeed([row({ event_name: name })], NOW);
    for (const l of lines(out)) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    const unfolded = out.replace(/\r\n /g, '');
    expect(unfolded).toContain(`SUMMARY:${name} (مساءً)`);
    expect(unfolded).not.toContain('�');
  });

  it('keeps the time-of-day words in step with the app', () => {
    expect(SLOT_LABELS).toEqual(TIME_SLOT_LABELS);
  });
});

describe('foldLine', () => {
  it('leaves a short line alone, including one of exactly 75 bytes', () => {
    expect(foldLine('SUMMARY:short')).toBe('SUMMARY:short');
    expect(foldLine('x'.repeat(75))).toBe('x'.repeat(75));
  });
  it('cuts a longer line at 75 bytes, and then at 74 plus the leading space', () => {
    const folded = foldLine('x'.repeat(200)).split('\r\n');
    expect(folded.map(l => l.length)).toEqual([75, 75, 52]);   // 75, then a space and 74, then a space and the last 51
    expect(folded.slice(1).every(l => l.startsWith(' '))).toBe(true);
    expect(folded.join('').replaceAll(' ', '')).toBe('x'.repeat(200));
  });
  it('does not split a character that is several bytes long', () => {
    const folded = foldLine('أ'.repeat(100)).split('\r\n');          // 2 bytes each
    for (const part of folded) expect([...part.trimStart()].every(c => c === 'أ')).toBe(true);
    expect(folded[0]!.length).toBe(37);                                // 37 * 2 = 74 of 75 bytes: the next one would be 76
  });
});

describe('pickPublicKey', () => {
  it('prefers the default publishable key, and falls back to the legacy one', () => {
    expect(pickPublicKey('{"default":"sb_pub"}', 'legacy')).toBe('sb_pub');
    expect(pickPublicKey(undefined, 'legacy')).toBe('legacy');
    expect(pickPublicKey('', 'legacy')).toBe('legacy');
    expect(pickPublicKey('not json', 'legacy')).toBe('legacy');
    expect(pickPublicKey('{"other":"x"}', 'legacy')).toBe('legacy');
    expect(pickPublicKey('{"default":""}', 'legacy')).toBe('legacy');
    expect(pickPublicKey('{"default":5}', 'legacy')).toBe('legacy');
  });
  it('gives an empty key when there is none at all', () => {
    expect(pickPublicKey()).toBe('');
  });
});
