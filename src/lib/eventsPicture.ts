import { parseISO } from 'date-fns';
import { LEVANTINE_MONTHS } from '@/lib/levantineMonths';
import type { Booking } from '@/types';

export interface MonthGroup {
  /** "2026-12" */
  key: string;
  /** "كانون الأول 2026" */
  label: string;
  /** 1 to 12, shown large and faint behind the heading for anyone who does not know the month's name */
  month: number;
  events: Booking[];
}

/** Events in date order, gathered under their month (the picture shows one heading per month). */
export function groupByMonth(events: Booking[]): MonthGroup[] {
  const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));
  const groups: MonthGroup[] = [];
  for (const event of sorted) {
    const key = event.date.slice(0, 7);
    let group = groups[groups.length - 1];
    if (group?.key !== key) {
      const day = parseISO(event.date);
      group = { key, label: `${LEVANTINE_MONTHS[day.getMonth()]} ${day.getFullYear()}`, month: day.getMonth() + 1, events: [] };
      groups.push(group);
    }
    group.events.push(event);
  }
  return groups;
}
