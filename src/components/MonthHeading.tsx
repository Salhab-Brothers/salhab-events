import { formatMonthYear } from '@/lib/levantineMonths';

/**
 * A month's heading, "كانون الأول 2026", with the month's number (12) large and faint behind it. The name is what is read;
 * the number is there for whoever does not know the Levantine names. It is decoration, so it is drawn by the stylesheet from
 * a data attribute (not written as text, which an accessibility checker would hold to the contrast rules of real text)
 * and is hidden from screen readers.
 * Place it first inside a container that is `relative isolate`, so the number can sit behind the heading.
 */
export default function MonthHeading({ month, className = '' }: { month: Date; className?: string }) {
  return (
    <>
      <span
        aria-hidden="true"
        data-month-number={month.getMonth() + 1}
        className="pointer-events-none absolute -top-3 start-1 -z-10 select-none text-6xl font-extrabold leading-none text-gold/15 before:content-[attr(data-month-number)]"
      />
      <h3 className={`mb-3 text-center ${className}`}>{formatMonthYear(month)}</h3>
    </>
  );
}
