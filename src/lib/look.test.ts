import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { BOOKING_STATUS, REQUEST_STATUS, SLOT_CHIP, DIWAN_CHIP, SUCCESS_BOX, HOLIDAY_RING, HOLIDAY_BOX, CHIP } from './look';

// The point of look.ts is that a colour means one thing everywhere. These tests keep it that way.
const HUES = /\b(?:bg|text|border|ring)-(?:blue|sky|emerald|green|rose|orange|yellow|indigo|purple|pink)-\d/;
const all = { ...BOOKING_STATUS, ...Object.fromEntries(Object.entries(REQUEST_STATUS).map(([k, v]) => [`request-${k}`, v])), SLOT_CHIP, DIWAN_CHIP, SUCCESS_BOX };

describe('look', () => {
  it('uses no hue of its own for a status, a slot, the diwan or a success message', () => {
    for (const [name, cls] of Object.entries(all)) expect(cls, name).not.toMatch(HUES);
  });

  it('keeps a confirmed booking and an approved request quiet', () => {
    expect(BOOKING_STATUS.confirmed).not.toMatch(/primary|destructive/);
    expect(REQUEST_STATUS.approved).not.toMatch(/primary|destructive/);
  });

  it('marks what needs a decision in the brand colour: a pending booking (dashed) and a pending request', () => {
    expect(BOOKING_STATUS.pending).toMatch(/border-dashed.*primary/);
    expect(REQUEST_STATUS.pending).toContain('bg-primary/10');
  });

  it('keeps red for cancelled and rejected only', () => {
    expect(BOOKING_STATUS.cancelled).toContain('destructive');
    expect(REQUEST_STATUS.rejected).toContain('destructive');
    for (const [name, cls] of Object.entries(all)) {
      if (name !== 'cancelled' && name !== 'request-rejected') expect(cls, name).not.toContain('destructive');
    }
  });

  it('gives every chip the same shape', () => {
    for (const cls of [SLOT_CHIP, DIWAN_CHIP, ...Object.values(BOOKING_STATUS), ...Object.values(REQUEST_STATUS)]) expect(cls).toContain(CHIP);
  });

  it('uses one green for every holiday, a token and not a fixed hue', () => {
    expect(HOLIDAY_RING).toContain('outline-holiday');
    expect(HOLIDAY_BOX).toContain('holiday');
    expect(`${HOLIDAY_RING} ${HOLIDAY_BOX}`).not.toMatch(HUES);
  });
});

// One palette everywhere: a colour comes from a token in src/index.css (or src/lib/paper.ts for the pictures),
// never from a fixed Tailwind hue or a hex written into a component.
describe('no colour of its own in a component', () => {
  const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? sources(`${dir}/${e.name}`) : /\.(tsx?)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []);
  const files = sources('src').filter(f => !f.endsWith('src/lib/paper.ts') && !f.includes('/test/'));

  it('has no fixed Tailwind hue, hex or rgb colour outside the palette files', () => {
    const offenders = files.filter(f => /\b(?:bg|text|border|ring|fill|stroke)-(?:amber|violet|red|blue|green|orange|yellow|rose|pink|purple|sky|emerald|indigo)-\d|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])|rgba?\(/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
