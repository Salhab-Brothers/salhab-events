import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Pages and dialogs fade in. People who ask their device for less motion must get them without the animation.
describe('reduced motion', () => {
  const css = readFileSync('src/index.css', 'utf8');
  const rule = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';

  it('switches off every fade and slide animation in the project', () => {
    for (const cls of ['.animate-fade-in', '.animate-in', '.animate-out']) expect(rule).toContain(cls);
    expect(rule).toMatch(/animation:\s*none\s*!important/);
  });

  it('keeps the loading spinner turning', () => expect(rule).not.toContain('.animate-spin'));
});
