// Stryker disable StringLiteral: the strings here are CSS classes and wording, which the screenshot and browser tests cover
import { useMemo, type ReactNode } from 'react';
import { parseISO, isAfter, startOfToday } from 'date-fns';
import { LEVANTINE_MONTHS } from '@/lib/levantineMonths';
import { BarChart } from '@/components/charts';
import SlotBars from '@/components/SlotBars';
import { slotsTakenBy } from '@/lib/availability';
import { CalendarDays, TrendingUp, Clock, CheckCircle, CalendarCheck, Flame } from 'lucide-react';
import { normalizeSlot, type CanonicalSlot } from '@/lib/data';
import { busiestMonth, eventTypeCounts, shortMonth, weekendAvailability } from '@/lib/stats';
import type { Booking } from '@/types';

const GOLD = 'hsl(var(--gold))';   // what is booked, as on the calendar
const FREE = 'hsl(var(--muted-foreground) / 0.3)';
const DIM = 'hsl(var(--muted-foreground) / 0.4)';
const SLOT_LABELS: Record<CanonicalSlot, string> = { lunch: 'غداء ظهراً', afternoon: 'خطبة / طلبة عصراً', wedding: 'حفل زفاف مساءاً', full: 'اليوم كاملاً' };
const DAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const monthKey = (date: string) => {
  const d = parseISO(date);
  return `${LEVANTINE_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

/**
 * Charts are visual only, so screen readers skip them and read `summary` as a list instead.
 */
function ChartFrame({ summary, children }: { summary: string[]; children: ReactNode }) {
  return (
    <>
      <div aria-hidden="true">{children}</div>
      {summary.length > 0 && <ul className="sr-only">{summary.map(line => <li key={line}>{line}</li>)}</ul>}
    </>
  );
}

export default function StatsPage({ bookings }: { bookings: Booking[] }) {
  const active = useMemo(() => bookings.filter(b => b.status !== 'cancelled'), [bookings]);
  const today = startOfToday();

  const upcoming = active.filter(b => isAfter(parseISO(b.date), today)).length;
  const past = active.length - upcoming;

  // Bookings per month, in calendar order (yyyy-MM sorts the same way)
  const monthlyData = useMemo(() => {
    const counts: Record<string, number> = {};
    active.forEach(b => { const key = b.date.slice(0, 7); counts[key] = (counts[key] || 0) + 1; });
    return Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)).map(([key, count]) => ({ month: monthKey(`${key}-01`), count }));
  }, [active]);

  // Slot distribution, most popular first
  const slotData = useMemo(() => {
    const counts: Record<CanonicalSlot, number> = { lunch: 0, afternoon: 0, wedding: 0, full: 0 };
    active.forEach(b => { counts[normalizeSlot(b.time_slot)]++; });
    return (Object.keys(counts) as CanonicalSlot[])
      .filter(slot => counts[slot] > 0)
      .map(slot => ({ name: SLOT_LABELS[slot], value: counts[slot], slot }))
      .sort((a, b) => b.value - a.value);
  }, [active]);

  // Bookings per weekday
  const dayData = useMemo(() => {
    return DAY_NAMES.map((name, dow) => ({ name, count: active.filter(b => parseISO(b.date).getDay() === dow).length }));
  }, [active]);

  // Fridays and Saturdays still free or booked in the coming months, and the kinds of event held.
  const weekendData = useMemo(() => weekendAvailability(active, today), [active, today]);
  const typeData = useMemo(() => eventTypeCounts(active), [active]);
  const freeWeekendDays = weekendData.slice(0, 3).reduce((sum, m) => sum + m.free, 0);
  const busiest = useMemo(() => busiestMonth(active), [active]);

  const statCards = [
    { icon: CalendarDays, label: 'إجمالي الحجوزات', value: active.length },
    { icon: TrendingUp, label: 'المناسبات القادمة', value: upcoming },
    { icon: CheckCircle, label: 'المناسبات المنتهية', value: past },
    { icon: Clock, label: 'الوقت الأكثر حجزاً', value: slotData[0]?.name ?? '-' },
    { icon: CalendarCheck, label: 'جمعات وسبوت متاحة خلال 3 أشهر', value: freeWeekendDays },
    { icon: Flame, label: 'أكثر شهر ازدحاماً', value: busiest ? busiest.month : '-' },
  ];

  // Stryker disable BooleanLiteral,ObjectLiteral,ArrayDeclaration,UnaryOperator: chart settings and look, which jsdom cannot show (the screenshots do)
  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl sm:text-3xl text-foreground mb-1">الإحصائيات</h1>
        <p className="font-body text-muted-foreground text-sm">نظرة عامة على حجوزات قاعة آل سلهب</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-3 mb-8 min-[22rem]:grid-cols-2 sm:grid-cols-3">
        {statCards.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex min-w-0 items-center gap-3 p-4 rounded-xl border border-border/50 bg-card shadow-sm">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Icon size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-body text-muted-foreground leading-tight">{label}</p>
              <p className="font-heading font-bold text-lg leading-tight break-words text-foreground">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly chart */}
        <div className="bg-card border border-border/50 rounded-2xl p-5 shadow-sm">
          <h2 className="font-heading font-bold text-base text-foreground mb-4">الحجوزات حسب الشهر</h2>
          {monthlyData.length === 0 ? (
            <p className="text-sm font-body text-muted-foreground text-center py-10">لا توجد بيانات</p>
          ) : (
            <ChartFrame summary={monthlyData.map(d => `${d.month}: ${d.count}`)}>
            <BarChart data={monthlyData.map(d => ({ label: d.month, segments: [{ value: d.count, color: GOLD, title: `${d.count} حجز` }] }))} />
            </ChartFrame>
          )}
        </div>

        {/* How the time slots are shared */}
        <div className="bg-card border border-border/50 rounded-2xl p-5 shadow-sm">
          <h2 className="font-heading font-bold text-base text-foreground mb-4">توزيع أوقات الحجز</h2>
          {active.length === 0 ? (
            <p className="text-sm font-body text-muted-foreground text-center py-10">لا توجد بيانات</p>
          ) : (
            <>
              <ul className="space-y-3">
                {slotData.map((s) => {
                  const total = slotData.reduce((sum, e) => sum + e.value, 0);
                  const share = (s.value / total) * 100;
                  return (
                    <li key={s.slot}>
                      <div className="mb-1 flex items-center justify-between gap-2 font-body text-sm">
                        <span className="flex items-center gap-2 text-foreground">
                          {s.name}
                          <SlotBars slots={slotsTakenBy(s.slot)} bar="h-1 w-2.5" className="text-muted-foreground" />
                        </span>
                        <span className="text-muted-foreground">{s.value} ({share.toFixed(0)}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted">
                        <div className="h-full rounded-full bg-gold" style={{ width: `${share}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        {/* Weekends: the days families want most */}
        <div className="bg-card border border-border/50 rounded-2xl p-5 shadow-sm">
          <h2 className="font-heading font-bold text-base text-foreground mb-1">الجمعات والسبوت القادمة</h2>
          <p className="text-sm font-body text-muted-foreground mb-4">كم منها محجوز وكم ما زال متاحاً، شهراً بشهر</p>
          <ChartFrame summary={weekendData.map(d => `${d.month}: ${d.booked} محجوز، ${d.free} متاح`)}>
          <BarChart allLabels format={shortMonth} data={weekendData.map(d => ({ label: d.month, segments: [
              { value: d.booked, color: GOLD, title: `${d.booked} محجوز` },
              { value: d.free, color: FREE, title: `${d.free} متاح` },
            ] }))} />
          </ChartFrame>
          <div className="flex justify-center gap-5 mt-3 font-body text-sm text-foreground">
            <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-sm bg-gold" />محجوز</span>
            <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-sm bg-muted-foreground/30" />متاح</span>
          </div>
        </div>

        {/* Kinds of event */}
        <div className="bg-card border border-border/50 rounded-2xl p-5 shadow-sm">
          <h2 className="font-heading font-bold text-base text-foreground mb-4">أنواع المناسبات</h2>
          {typeData.length === 0 ? (
            <p className="text-sm font-body text-muted-foreground text-center py-10">لا توجد بيانات</p>
          ) : (
            <ChartFrame summary={typeData.map(d => `${d.type}: ${d.count}`)}>
            <BarChart data={typeData.map(d => ({ label: d.type, segments: [{ value: d.count, color: GOLD, title: `${d.count} مناسبة` }] }))} />
            </ChartFrame>
          )}
        </div>

        {/* Day of week */}
        <div className="bg-card border border-border/50 rounded-2xl p-5 shadow-sm lg:col-span-2">
          <h2 className="font-heading font-bold text-base text-foreground mb-4">الحجوزات حسب يوم الأسبوع</h2>
          {active.length === 0 ? (
            <p className="text-sm font-body text-muted-foreground text-center py-10">لا توجد بيانات</p>
          ) : (
            <ChartFrame summary={dayData.map(d => `${d.name}: ${d.count}`)}>
            <BarChart height={160} labelSize={12} allLabels data={dayData.map((d, i) => ({ label: d.name, segments: [
              { value: d.count, color: i === 5 || i === 6 ? GOLD : DIM, title: `${d.count} حجز` },
            ] }))} />
            </ChartFrame>
          )}
        </div>
      </div>
    </div>
  );
}