import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import EventsTable from './EventsTable';
import { PICTURE_WIDTH } from './EventsPicture';
import { makeBooking } from '@/test/factories';
import { PAPER, paint } from '@/lib/paper';

const events = [
  makeBooking({ id: 'b', date: '2027-01-03', event_name: 'كامل الأحد', time_slot: 'full' }),                      // a Sunday
  makeBooking({ id: 'a', date: '2026-12-04', event_name: 'غداء الجمعة', time_slot: 'lunch', book_diwan: true }),   // a Friday
  makeBooking({ id: 'c', date: '2026-12-07', event_name: 'عصر الإثنين', time_slot: 'afternoon' }),                 // a Monday
];

const row = (title: string) => screen.getByText(title).closest('[data-event-row]') as HTMLElement;

describe('EventsTable', () => {
  it('is the same width as the other picture, and says what it lists and when it was made', () => {
    const { container } = render(<EventsTable upcoming={events} created="الخميس 3 كانون الأول 2026" />);
    expect((container.firstElementChild as HTMLElement).style.width).toBe(`${PICTURE_WIDTH}px`);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('أفراح آل سلهب');
    expect(screen.getByText('المناسبات القادمة')).toBeInTheDocument();
    expect(screen.getByText('الخميس 3 كانون الأول 2026')).toBeInTheDocument();
    expect(screen.getByText('مناسبات آل سلهب')).toBeInTheDocument();
    expect(screen.queryByText(/قاعة|نظام حجوزات/)).toBeNull();
  });

  it('has the three columns named, and one line to an event, in date order', () => {
    const { container } = render(<EventsTable upcoming={events} created="x" />);
    for (const label of ['التاريخ', 'المناسبة', 'الوقت']) expect(screen.getByText(label)).toBeInTheDocument();
    const rows = [...container.querySelectorAll('[data-event-row]')];
    expect(rows.map(r => r.getAttribute('data-event-row'))).toEqual(['a', 'c', 'b']);
  });

  it('writes the date in numbers, day first, with the weekday above it, and tints Friday and Saturday', () => {
    render(<EventsTable upcoming={events} created="x" />);
    expect(within(row('غداء الجمعة')).getByText('04/12/2026')).toBeInTheDocument();
    expect(within(row('عصر الإثنين')).getByText('07/12/2026')).toBeInTheDocument();
    expect(within(row('كامل الأحد')).getByText('03/01/2027')).toBeInTheDocument();
    expect(within(row('غداء الجمعة')).getByText('الجمعة').style.color).toBe(paint(PAPER.primary));
    expect(within(row('عصر الإثنين')).getByText('الإثنين').style.color).toBe(paint(PAPER.mutedForeground));
  });

  it('writes the time of day and draws the three bars, the taken ones solid', () => {
    render(<EventsTable upcoming={events} created="x" />);
    const bars = (title: string) => [...row(title).querySelectorAll('[data-slot]')].map(b => `${b.getAttribute('data-slot')}:${b.getAttribute('data-open')}`);
    expect(within(row('غداء الجمعة')).getByText('ظهراً')).toBeInTheDocument();
    expect(bars('غداء الجمعة')).toEqual(['lunch:false', 'afternoon:true', 'wedding:true']);
    expect(within(row('عصر الإثنين')).getByText('عصراً')).toBeInTheDocument();
    expect(bars('عصر الإثنين')).toEqual(['lunch:true', 'afternoon:false', 'wedding:true']);
    expect(within(row('كامل الأحد')).getByText('اليوم كاملاً')).toBeInTheDocument();
    expect(bars('كامل الأحد')).toEqual(['lunch:false', 'afternoon:false', 'wedding:false']);
  });

  it('marks only the events that booked the diwan', () => {
    render(<EventsTable upcoming={events} created="x" />);
    expect(screen.getAllByText('الديوان')).toHaveLength(1);
    expect(within(row('غداء الجمعة')).getByText('الديوان')).toBeInTheDocument();
  });

  it('shades every other row, so that a long list is easy to follow across', () => {
    render(<EventsTable upcoming={events} created="x" />);
    const shade = (title: string) => row(title).style.backgroundColor;
    expect(shade('غداء الجمعة')).toBe('transparent');
    expect(shade('عصر الإثنين')).not.toBe('transparent');
    expect(shade('كامل الأحد')).toBe('transparent');
  });

  it('does not change the list it is given', () => {
    const input = [...events];
    render(<EventsTable upcoming={input} created="x" />);
    expect(input.map(e => e.id)).toEqual(['b', 'a', 'c']);
  });

  it('says there is nothing coming when the list is empty, with no column names', () => {
    render(<EventsTable upcoming={[]} created="x" />);
    expect(screen.getByText('لا توجد مناسبات قادمة')).toBeInTheDocument();
    expect(screen.queryByText('التاريخ')).toBeNull();
  });
});
