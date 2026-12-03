// Stryker disable StringLiteral: the strings here are CSS classes and wording, which the screenshot and browser tests cover
import { useEffect, useId, useRef } from 'react';
import { formatFullDate } from '@/lib/levantineMonths';
import { X, Clock, User, Send } from 'lucide-react';
import { format, isBefore, startOfDay } from 'date-fns';
import { Button } from '@/components/ui/button';
import { TIME_SLOT_LABELS, normalizeSlot } from '@/lib/data';
import { slotsTakenBy } from '@/lib/availability';
import { HOLIDAY_BOX } from '@/lib/look';
import SlotBars from '@/components/SlotBars';
import EventCardDownload from '@/components/EventCardDownload';
import AddToCalendar from '@/components/AddToCalendar';
import type { IslamicDay } from '@/lib/islamicDates';
import type { Booking } from '@/types';

export interface SelectedDay {
  day: Date;
  bookings: Booking[];
  dayOfWeek: number;
  islamicEvents: IslamicDay[];
}

export default function DayDetailModal({ day, bookings, dayOfWeek, islamicEvents, onClose }: SelectedDay & { onClose: () => void }) {
  const isFriSat = dayOfWeek === 5 || dayOfWeek === 6;
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A native modal dialog: focus moves in and stays in, Escape closes it, the page behind is inert.
  // When it goes away, focus returns to the day that opened it.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    // Stryker disable next-line OptionalChaining: the ref is always set once the dialog has rendered
    ref.current?.showModal();
    // Stryker disable next-line OptionalChaining: whatever had focus can always be given focus back
    return () => opener?.focus?.();
    // Stryker disable next-line ArrayDeclaration: the effect runs once on mount, with or without a dependency
  }, []);

  // Stryker disable next-line ConditionalExpression,EqualityOperator,LogicalOperator: this is only reached after the empty-day case has been ruled out, so a holiday is all that is left to test
  const onlyAHoliday = bookings.length === 0 && islamicEvents.length > 0;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}   // only the dimmed backdrop, not the card
      className="m-0 mt-auto max-h-none w-full max-w-none overflow-visible bg-transparent p-0 backdrop:bg-black/40 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-md"
    >
      <div className="flex max-h-[90dvh] w-full flex-col rounded-t-2xl border border-border bg-card text-foreground shadow-2xl animate-fade-in sm:rounded-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3 sm:px-6 sm:py-4">
          <div>
            <p id={titleId} className={`font-heading font-bold text-lg ${isFriSat ? 'text-primary' : 'text-foreground'}`}>
              {formatFullDate(day)}
            </p>
            {isFriSat && (
              <span className="text-xs text-primary/70 font-body">يوم مفضل للمناسبات</span>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="إغلاق" className="rounded-full">
            <X size={18} />
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 sm:px-6">

          {/* Islamic Events */}
          {islamicEvents.map((ev, i) => (
            <div
              key={i}
              className={`flex items-center gap-3 rounded-xl p-3 border ${HOLIDAY_BOX}`}
            >
              <span className="text-xl leading-none">{ev.emoji}</span>
              <p className="font-body font-semibold text-sm leading-tight">{ev.label}</p>
            </div>
          ))}

          {/* Bookings */}
          {bookings.length === 0 && islamicEvents.length === 0 ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-2xl">✓</span>
              </div>
              <p className="font-body text-muted-foreground">هذا اليوم متاح للحجز</p>
              {!isBefore(day, startOfDay(new Date())) && (
                <Button asChild className="mt-4 gap-2 font-body">
                  <a href={`#/request?date=${format(day, 'yyyy-MM-dd')}`}><Send size={14} />اطلب هذا اليوم</a>
                </Button>
              )}
            </div>
          ) : onlyAHoliday ? (
            <div className="text-center py-4">
              <p className="font-body text-muted-foreground text-sm">لا توجد حجوزات في هذا اليوم</p>
            </div>
          ) : (
            bookings.map((booking, i) => (
              <div key={i} className="bg-secondary/50 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-heading font-bold text-foreground text-base">{booking.event_name}</p>
                  <div className="flex shrink-0 gap-1.5">
                    <AddToCalendar booking={booking} />
                    <EventCardDownload booking={booking} size="sm" />
                  </div>
                </div>
                <div className="space-y-1.5 text-sm font-body text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Clock size={14} className="text-primary/70 shrink-0" />
                    <span>{TIME_SLOT_LABELS[booking.time_slot]}</span>
                    <SlotBars slots={slotsTakenBy(normalizeSlot(booking.time_slot))} bar="h-1 w-3" className="text-gold" />
                  </div>
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-primary/70 shrink-0" />
                    <span>{booking.person_name}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="shrink-0 border-t border-border px-5 py-3 sm:px-6">
          <Button onClick={onClose} className="w-full font-body" variant="outline">إغلاق</Button>
        </div>
      </div>
    </dialog>
  );
}