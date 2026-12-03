import { parseISO } from 'date-fns';

/**
 * Levantine (Syriac) Arabic month names.
 * Index 0 = January, Index 11 = December.
 */
export const LEVANTINE_MONTHS = [
  'كانون الثاني',
  'شباط',
  'آذار',
  'نيسان',
  'أيار',
  'حزيران',
  'تموز',
  'آب',
  'أيلول',
  'تشرين الأول',
  'تشرين الثاني',
  'كانون الأول',
];

/** Short names (same, kept for compatibility) */
export const LEVANTINE_MONTHS_SHORT = [
  'كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران',
  'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول',
];

const WEEKDAY_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

// Dates are written the way a Palestinian news site writes them: the day, the month's name and the year, with
// nothing added. A month number after the name ("12 / 2026") was read as a day, and right-to-left text scrambled it.

/**
 * Format a Date object as "أيار 2026"
 */
export function formatMonthYear(date: Date | string | number) {
  const d = date instanceof Date ? date : new Date(date);
  return `${LEVANTINE_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Format a Date object as "الجمعة 1 أيار 2026"
 */
export function formatFullDate(date: Date | string | number) {
  const d = date instanceof Date ? date : new Date(date);
  return `${WEEKDAY_AR[d.getDay()]} ${formatDayMonthYear(d)}`;
}

/**
 * Format a Date object as "1 أيار 2026" (no weekday)
 */
export function formatDayMonthYear(date: Date | string | number) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getDate()} ${LEVANTINE_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Format a Date object as "01/05/2026" (day, month, year; the order everyone here reads)
 */
export function formatNumericDate(date: Date | string | number) {
  const d = date instanceof Date ? date : new Date(date);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/**
 * Format a date string "yyyy-MM-dd" as "الجمعة 1 أيار 2026"
 */
export function formatFullDateStr(dateStr: string) {
  // parseISO reads a date-only string as a local date, so the UTC offset cannot shift the day
  return formatFullDate(parseISO(dateStr));
}

/**
 * Format a date string "yyyy-MM" or "yyyy-MM-dd" as "أيار 2026"
 */
export function formatMonthYearStr(dateStr: string) {
  return formatMonthYear(parseISO(dateStr));
}