import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PAPER, paint } from './paper';

const css = readFileSync('src/index.css', 'utf8');
const light = css.slice(css.indexOf(':root {'), css.indexOf('.dark {'));
const token = (name: string) => {
  const m = new RegExp(`--${name}:\\s*(\\d+) (\\d+)% (\\d+)%`).exec(light);
  if (!m) throw new Error(`no --${name} in the light palette`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
};

describe('the pictures use the app palette', () => {
  it.each([
    ['background', 'background'], ['card', 'card'], ['foreground', 'foreground'], ['mutedForeground', 'muted-foreground'],
    ['border', 'border'], ['secondary', 'secondary'], ['gold', 'gold'], ['primary', 'primary'],
  ] as const)('%s matches --%s in src/index.css', (key, name) => {
    expect([...PAPER[key]]).toEqual(token(name));
  });
});

describe('paint', () => {
  it('turns an HSL triple into rgb', () => {
    expect(paint([0, 0, 100])).toBe('rgb(255, 255, 255)');
    expect(paint([0, 0, 0])).toBe('rgb(0, 0, 0)');
    expect(paint([0, 100, 50])).toBe('rgb(255, 0, 0)');
    expect(paint([120, 100, 25])).toBe('rgb(0, 128, 0)');
  });
  it('adds an alpha when it is not 1', () => {
    expect(paint([0, 0, 100], 0.5)).toBe('rgba(255, 255, 255, 0.5)');
  });
});
