import { describe, it, expect } from 'vitest';
import { drawScale, isPhone, PHONE_LIMITS, COMPUTER_LIMITS } from './canvasScale';

describe('drawScale', () => {
  it('draws a short picture at the largest scale', () => {
    expect(drawScale(960, 1000, PHONE_LIMITS)).toBe(4);
    expect(drawScale(960, 1000, COMPUTER_LIMITS)).toBe(4);
  });

  it('draws a long picture smaller on a phone, so that it holds no more than about 16 million pixels', () => {
    const scale = drawScale(960, 3588, PHONE_LIMITS);   // 14 events
    expect(scale).toBeCloseTo(Math.sqrt(16_000_000 / (960 * 3588)), 6);
    expect(960 * scale * 3588 * scale).toBeLessThanOrEqual(16_000_001);
  });

  it('lets a computer draw the same picture at the full 4x, because its canvas holds far more', () => {
    expect(drawScale(960, 3588, COMPUTER_LIMITS)).toBe(4);   // 3840 x 14352 pixels, under 64 million and under 16000 a side
  });

  it('stops a very long picture at the longest side a browser allows, even on a computer', () => {
    expect(drawScale(960, 8000, COMPUTER_LIMITS)).toBe(2);   // 16000 / 8000
    expect(drawScale(960, 8000, COMPUTER_LIMITS) * 8000).toBeLessThanOrEqual(16_000);
  });

  it('stops at the pixel limit when that comes first', () => {
    const limits = { maxScale: 10, maxPixels: 1_000_000, maxSide: 100_000 };
    expect(drawScale(1000, 500, limits)).toBeCloseTo(Math.sqrt(1_000_000 / 500_000), 6);
  });

  it('stops at the longest width when that comes first', () => {
    expect(drawScale(8000, 100, { maxScale: 10, maxPixels: 1e12, maxSide: 16_000 })).toBe(2);
  });

  it('has no limit from an element with no height yet (it is still being laid out)', () => {
    expect(drawScale(960, 0, COMPUTER_LIMITS)).toBe(4);
  });
});

describe('isPhone', () => {
  const nav = (userAgent: string, maxTouchPoints = 0) => ({ userAgent, maxTouchPoints });
  it('recognises a phone or a tablet by its name', () => {
    expect(isPhone(nav('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), false)).toBe(true);
    expect(isPhone(nav('Mozilla/5.0 (Linux; Android 14; Pixel 8)'), false)).toBe(true);
    expect(isPhone(nav('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)'), false)).toBe(true);
  });
  it('recognises an iPad that says it is a Mac, by its touch screen', () => {
    expect(isPhone(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), true)).toBe(true);
  });
  it('needs real multi-touch to call an unnamed device a tablet, not a single touch point', () => {
    expect(isPhone(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 1), true)).toBe(false);
    expect(isPhone(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 2), true)).toBe(true);
  });
  it('treats a computer as a computer, including one with a touch screen and a mouse', () => {
    expect(isPhone(nav('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120'), false)).toBe(false);
    expect(isPhone(nav('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120', 10), false)).toBe(false);
    expect(isPhone(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), true)).toBe(false);
  });
});
