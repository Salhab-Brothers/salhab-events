import { describe, it, expect } from 'vitest';
import { feedUrl, webcalUrl } from './calendarFeed';

describe('calendar feed address', () => {
  it('is the calendar function of the project, with or without a slash at the end', () => {
    expect(feedUrl('https://p.supabase.co')).toBe('https://p.supabase.co/functions/v1/calendar');
    expect(feedUrl('https://p.supabase.co/')).toBe('https://p.supabase.co/functions/v1/calendar');
    expect(feedUrl('http://localhost:54321///')).toBe('http://localhost:54321/functions/v1/calendar');
  });
  it('turns into a webcal address that phones open as a subscription', () => {
    expect(webcalUrl('https://p.supabase.co/functions/v1/calendar')).toBe('webcal://p.supabase.co/functions/v1/calendar');
    expect(webcalUrl('http://localhost:54321/functions/v1/calendar')).toBe('webcal://localhost:54321/functions/v1/calendar');
    expect(webcalUrl('webcal://x/y')).toBe('webcal://x/y');
  });
});
