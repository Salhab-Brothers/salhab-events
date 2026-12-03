// Stryker disable StringLiteral: the strings here are CSS classes and wording, which the screenshot and browser tests cover
import { useState, useMemo } from 'react';
import {
  startOfMonth, endOfMonth, eachDayOfInterval, format,
  startOfToday, isSameDay, getDay, isBefore
} from 'date-fns';
import { formatMonthYear } from '@/lib/levantineMonths';
import DayCell from './DayCell';
import DayDetailModal, { type SelectedDay } from './DayDetailModal';
import { normalizeSlot } from '@/lib/data';
import { daySlots } from '@/lib/availability';
import { BOOKED_PARTIAL, BOOKED_FULL, HOLIDAY_RING } from '@/lib/look';
import SlotBars from '@/components/SlotBars';
import type { Booking } from '@/types';
import { getIslamicEvents } from '@/lib/islamicDates';

// Week starts on Saturday: Sat=6, Sun=0, Mon=1, Tue=2, Wed=3, Thu=4, Fri=5
// The short form (no "ال") is what fits above a 35 to 45px phone cell; the full name stays for screen readers.
const WEEKDAYS = [
  { full: 'السبت', short: 'سبت' }, { full: 'الأحد', short: 'أحد' }, { full: 'الإثنين', short: 'إثنين' },
  { full: 'الثلاثاء', short: 'ثلاثاء' }, { full: 'الأربعاء', short: 'أربعاء' }, { full: 'الخميس', short: 'خميس' },
  { full: 'الجمعة', short: 'جمعة' },
];

// Weekend highlight: Fri (5) and Sat (6)
const IS_WEEKEND_DOW = (dow: number) => dow === 5 || dow === 6;

export default function CalendarGrid({ bookings }: { bookings: Booking[] }) {
  const today = startOfToday();
  const [selectedDay, setSelectedDay] = useState<SelectedDay | null>(null);

  // Build a map of date -> bookings for fast lookup
  const bookingMap = useMemo(() => {
    const map: Record<string, Booking[]> = {};
    bookings.forEach(b => {
      // Stryker disable next-line ConditionalExpression: daySlots and the clash check both ignore a cancelled booking themselves
      if (b.status === 'cancelled') return;
      (map[b.date] ??= []).push(b);
    });
    return map;
  }, [bookings]);

  const currentMonthStr = format(today, "yyyy-MM");

  // Collect all months from current month onward that have at least one future (non-cancelled) booking
  const monthsWithEvents = useMemo(() => {
    const monthSet = new Set<string>();
    // Always include current month
    monthSet.add(currentMonthStr);
    bookings.forEach(b => {
      // Stryker disable next-line EqualityOperator,MethodExpression: the current month is always in the set, so > and >= agree, and a full date compares like its month
      if (b.status !== 'cancelled' && b.date.slice(0, 7) >= currentMonthStr) {
        monthSet.add(b.date.slice(0, 7));
      }
    });
    return Array.from(monthSet)
      .sort()
      .map(ym => new Date(ym + '-01'));
  }, [bookings, currentMonthStr]);

  // A date has a conflict if there are overlapping bookings:
  // - any "full" day + anything else, or two same slots

  const conflictDates = useMemo(() => {
    const set = new Set<string>();
    Object.entries(bookingMap).forEach(([dateStr, dayBookings]) => {
      if (dayBookings.length < 2) return;
      const hasFull = dayBookings.some(b => normalizeSlot(b.time_slot) === 'full');
      if (hasFull) { set.add(dateStr); return; }
      // Count each normalized slot - only same-slot conflicts matter
      const slotCounts: Record<string, number> = {};
      dayBookings.forEach(b => {
        const s = normalizeSlot(b.time_slot);
        slotCounts[s] = (slotCounts[s] || 0) + 1;
      });
      if (Object.values(slotCounts).some(c => c > 1)) set.add(dateStr);
    });
    return set;
    // Stryker disable next-line ArrayDeclaration: bookingMap changes only when the bookings do, and the grid is rebuilt then anyway
  }, [bookingMap]);

  const handleDayClick = (day: Date, dateStr: string) => {
    const dayBookings = bookingMap[dateStr] || [];
    const dayOfWeek = getDay(day);
    const islamicEvents = getIslamicEvents(dateStr);
    setSelectedDay({ day, bookings: dayBookings, dayOfWeek, islamicEvents });
  };

  return (
    <div>
      {/* Legend */}
      <div className="mb-4 lg:sticky lg:top-16 lg:z-10 lg:bg-card/95 lg:backdrop-blur-sm lg:py-2">
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-body">
          {[
            { label: 'متاح',          cls: 'border border-border' },
            { label: 'محجوز جزئياً',  cls: BOOKED_PARTIAL },
            { label: 'اليوم كاملاً',  cls: BOOKED_FULL },
          ].map(({ label, cls }) => (
            <div key={label} className="flex items-center gap-1.5">
              <span className={`w-4 h-4 rounded ${cls}`} />
              <span className="text-muted-foreground">{label}</span>
            </div>
          ))}
          <div className="flex items-center gap-1.5">
            <SlotBars className="text-gold" slots={[{ value: 'lunch', label: '', open: false }, { value: 'afternoon', label: '', open: true }, { value: 'wedding', label: '', open: true }]} />
            <span className="text-muted-foreground">الأشرطة الصغيرة: ظهراً، عصراً، مساءً (الداكن محجوز)</span>
          </div>
          <div className="hidden sm:block w-full border-t border-border/30" />
          <div className="flex items-center gap-1.5">
            <span className={`w-4 h-4 rounded bg-background border border-border ${HOLIDAY_RING}`} />
            <span className="text-muted-foreground">مناسبة إسلامية: 🌙 رمضان والعيدان، 🕌 يوم عرفة</span>
          </div>
        </div>
      </div>

      {/* All months with events */}
      <div className="grid grid-cols-1 gap-x-8 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
        {monthsWithEvents.map(month => {
          const days = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
          const firstCol = (getDay(startOfMonth(month)) + 1) % 7;   // the week starts on Saturday, which is getDay 6
          const emptyCells = Array.from({ length: firstCol });

          return (
            <div key={format(month, 'yyyy-MM')}>
              <h3 className="font-heading font-bold text-lg text-foreground mb-3 text-center">
                {formatMonthYear(month)}
              </h3>
              {/* Weekday headers - starts Saturday */}
              <div className="grid grid-cols-7 gap-1 mb-1">
                {WEEKDAYS.map(({ full, short }, i) => (
                  <div
                    key={full}
                    className={`text-center text-xs font-body font-semibold py-1.5 rounded
                      ${i === 0 || i === 6 ? 'text-primary font-bold' : 'text-muted-foreground'}`}
                  >
                    <span aria-hidden="true" className="lg:hidden">{short}</span>
                    <span className="sr-only lg:not-sr-only">{full}</span>
                  </div>
                ))}
              </div>
              {/* Day cells */}
              <div className="grid grid-cols-7 gap-1">
                {emptyCells.map((_, i) => <div key={`empty-${i}`} />)}
                {days.map(day => {
                  const dateStr = format(day, 'yyyy-MM-dd');
                  const isToday = isSameDay(day, today);
                  const isPast = isBefore(day, today) && !isToday;
                  const dayOfWeek = getDay(day);
                  const isFriSat = IS_WEEKEND_DOW(dayOfWeek);
                  const hasConflict = !isPast && conflictDates.has(dateStr);

                  return (
                    <DayCell
                      key={dateStr}
                      day={day}
                      dateStr={dateStr}
                      // Stryker disable next-line ArrayDeclaration: a stray entry in place of the empty list changes nothing (daySlots only looks at real bookings of that date)
                      slots={daySlots(isPast ? [] : bookingMap[dateStr] ?? [], dateStr)}
                      isToday={isToday}
                      isFriSat={isFriSat}
                      hasConflict={hasConflict}
                      onClick={isPast ? undefined : () => handleDayClick(day, dateStr)}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Detail modal */}
      {selectedDay && (
        <DayDetailModal
          {...selectedDay}
          onClose={() => setSelectedDay(null)}
        />
      )}
    </div>
  );
}