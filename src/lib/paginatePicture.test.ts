import { describe, it, expect } from 'vitest';
import { paginate, type PageHeights } from './paginatePicture';
import { groupByMonth } from './eventsPicture';
import { makeBooking } from '@/test/factories';

const heights = (row = 100, extra: Record<string, number> = {}): PageHeights => ({ heading: 60, sectionGap: 20, row: e => extra[e.id] ?? row });
const ev = (id: string, date: string) => makeBooking({ id, date });
const ids = (pages: ReturnType<typeof paginate>) => pages.map(p => p.map(s => `${s.key}${s.continued ? '+' : ''}:${s.events.map(e => e.id).join(',')}`));

describe('paginate', () => {
  it('still gives one page when there is nothing to list', () => {
    expect(paginate([], heights(), 1000)).toEqual([[]]);
  });

  it('keeps everything on one page when it fits, a heading per month', () => {
    const groups = groupByMonth([ev('a', '2026-12-05'), ev('b', '2026-12-09'), ev('c', '2027-01-03')]);
    // 60 + 100 + 100, then a 20 gap + 60 + 100 = 440
    expect(ids(paginate(groups, heights(), 440))).toEqual([['2026-12:a,b', '2027-01:c']]);
  });

  it('starts a new page when the next row would not fit, and repeats the month heading on it', () => {
    const groups = groupByMonth([ev('a', '2026-12-05'), ev('b', '2026-12-09'), ev('c', '2026-12-12')]);
    expect(ids(paginate(groups, heights(), 270))).toEqual([['2026-12:a,b'], ['2026-12+:c']]);
  });

  it('counts the row that exactly fills the page, and no more', () => {
    const groups = groupByMonth([ev('a', '2026-12-05'), ev('b', '2026-12-09')]);
    expect(ids(paginate(groups, heights(), 260))).toEqual([['2026-12:a,b']]);   // 60 + 100 + 100
    expect(ids(paginate(groups, heights(), 259))).toEqual([['2026-12:a'], ['2026-12+:b']]);
  });

  it('never leaves a heading alone at the foot of a page: it moves with its first event', () => {
    const groups = groupByMonth([ev('a', '2026-12-05'), ev('b', '2027-01-03')]);
    // page 1 holds 60 + 100 = 160; the next month needs 20 + 60 + 100 more, which does not fit in 250
    expect(ids(paginate(groups, heights(), 250))).toEqual([['2026-12:a'], ['2027-01:b']]);
  });

  it('adds the gap only between months on one page, not at the top of a page', () => {
    const groups = groupByMonth([ev('a', '2026-12-05'), ev('b', '2027-01-03')]);
    expect(ids(paginate(groups, heights(), 340))).toEqual([['2026-12:a', '2027-01:b']]);   // 160 + 20 + 160
    expect(ids(paginate(groups, heights(), 339))).toEqual([['2026-12:a'], ['2027-01:b']]);
  });

  it('keeps counting the gap above a heading once it is placed, so that later rows are judged against the real height', () => {
    const groups = groupByMonth([ev('a', '2026-12-05'), ev('b', '2027-01-03'), ev('c', '2027-01-04')]);
    // 160 + (20 + 60 + 100) = 340 used; a row of 100 more makes 440
    expect(ids(paginate(groups, heights(), 440))).toEqual([['2026-12:a', '2027-01:b,c']]);
    expect(ids(paginate(groups, heights(), 439))).toEqual([['2026-12:a', '2027-01:b'], ['2027-01+:c']]);
  });

  it('does not start with an empty page when the very first row is taller than a page', () => {
    const groups = groupByMonth([ev('huge', '2026-12-05'), ev('b', '2026-12-09')]);
    expect(ids(paginate(groups, heights(100, { huge: 5000 }), 300))).toEqual([['2026-12:huge'], ['2026-12+:b']]);
  });

  it('uses each row\'s own height, since a long name takes two lines', () => {
    const groups = groupByMonth([ev('a', '2026-12-05'), ev('tall', '2026-12-09'), ev('c', '2026-12-12')]);
    expect(ids(paginate(groups, heights(100, { tall: 190 }), 360))).toEqual([['2026-12:a,tall'], ['2026-12+:c']]);   // 60 + 100 + 190 = 350, then 100 more is 450
  });

  it('puts a row taller than a whole page on a page of its own rather than looping', () => {
    const groups = groupByMonth([ev('a', '2026-12-05'), ev('huge', '2026-12-09')]);
    const pages = paginate(groups, heights(100, { huge: 5000 }), 300);
    expect(ids(pages)).toEqual([['2026-12:a'], ['2026-12+:huge']]);
  });

  it('keeps the page and event order of the input, and every event exactly once', () => {
    const rows = Array.from({ length: 12 }, (_, i) => ev(`e${i}`, `2026-12-${String(i + 1).padStart(2, '0')}`));
    const pages = paginate(groupByMonth(rows), heights(), 400);
    expect(pages.flat().flatMap(s => s.events.map(e => e.id))).toEqual(rows.map(r => r.id));
    for (const page of pages) expect(page.length).toBeGreaterThan(0);
  });
});
