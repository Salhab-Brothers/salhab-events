// The colours of the two pictures (the event card and the upcoming events list). They are always drawn on light
// paper, whatever theme the app is in, so they repeat the light palette of src/index.css as numbers; paper.test.ts
// fails if the two drift apart. A canvas cannot read the CSS variables, which is why this file exists.
export type Hsl = readonly [h: number, s: number, l: number];

export const PAPER = {
  background: [45, 25, 95],
  card: [45, 25, 98],
  foreground: [160, 20, 10],
  mutedForeground: [160, 8, 36],
  border: [45, 15, 83],
  secondary: [45, 20, 90],
  gold: [43, 80, 30],
  primary: [183, 98, 22],
} as const satisfies Record<string, Hsl>;

/** An `rgb()` or `rgba()` string for an HSL triple (what a canvas and html2canvas both read). */
export function paint([h, s, l]: Hsl, alpha = 1): string {
  const sat = s / 100, lig = l / 100;
  const a = sat * Math.min(lig, 1 - lig);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (lig - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  const rgb = `${channel(0)}, ${channel(8)}, ${channel(4)}`;
  return alpha === 1 ? `rgb(${rgb})` : `rgba(${rgb}, ${alpha})`;
}
