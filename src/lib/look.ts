// Stryker disable StringLiteral: the strings here are CSS classes, which the screenshot and browser tests cover
// The few colours that carry meaning, so that the same thing looks the same on every page.
//   gold    booked (soft gold partly booked, solid gold full)
//   teal    the brand, and what needs a decision, and success
//   red     cancelled, rejected, delete and errors only
//   green   an Islamic holiday, as a dotted ring round the day (the moon or the mosque says which one)
//   neutral everything else, including a free day and a confirmed booking
// The time of day is never a colour: it is a word plus three small bars (see SlotBars).
import type { BookingStatus, RequestStatus } from '@/types';

export const CHIP = 'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-body';

// Booked, on the calendar and its legend: a soft gold for a partly booked day, solid gold for a full one.
export const BOOKED_PARTIAL = 'bg-gold/15 border border-gold/30 text-foreground';
export const BOOKED_FULL = 'bg-gold border border-gold text-gold-foreground';
// A notice about a day that is already booked (the conflict dialog, the availability hint).
export const GOLD_NOTICE = 'border border-gold/40 bg-gold/10 text-foreground';

export const SLOT_CHIP = `${CHIP} border-border bg-muted/40 text-foreground/80`;
export const DIWAN_CHIP = `${CHIP} border-primary/30 bg-primary/10 text-primary`;

export const BOOKING_STATUS: Record<BookingStatus, string> = {
  confirmed: `${CHIP} border-border text-muted-foreground`,
  pending: `${CHIP} border-dashed border-primary/60 text-primary`,
  cancelled: `${CHIP} border-destructive/40 text-destructive`,
};

export const REQUEST_STATUS: Record<RequestStatus, string> = {
  pending: `${CHIP} border-primary/30 bg-primary/10 text-primary`,
  approved: `${CHIP} border-border text-muted-foreground`,
  rejected: `${CHIP} border-destructive/40 text-destructive`,
};

/** A message that says something went well. */
export const SUCCESS_BOX = 'rounded-xl border border-primary/30 bg-primary/10 text-primary';

/** An Islamic holiday: the ring around a calendar day, and the box that names it. A deep green by day, a soft one by night. */
export const HOLIDAY_RING = 'outline outline-2 outline-dotted outline-offset-1 outline-holiday';
export const HOLIDAY_BOX = 'border-holiday/30 bg-holiday/10 text-holiday';
