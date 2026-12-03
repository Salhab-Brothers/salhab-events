import { describe, it, expect } from 'vitest';
import {
  LEVANTINE_MONTHS, LEVANTINE_MONTHS_SHORT,
  formatMonthYear, formatFullDate, formatFullDateStr, formatMonthYearStr, formatDayMonthYear, formatNumericDate,
} from './levantineMonths';

describe('levantineMonths', () => {
  it('has twelve months and a matching short list', () => {
    expect(LEVANTINE_MONTHS).toHaveLength(12);
    expect(LEVANTINE_MONTHS_SHORT).toEqual(LEVANTINE_MONTHS);
  });

  it('formats a Date as month and year', () => {
    expect(formatMonthYear(new Date(2026, 4, 5))).toBe('أيار 2026');
  });

  it('accepts a non-Date value for month and year', () => {
    expect(formatMonthYear('2026-01-15T12:00:00')).toBe('كانون الثاني 2026');
  });

  it('formats a full date with weekday', () => {
    expect(formatFullDate(new Date(2026, 4, 1))).toBe('الجمعة 1 أيار 2026');
  });

  it('accepts a non-Date value for the full date', () => {
    expect(formatFullDate('2026-05-03T12:00:00')).toBe('الأحد 3 أيار 2026');
  });

  it('formats a yyyy-MM-dd string without timezone shift', () => {
    expect(formatFullDateStr('2026-12-31')).toBe('الخميس 31 كانون الأول 2026');
  });

  it('formats yyyy-MM and yyyy-MM-dd strings as month and year', () => {
    expect(formatMonthYearStr('2026-08')).toBe('آب 2026');
    expect(formatMonthYearStr('2027-03-09')).toBe('آذار 2027');
  });
});

describe('the way a date is written', () => {
  it('is the day, the month name and the year, with no month number and no commas', () => {
    expect(formatDayMonthYear(new Date(2026, 11, 4))).toBe('4 كانون الأول 2026');
    expect(formatFullDate(new Date(2026, 11, 4))).toBe('الجمعة 4 كانون الأول 2026');
    expect(formatMonthYear(new Date(2026, 11, 4))).toBe('كانون الأول 2026');
    for (const text of [formatFullDate(new Date(2026, 0, 9)), formatMonthYear(new Date(2026, 0, 9)), formatDayMonthYear(new Date(2026, 0, 9))]) {
      expect(text).not.toMatch(/[،,/]/);
    }
  });
  it('accepts a timestamp for the day and month', () => {
    expect(formatDayMonthYear('2026-05-03T12:00:00')).toBe('3 أيار 2026');
  });
});

describe('formatNumericDate', () => {
  it('writes the day, the month and the year in that order, with two digits for the day and the month', () => {
    expect(formatNumericDate(new Date(2026, 11, 4))).toBe('04/12/2026');
    expect(formatNumericDate(new Date(2027, 0, 9))).toBe('09/01/2027');
    expect(formatNumericDate(new Date(2027, 9, 23))).toBe('23/10/2027');
  });
  it('accepts a timestamp', () => {
    expect(formatNumericDate('2026-05-03T12:00:00')).toBe('03/05/2026');
  });
});

describe('weekday names', () => {
  it('names every day of the week in a full date', () => {
    const names = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    names.forEach((name, i) => expect(formatFullDate(new Date(2026, 5, 21 + i))).toMatch(new RegExp(`^${name} `)));   // 21 June 2026 is a Sunday
  });
});
