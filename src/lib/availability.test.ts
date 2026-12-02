import { describe, it, expect } from 'vitest';
import { freeSlots, isSlotFree, nextFreeDays, nextFreeWeekend, daySlots, dayState } from './availability';
import { makeBooking } from '@/test/factories';
import type { TimeSlot } from '@/types';
import { addDays, format } from 'date-fns';

const day = '2026-06-20';   // a Saturday
describe('availability', () => {
  it('lists the slots still open on a day', () => {
    const b = [makeBooking({ date: day, time_slot: 'lunch' })];
    expect(freeSlots(b, day).map(s => s.value)).toEqual(['afternoon', 'wedding']);
    expect(freeSlots(b, '2026-06-21')).toHaveLength(4);
  });
  it('closes everything for a whole-day booking, but ignores cancelled ones', () => {
    expect(freeSlots([makeBooking({ date: day, time_slot: 'full' })], day)).toEqual([]);
    expect(isSlotFree([makeBooking({ date: day, time_slot: 'full', status: 'cancelled' })], day, 'lunch')).toBe(true);
    expect(isSlotFree([makeBooking({ date: day, time_slot: 'wedding' })], day, 'wedding')).toBe(false);
  });
  it('finds the next free days after a date, skipping booked ones', () => {
    const b = [makeBooking({ date: '2026-06-21' })];
    expect(nextFreeDays(b, day, 2)).toEqual(['2026-06-22', '2026-06-23']);
  });
  it('can look at Fridays and Saturdays only', () => {
    expect(nextFreeDays([], '2026-06-20', 2, true)).toEqual(['2026-06-26', '2026-06-27']);
  });
  it('gives up after a year', () => {
    const b = Array.from({ length: 400 }, (_, i) => makeBooking({ id: `${i}`, date: new Date(Date.UTC(2026, 5, 20 + i)).toISOString().slice(0, 10) }));
    expect(nextFreeDays(b, day, 1)).toEqual([]);
  });
  it('finds the nearest free Friday or Saturday, today included', () => {
    expect(nextFreeWeekend([], new Date(2026, 5, 20))).toBe(day);
    const b = [makeBooking({ date: day })];
    expect(nextFreeWeekend(b, new Date(2026, 5, 20))).toBe('2026-06-26');
    expect(nextFreeWeekend(b, new Date(2026, 5, 17))).toBe('2026-06-19');
  });
  it('returns null when a year has no free weekend', () => {
    const b = Array.from({ length: 400 }, (_, i) => makeBooking({ id: `${i}`, date: new Date(Date.UTC(2026, 5, 17 + i)).toISOString().slice(0, 10) }));
    expect(nextFreeWeekend(b, new Date(2026, 5, 17))).toBeNull();
  });
});

describe('nextFreeDays reach and input', () => {
  const from = new Date(2026, 0, 1);
  const booked = (n: number) => Array.from({ length: n }, (_, i) =>
    makeBooking({ id: `d${i}`, date: format(addDays(from, i + 1), 'yyyy-MM-dd') }));
  it('looks a full year ahead: day 365 counts, day 366 does not', () => {
    expect(nextFreeDays(booked(364), from, 1)).toEqual([format(addDays(from, 365), 'yyyy-MM-dd')]);
    expect(nextFreeDays(booked(365), from, 1)).toEqual([]);
  });
  it('accepts the start as a Date or as an ISO date string', () => {
    expect(nextFreeDays([], '20260101', 2)).toEqual(['2026-01-02', '2026-01-03']);
    expect(nextFreeDays([], from, 2)).toEqual(['2026-01-02', '2026-01-03']);
  });
});

describe('daySlots and dayState', () => {
  const on = (...slots: TimeSlot[]) =>
    daySlots(slots.map((time_slot, i) => makeBooking({ id: `d${i}`, date: day, time_slot })), day);

  it('lists the three time-of-day slots in order, each open or taken', () => {
    expect(on('wedding').map(s => [s.value, s.open])).toEqual([['lunch', true], ['afternoon', true], ['wedding', false]]);
    expect(on('wedding')[0]!.label).toBe('ظهراً');
  });
  it('closes every slot for a whole-day booking, and ignores cancelled bookings and other days', () => {
    expect(on('full').every(s => !s.open)).toBe(true);
    expect(daySlots([makeBooking({ date: day, time_slot: 'full', status: 'cancelled' })], day).every(s => s.open)).toBe(true);
    expect(daySlots([makeBooking({ date: '2026-06-21', time_slot: 'full' })], day).every(s => s.open)).toBe(true);
  });
  it('is free with nothing taken, full with everything taken, partial in between', () => {
    expect(dayState(on())).toBe('free');
    expect(dayState(on('lunch'))).toBe('partial');
    expect(dayState(on('lunch', 'afternoon'))).toBe('partial');
    expect(dayState(on('lunch', 'afternoon', 'wedding'))).toBe('full');
    expect(dayState(on('full'))).toBe('full');
    expect(dayState([])).toBe('free');
  });
});

