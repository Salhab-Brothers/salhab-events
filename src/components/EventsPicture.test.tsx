import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import EventsPicture, { PICTURE_WIDTH, PICTURE_HEIGHT } from './EventsPicture';
import { makeBooking } from '@/test/factories';
import { PAPER, paint } from '@/lib/paper';

const events = [
  makeBooking({ id: 'a', date: '2026-12-04', event_name: 'غداء الجمعة', time_slot: 'lunch', book_diwan: true }),   // a Friday
  makeBooking({ id: 'b', date: '2026-12-07', event_name: 'عصر الإثنين', time_slot: 'afternoon' }),                 // a Monday
  makeBooking({ id: 'c', date: '2027-01-03', event_name: 'كامل الأحد', time_slot: 'full' }),                       // a Sunday
];

afterEach(() => vi.restoreAllMocks());

describe('EventsPicture', () => {
  it('is a phone-shaped page, 1080 x 1350, and says what it lists and when it was made', () => {
    const { container } = render(<EventsPicture upcoming={events} created="الخميس 3 كانون الأول 2026" />);
    const page = container.querySelector<HTMLElement>('[data-picture-page]')!;
    expect([page.style.width, page.style.height]).toEqual([`${PICTURE_WIDTH}px`, `${PICTURE_HEIGHT}px`]);
    expect(PICTURE_WIDTH / PICTURE_HEIGHT).toBeCloseTo(4 / 5);   // WhatsApp keeps a page this shape at its size
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('أفراح آل سلهب');
    expect(screen.getByText('المناسبات القادمة')).toBeInTheDocument();
    expect(screen.getByText('الخميس 3 كانون الأول 2026')).toBeInTheDocument();
    expect(screen.getByText('مناسبات آل سلهب')).toBeInTheDocument();
  });

  it('has one heading per month, with the events under it in date order', () => {
    render(<EventsPicture upcoming={[events[2]!, events[0]!, events[1]!]} created="x" />);
    const headings = screen.getAllByRole('heading', { level: 2 });
    expect(headings.map(h => h.textContent)).toEqual(['كانون الأول 2026', 'كانون الثاني 2027']);
    const december = headings[0]!.closest('section')!;
    expect(within(december).getByText('غداء الجمعة')).toBeInTheDocument();
    expect(within(december).getByText('عصر الإثنين')).toBeInTheDocument();
    expect(within(december).queryByText('كامل الأحد')).toBeNull();
    expect(within(headings[1]!.closest('section')!).getByText('كامل الأحد')).toBeInTheDocument();
  });

  it('puts the number of the month large and faint behind each month heading, out of the reading order', () => {
    const { container } = render(<EventsPicture upcoming={events} created="x" />);
    const numbers = [...container.querySelectorAll('[data-month-number]')];
    expect(numbers.map(n => n.textContent)).toEqual(['12', '1']);
    for (const n of numbers) expect(n).toHaveAttribute('aria-hidden', 'true');
  });

  it('names the month in every row, so that no row depends on the heading', () => {
    render(<EventsPicture upcoming={events} created="x" />);
    const row = (title: string) => screen.getByText(title).closest('div[style*="border-bottom"]') as HTMLElement;
    expect(within(row('غداء الجمعة')).getByText('كانون الأول')).toBeInTheDocument();
    expect(within(row('عصر الإثنين')).getByText('كانون الأول')).toBeInTheDocument();
    expect(within(row('كامل الأحد')).getByText('كانون الثاني')).toBeInTheDocument();
  });

  it('shows the weekday and the day of the month, and tints Friday and Saturday', () => {
    render(<EventsPicture upcoming={events} created="x" />);
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('الجمعة').style.color).toBe(paint(PAPER.primary));
    expect(screen.getByText('الإثنين').style.color).toBe(paint(PAPER.mutedForeground));
    expect(screen.getByText('الأحد').style.color).toBe(paint(PAPER.mutedForeground));
  });

  it('writes the time of day and draws the three bars, the taken ones solid', () => {
    const { container } = render(<EventsPicture upcoming={events} created="x" />);
    expect(screen.getByText('ظهراً')).toBeInTheDocument();
    expect(screen.getByText('عصراً')).toBeInTheDocument();
    expect(screen.getByText('اليوم كاملاً')).toBeInTheDocument();
    const bars = [...container.querySelectorAll('[data-slot]')].map(b => `${b.getAttribute('data-slot')}:${b.getAttribute('data-open')}`);
    expect(bars).toEqual([
      'lunch:false', 'afternoon:true', 'wedding:true',
      'lunch:true', 'afternoon:false', 'wedding:true',
      'lunch:false', 'afternoon:false', 'wedding:false',
    ]);
  });

  it('marks only the events that booked the diwan', () => {
    render(<EventsPicture upcoming={events} created="x" />);
    expect(screen.getAllByText('الديوان')).toHaveLength(1);
    expect(within(screen.getByText('غداء الجمعة').parentElement!).getByText('الديوان')).toBeInTheDocument();
  });

  it('says there is nothing coming when the list is empty, with no month heading', () => {
    render(<EventsPicture upcoming={[]} created="x" />);
    expect(screen.getByText('لا توجد مناسبات قادمة')).toBeInTheDocument();
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
  });

  describe('over several pages', () => {
    // Make every row 400 tall, so that about two fit on a page.
    const tall = () => vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.hasAttribute('data-event-row') ? 400 : 0;
    });
    const many = Array.from({ length: 5 }, (_, i) => makeBooking({ id: `e${i}`, date: `2026-12-${10 + i}`, event_name: `مناسبة ${i}` }));

    it('puts the events on as many pages as they need, each event once and in order, and says which page it is', () => {
      tall();
      const { container } = render(<EventsPicture upcoming={many} created="x" />);
      const pages = [...container.querySelectorAll('[data-picture-page]')];
      expect(pages.length).toBeGreaterThan(1);
      const names = pages.flatMap(p => [...p.querySelectorAll('[data-event-row]')].map(r => r.textContent));
      expect(names.map(n => n!.match(/مناسبة \d/)![0])).toEqual(many.map(e => e.event_name));
      pages.forEach((page, i) => expect(page).toHaveTextContent(`صفحة ${i + 1} من ${pages.length}`));
    });

    it('repeats the month heading, marked as continued, where a month runs on to the next page', () => {
      tall();
      render(<EventsPicture upcoming={many} created="x" />);
      const headings = screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent);
      expect(headings[0]).toBe('كانون الأول 2026');
      expect(headings.slice(1).every(h => h === 'كانون الأول 2026(تابع)')).toBe(true);
    });

    it('tells the page how many pages there are', () => {
      tall();
      const counts: number[] = [];
      const { container } = render(<EventsPicture upcoming={many} created="x" onPages={n => counts.push(n)} />);
      expect(counts[counts.length - 1]).toBe(container.querySelectorAll('[data-picture-page]').length);
    });

    it('has no page number when everything fits on one page', () => {
      const { container } = render(<EventsPicture upcoming={events} created="x" />);
      expect(container.querySelectorAll('[data-picture-page]')).toHaveLength(1);
      expect(container.textContent).not.toContain('صفحة');
    });
  });
});
