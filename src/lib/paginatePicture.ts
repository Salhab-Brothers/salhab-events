import type { Booking } from '@/types';
import type { MonthGroup } from '@/lib/eventsPicture';

/** One month's heading and the events that sit under it on a page. */
export interface PageSection {
  key: string;
  label: string;
  month: number;
  /** True when the month began on an earlier page, so its heading is repeated. */
  continued: boolean;
  events: Booking[];
}

export interface PageHeights {
  /** A month heading. */
  heading: number;
  /** Space above a heading that is not the first thing on its page. */
  sectionGap: number;
  /** One event's row (it grows when the name needs two lines). */
  row: (event: Booking) => number;
}

/**
 * Fills pages from the top: each month's heading with its events, in date order. A heading is never left alone at the
 * foot of a page (it moves with its first event), and a month that runs on to the next page gets its heading again.
 * Always returns at least one page, so an empty list still has a page to say so on.
 */
export function paginate(groups: MonthGroup[], heights: PageHeights, budget: number): PageSection[][] {
  const pages: PageSection[][] = [[]];
  let used = 0;

  // A heading has space above it unless it is the first thing on its page.
  const gapAbove = (page: PageSection[]) => (page.length > 0 ? heights.sectionGap : 0);

  const open = (group: MonthGroup, continued: boolean): PageSection => {
    const page = pages[pages.length - 1]!;
    used += gapAbove(page) + heights.heading;
    const section: PageSection = { key: group.key, label: group.label, month: group.month, continued, events: [] };
    page.push(section);
    return section;
  };
  const newPage = () => { pages.push([]); used = 0; };

  for (const group of groups) {
    let section: PageSection | null = null;
    for (const event of group.events) {
      const rowHeight = heights.row(event);
      if (!section) {
        const page = pages[pages.length - 1]!;
        if (page.length > 0 && used + gapAbove(page) + heights.heading + rowHeight > budget) newPage();
        section = open(group, false);
      } else if (used + rowHeight > budget) {
        newPage();
        section = open(group, true);
      }
      section.events.push(event);
      used += rowHeight;
    }
  }
  return pages;
}
