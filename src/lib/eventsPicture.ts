import { parseISO } from 'date-fns';
import { LEVANTINE_MONTHS } from '@/lib/levantineMonths';
import type { Booking } from '@/types';

export interface MonthGroup {
  /** "2026-12" */
  key: string;
  /** "كانون الأول 2026" */
  label: string;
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
      group = { key, label: `${LEVANTINE_MONTHS[day.getMonth()]} ${day.getFullYear()}`, events: [] };
      groups.push(group);
    }
    group.events.push(event);
  }
  return groups;
}
