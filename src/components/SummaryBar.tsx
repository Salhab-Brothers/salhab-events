// Stryker disable StringLiteral: the strings here are CSS classes and wording, which the screenshot and browser tests cover
import { CalendarDays, CheckCircle, Clock } from 'lucide-react';
import { format, parseISO, isAfter, startOfToday } from 'date-fns';
import { ar } from 'date-fns/locale';
import type { Booking } from '@/types';

export default function SummaryBar({ bookings }: { bookings: Booking[] }) {
  const today = startOfToday();

  const upcoming = bookings
    .filter(b => b.status !== 'cancelled' && isAfter(parseISO(b.date), today))
    .sort((a, b) => a.date.localeCompare(b.date));

  const nextEvent = upcoming[0];
  const bookedCount = bookings.filter(b => b.status !== 'cancelled').length;

  const stats = [
    {
      icon: CheckCircle,
      label: 'إجمالي المحجوز',
      value: `${bookedCount} يوم`,
    },
    {
      icon: Clock,
      label: 'المناسبات القادمة',
      value: `${upcoming.length} مناسبة`,
    },
    {
      icon: CalendarDays,
      label: 'أقرب مناسبة',
      value: nextEvent
        ? `${nextEvent.event_name} - ${format(parseISO(nextEvent.date), 'd MMMM', { locale: ar })}`
        : 'لا توجد مناسبات قادمة',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 mb-5 sm:mb-6 min-[22rem]:grid-cols-2 lg:grid-cols-3">
      {stats.map(({ icon: Icon, label, value }, i) => (
        <div
          key={label}
          className={`flex min-w-0 items-center gap-3 sm:gap-4 px-3 py-3 sm:px-5 sm:py-4 rounded-xl border ${i === 2 ? 'border-primary/30 bg-primary/10' : 'border-border/50 bg-card'} ${i === 2 ? 'min-[22rem]:col-span-2 lg:col-span-1' : ''}`}
        >
          <div className="p-2 sm:p-2.5 rounded-lg bg-primary/10 text-primary shrink-0">
            <Icon size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground font-body">{label}</p>
            <p className="text-sm font-heading font-semibold mt-0.5 text-foreground leading-tight">{value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}