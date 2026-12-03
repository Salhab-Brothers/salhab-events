// How much the picture can be enlarged when it is drawn. A browser refuses a canvas that is too long on a side or holds
// too many pixels, and a phone refuses sooner than a computer (an iPhone's holds about 16 million pixels), so a long list
// is drawn at a smaller scale rather than failing.
export interface ScaleLimits {
  /** The most the picture is enlarged (1 is its layout size). */
  maxScale: number;
  /** The most pixels the canvas may hold. */
  maxPixels: number;
  /** The longest the canvas may be on one side (browsers stop at 16384). */
  maxSide: number;
}

export const PHONE_LIMITS: ScaleLimits = { maxScale: 4, maxPixels: 16_000_000, maxSide: 16_000 };
export const COMPUTER_LIMITS: ScaleLimits = { maxScale: 4, maxPixels: 64_000_000, maxSide: 16_000 };

/** The scale to draw a picture of this layout size at: the largest one every limit allows. */
export function drawScale(width: number, height: number, limits: ScaleLimits): number {
  return Math.min(limits.maxScale, Math.sqrt(limits.maxPixels / (width * height)), limits.maxSide / width, limits.maxSide / height);
}

/** A phone or a tablet: named in the browser's identity, or a touch screen whose main pointer is a finger (an iPad says it is a Mac). */
export function isPhone(nav: { userAgent: string; maxTouchPoints: number }, fingerPointer: boolean): boolean {
  return /iPhone|iPad|iPod|Android/i.test(nav.userAgent) || (nav.maxTouchPoints > 1 && fingerPointer);
}
