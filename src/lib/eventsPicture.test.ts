import { describe, it, expect } from 'vitest';
import { groupByMonth } from './eventsPicture';
import { makeBooking } from '@/test/factories';

describe('groupByMonth', () => {
  it('has no groups for no events', () => {
    expect(groupByMonth([])).toEqual([]);
  });

  it('puts events in date order under one heading per month, named like the rest of the app', () => {
    const groups = groupByMonth([
      makeBooking({ id: 'c', date: '2027-01-03' }),
      makeBooking({ id: 'a', date: '2026-12-20' }),
      makeBooking({ id: 'b', date: '2026-12-05' }),
      makeBooking({ id: 'd', date: '2027-02-14' }),
    ]);
    expect(groups.map(g => [g.key, g.label, g.month, g.events.map(e => e.id)])).toEqual([
      ['2026-12', 'كانون الأول 2026', 12, ['b', 'a']],
      ['2027-01', 'كانون الثاني 2027', 1, ['c']],
      ['2027-02', 'شباط 2027', 2, ['d']],
    ]);
  });

  it('keeps the same month of another year apart, and events on one day in the order given', () => {
    const groups = groupByMonth([
      makeBooking({ id: 'y2', date: '2027-06-01' }),
      makeBooking({ id: 'y1', date: '2026-06-01' }),
      makeBooking({ id: 'x1', date: '2026-06-09', time_slot: 'lunch' }),
      makeBooking({ id: 'x2', date: '2026-06-09', time_slot: 'wedding' }),
    ]);
    expect(groups.map(g => g.key)).toEqual(['2026-06', '2027-06']);
    expect(groups[0]!.events.map(e => e.id)).toEqual(['y1', 'x1', 'x2']);
  });

  it('does not change the list it is given', () => {
    const input = [makeBooking({ id: 'b', date: '2026-12-05' }), makeBooking({ id: 'a', date: '2026-12-01' })];
    groupByMonth(input);
    expect(input.map(e => e.id)).toEqual(['b', 'a']);
  });
});
