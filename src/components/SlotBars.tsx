// Stryker disable StringLiteral: the strings here are CSS classes, which the screenshot and browser tests cover
import type { DaySlot } from '@/lib/availability';

/**
 * The three time-of-day slots (lunch, afternoon, evening) as small bars, in reading order: the dark ones are
 * taken, the faint ones are open. The same picture on the calendar, the events list, the admin lists and the stats.
 */
export default function SlotBars({ slots, className = '', bar = 'h-[3px] w-2.5' }: { slots: DaySlot[]; className?: string; bar?: string }) {
  return (
    <span aria-hidden="true" className={`flex gap-0.5 ${className}`}>
      {slots.map(s => (
        <span key={s.value} data-slot={s.value} data-open={s.open} className={`${bar} rounded-full bg-current ${s.open ? 'opacity-25' : ''}`} />
      ))}
    </span>
  );
}
