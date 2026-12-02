// Stryker disable StringLiteral: the strings here are CSS classes and wording, which the screenshot and browser tests cover
import { format } from 'date-fns';
import { formatFullDateStr } from '@/lib/levantineMonths';
import { getIslamicEvents, getIslamicStyle } from '@/lib/islamicDates';
import { dayState, type DayState, type DaySlot } from '@/lib/availability';

// Free days stay quiet so that the booked ones stand out; the gold is the hall's accent.
const STATE_STYLES: Record<DayState, string> = {
  free:    'border border-transparent text-foreground/80 hover:bg-accent disabled:text-muted-foreground/50 disabled:hover:bg-transparent',
  partial: 'bg-amber-100 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200 hover:bg-amber-200 dark:hover:bg-amber-800/40',
  full:    'bg-amber-700 border border-amber-700 text-white hover:bg-amber-800 dark:bg-amber-500 dark:border-amber-500 dark:text-amber-950 dark:hover:bg-amber-400',
};

/** What is booked and what is open, in words: the same facts the three small bars show. */
const stateWords = (state: DayState, slots: DaySlot[]) => {
  if (state === 'free') return 'متاح';
  if (state === 'full') return 'محجوز اليوم كاملاً';
  const names = (open: boolean) => slots.filter(s => s.open === open).map(s => s.label).join(' و');
  return `محجوز ${names(false)}، متاح ${names(true)}`;
};

// Islamic event overlays (ring/border highlight)
const ISLAMIC_RING: Record<'eid' | 'arafah' | 'ramadan', string> = {
  eid:     'ring-2 ring-purple-400 dark:ring-purple-500',
  arafah:  'ring-2 ring-teal-400 dark:ring-teal-500',
  ramadan: 'ring-2 ring-indigo-400 dark:ring-indigo-500',
};

const ISLAMIC_EMOJI: Record<'eid' | 'arafah' | 'ramadan', string> = {
  eid:     '🌙',
  arafah:  '🕌',
  ramadan: '🌙',
};

interface DayCellProps {
  day: Date;
  dateStr: string;
  slots: DaySlot[];
  isToday: boolean;
  isFriSat: boolean;
  hasConflict: boolean;
  onClick?: () => void;
}

export default function DayCell({ day, dateStr, slots, isToday, isFriSat, hasConflict, onClick }: DayCellProps) {
  const state = dayState(slots);
  const dayNum = format(day, 'd');
  const islamicEvents = getIslamicEvents(dateStr);
  const islamicStyle = getIslamicStyle(islamicEvents);
  // A day that has passed cannot be opened, so it says only which day it is; the others also say what is booked.
  const name = [
    formatFullDateStr(dateStr),
    isToday && 'اليوم',
    onClick && stateWords(state, slots),
    hasConflict && 'تعارض في الحجز',
    ...islamicEvents.map(e => e.label),
  ].filter(Boolean).join('، ');

  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      aria-label={name}
      className={`
        relative aspect-square min-h-[2.5rem] sm:min-h-[3rem] rounded-lg transition-colors duration-150 cursor-pointer disabled:cursor-default
        flex flex-col items-center justify-center gap-0.5
        ${STATE_STYLES[state]}
        ${isFriSat && state === 'free' ? 'ring-1 ring-primary/20' : ''}
        ${isToday ? 'ring-2 ring-primary ring-offset-1 ring-offset-background font-bold' : ''}
        ${islamicStyle && !isToday ? ISLAMIC_RING[islamicStyle] : ''}
      `}
      title={islamicEvents.map(e => e.label).join(' | ') || dateStr}
      data-date={dateStr}
    >
      <span className={`text-xs sm:text-sm font-heading font-semibold leading-none ${isToday && state !== 'full' ? 'text-primary' : ''}`}>
        {dayNum}
      </span>

      {/* Islamic event emoji */}
      {islamicStyle && (
        <span aria-hidden="true" className="text-[8px] sm:text-[10px] leading-none">
          {ISLAMIC_EMOJI[islamicStyle]}
        </span>
      )}

      {/* Conflict warning */}
      {hasConflict && (
        <span aria-hidden="true" className="absolute top-0.5 left-0.5 text-[9px] sm:text-[11px] leading-none" title="تعارض في الحجز">⚠️</span>
      )}

      {/* The three time-of-day slots: the dark ones are taken, so a booking never depends on colour alone */}
      {state !== 'free' && (
        <span aria-hidden="true" className="absolute inset-x-0 bottom-[3px] mx-auto flex w-fit gap-0.5">
          {slots.map(s => (
            <span key={s.value} data-slot={s.value} data-open={s.open} className={`h-[3px] w-2.5 rounded-full bg-current ${s.open ? 'opacity-25' : ''}`} />
          ))}
        </span>
      )}
    </button>
  );
}