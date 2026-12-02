import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@/test/user';
import EventsPage from './EventsPage';
import { makeBooking } from '@/test/factories';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 5, 15));
});
afterEach(() => vi.useRealTimers());

const bookings = [
  makeBooking({ id: '1', date: '2026-06-20', event_name: 'زفاف سامي', person_name: 'سامي', time_slot: 'wedding', book_diwan: true }),
  makeBooking({ id: '2', date: '2026-06-21', event_name: 'خطوبة ليلى', person_name: 'ليلى', time_slot: 'afternoon', status: 'pending' }),
  makeBooking({ id: '3', date: '2026-07-04', event_name: 'طلبة نور', person_name: 'نور', time_slot: 'morning' }),
  makeBooking({ id: '4', date: '2026-07-05', event_name: 'غداء عائلي', person_name: 'فؤاد', time_slot: 'lunch' }),
  makeBooking({ id: '5', date: '2026-07-06', event_name: 'تجمع', person_name: 'هند', time_slot: 'full', status: 'cancelled' }),
  makeBooking({ id: '6', date: '2026-07-07', event_name: 'حفل قديم الاسم', person_name: 'ماجد', time_slot: 'evening' }),
  makeBooking({ id: '7', date: '2026-05-01', event_name: 'زفاف ماضٍ', person_name: 'ماضي', time_slot: 'wedding' }),
  makeBooking({ id: '8', date: '2026-05-02', event_name: 'ملغى ماضٍ', status: 'cancelled' }),
];

const titles = () => [...document.querySelectorAll('h3')].map((h) => h.textContent);
const pill = (name: string) => screen.getByRole('button', { name });

describe('EventsPage', () => {
  it('shows upcoming events by default, oldest first, with counts', () => {
    render(<EventsPage bookings={bookings} />);
    expect(titles()).toEqual(['زفاف سامي', 'خطوبة ليلى', 'طلبة نور', 'غداء عائلي', 'تجمع', 'حفل قديم الاسم']);
    expect(screen.getByText(/عرض/).textContent).toContain('6');
    expect(screen.getAllByText('مؤكد', { selector: 'span.rounded-full' }).length).toBeGreaterThan(0);
    expect(screen.getByText('معلّق', { selector: 'span.rounded-full' })).toBeInTheDocument();
    expect(screen.getByText('الديوان')).toBeInTheDocument();
  });

  it('can show past events, counting only non-cancelled ones', async () => {
    render(<EventsPage bookings={bookings} />);
    await userEvent.click(screen.getByLabelText(/إظهار المناسبات الماضية \(1\)/));
    expect(titles()).toContain('زفاف ماضٍ');
    expect(titles()).toContain('ملغى ماضٍ');
  });

  it('hides the past toggle when there are no past events', () => {
    render(<EventsPage bookings={[bookings[0]!]} />);
    expect(screen.queryByText(/إظهار المناسبات الماضية/)).toBeNull();
  });

  it('searches by event name, person and date', async () => {
    render(<EventsPage bookings={bookings} />);
    const box = screen.getByPlaceholderText(/ابحث/);
    await userEvent.type(box, 'ليلى');
    expect(titles()).toEqual(['خطوبة ليلى']);
    await userEvent.clear(box);
    await userEvent.type(box, 'فؤاد');
    expect(titles()).toEqual(['غداء عائلي']);
    await userEvent.clear(box);
    await userEvent.type(box, '2026-07-04');
    expect(titles()).toEqual(['طلبة نور']);
  });

  it.each([
    ['زفاف', ['زفاف سامي']],
    ['خطوبة', ['خطوبة ليلى']],
    ['طلبة', ['طلبة نور']],
    ['غداء', ['غداء عائلي']],
    ['أخرى', ['تجمع', 'حفل قديم الاسم']],
  ])('filters by event type %s', async (type, expected) => {
    render(<EventsPage bookings={bookings} />);
    await userEvent.click(pill(type));
    expect(titles()).toEqual(expected);
  });

  it('treats "طلب" and "خطبة" wording as the right type', async () => {
    render(<EventsPage bookings={[
      makeBooking({ id: 'a', date: '2026-07-01', event_name: 'خطبة هدى' }),
      makeBooking({ id: 'b', date: '2026-07-02', event_name: 'طلب يد' }),
    ]} />);
    await userEvent.click(pill('خطوبة'));
    expect(titles()).toEqual(['خطبة هدى']);
    await userEvent.click(pill('طلبة'));
    expect(titles()).toEqual(['طلب يد']);
  });

  it('filters by time slot including legacy names', async () => {
    render(<EventsPage bookings={bookings} />);
    await userEvent.click(pill('ظهراً'));
    expect(titles()).toEqual(['طلبة نور', 'غداء عائلي']); // morning + lunch
    await userEvent.click(pill('مساءً'));
    expect(titles()).toEqual(['زفاف سامي', 'حفل قديم الاسم']); // wedding + evening
    await userEvent.click(pill('عصراً'));
    expect(titles()).toEqual(['خطوبة ليلى']);
    await userEvent.click(pill('اليوم كاملاً'));
    expect(titles()).toEqual(['تجمع']);
  });

  it('filters by the diwan flag', async () => {
    render(<EventsPage bookings={bookings} />);
    await userEvent.click(screen.getByLabelText('الديوان فقط'));
    expect(titles()).toEqual(['زفاف سامي']);
  });

  it('filters by month and status through the selects', async () => {
    render(<EventsPage bookings={bookings} />);
    const [monthSelect, statusSelect] = screen.getAllByRole('combobox') as [HTMLElement, HTMLElement];
    await userEvent.click(monthSelect);
    await userEvent.click(await screen.findByRole('option', { name: /تموز/ }));
    expect(titles()).toEqual(['طلبة نور', 'غداء عائلي', 'تجمع', 'حفل قديم الاسم']);
    await userEvent.click(statusSelect);
    await userEvent.click(await screen.findByRole('option', { name: 'ملغي' }));
    expect(titles()).toEqual(['تجمع']);
  });

  it('shows an empty state and clears every filter at once', async () => {
    render(<EventsPage bookings={bookings} />);
    await userEvent.type(screen.getByPlaceholderText(/ابحث/), 'لا شيء مطابق');
    expect(screen.getByText('لا توجد نتائج مطابقة')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /مسح الفلاتر/ }));
    expect(titles()).toHaveLength(6);
    expect(screen.queryByRole('button', { name: /مسح الفلاتر/ })).toBeNull();
  });

  it('offers to clear after any kind of filter', async () => {
    render(<EventsPage bookings={bookings} />);
    expect(screen.queryByRole('button', { name: /مسح الفلاتر/ })).toBeNull();
    for (const action of [
      () => userEvent.click(pill('زفاف')),
      () => userEvent.click(pill('عصراً')),
      () => userEvent.click(screen.getByLabelText('الديوان فقط')),
      () => userEvent.type(screen.getByPlaceholderText(/ابحث/), 'x'),
    ]) {
      await action();
      await userEvent.click(screen.getByRole('button', { name: /مسح الفلاتر/ }));
      expect(screen.queryByRole('button', { name: /مسح الفلاتر/ })).toBeNull();
    }
  });

  it('does not offer a month that only has past events', async () => {
    render(<EventsPage bookings={bookings} />);
    await userEvent.click(screen.getAllByRole('combobox')[0]!);
    const list = await screen.findByRole('listbox');
    expect(within(list).queryByText(/أيار/)).toBeNull();
  });
});

describe('EventsPage details', () => {
  it('counts an event today as upcoming, not past', async () => {
    render(<EventsPage bookings={[
      makeBooking({ id: 't', date: '2026-06-15', event_name: 'اليوم' }), makeBooking({ id: 'y', date: '2026-06-14', event_name: 'أمس' }),
    ]} />);
    expect(titles()).toEqual(['اليوم']);
    expect(screen.getByLabelText(/إظهار المناسبات الماضية \(1\)/)).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('combobox')[0]!);
    expect(await screen.findByRole('option', { name: /حزيران/ })).toBeInTheDocument();
  });

  it('puts events in date order whatever order they arrive in, and months in order', async () => {
    render(<EventsPage bookings={[
      makeBooking({ id: 'c', date: '2026-08-02', event_name: 'ج' }), makeBooking({ id: 'a', date: '2026-06-20', event_name: 'أ' }),
      makeBooking({ id: 'b', date: '2026-07-04', event_name: 'ب' }),
    ]} />);
    expect(titles()).toEqual(['أ', 'ب', 'ج']);
    await userEvent.click(screen.getAllByRole('combobox')[0]!);
    const options = (await screen.findAllByRole('option')).map(o => o.textContent);
    expect(options).toEqual(['كل الأشهر', 'حزيران، 6 / 2026', 'تموز، 7 / 2026', 'آب، 8 / 2026']);
  });

  it('ignores spaces around a search', async () => {
    render(<EventsPage bookings={bookings} />);
    await userEvent.type(screen.getByPlaceholderText(/ابحث/), '   ');
    expect(titles()).toHaveLength(6);
    await userEvent.clear(screen.getByPlaceholderText(/ابحث/));
    await userEvent.type(screen.getByPlaceholderText(/ابحث/), ' سامي ');
    expect(titles()).toEqual(['زفاف سامي']);
  });

  it('offers to clear after a month or status filter too, and clear puts everything back', async () => {
    render(<EventsPage bookings={bookings} />);
    const [monthSelect, statusSelect] = screen.getAllByRole('combobox') as [HTMLElement, HTMLElement];
    await userEvent.click(monthSelect);
    await userEvent.click(await screen.findByRole('option', { name: /تموز/ }));
    await userEvent.click(statusSelect);
    await userEvent.click(await screen.findByRole('option', { name: 'ملغي' }));
    await userEvent.click(pill('زفاف'));
    await userEvent.click(pill('اليوم كاملاً'));
    await userEvent.click(screen.getByLabelText('الديوان فقط'));
    await userEvent.click(screen.getByLabelText(/إظهار المناسبات الماضية/));
    await userEvent.type(screen.getByPlaceholderText(/ابحث/), 'ي');
    await userEvent.click(screen.getByRole('button', { name: /مسح الفلاتر/ }));
    expect(titles()).toHaveLength(6);
    expect(screen.getByPlaceholderText(/ابحث/)).toHaveValue('');
    expect(screen.getByLabelText('الديوان فقط')).not.toBeChecked();
    expect(screen.getByLabelText(/إظهار المناسبات الماضية/)).not.toBeChecked();
    expect(monthSelect).toHaveTextContent('كل الأشهر');
    expect(statusSelect).toHaveTextContent('كل الحالات');
    for (const group of ['نوع المناسبة', 'الوقت']) {
      expect(within(screen.getByRole('group', { name: group })).getByRole('button', { name: 'الكل' })).toHaveAttribute('aria-pressed', 'true');
    }
  });

  it('offers to clear after only a month, or only a status, is chosen', async () => {
    render(<EventsPage bookings={bookings} />);
    const [monthSelect, statusSelect] = screen.getAllByRole('combobox') as [HTMLElement, HTMLElement];
    await userEvent.click(monthSelect);
    await userEvent.click(await screen.findByRole('option', { name: /تموز/ }));
    await userEvent.click(screen.getByRole('button', { name: /مسح الفلاتر/ }));
    await userEvent.click(statusSelect);
    await userEvent.click(await screen.findByRole('option', { name: 'معلّق' }));
    expect(screen.getByRole('button', { name: /مسح الفلاتر/ })).toBeInTheDocument();
  });
});

describe('EventsPage colours', () => {
  const card = (title: string) => screen.getByText(title).closest('.rounded-xl')!;
  const slotChip = (title: string) => card(title).querySelector('.bg-muted\\/40')!;
  const open = (el: Element) => [...el.querySelectorAll('[data-slot]')].map(b => b.getAttribute('data-open'));

  it('shows the time of day as its word plus the same three bars as the calendar, in no colour of its own', () => {
    render(<EventsPage bookings={[
      makeBooking({ id: 'a', date: '2026-06-20', event_name: 'غداء أ', time_slot: 'lunch' }),
      makeBooking({ id: 'b', date: '2026-06-21', event_name: 'عصر ب', time_slot: 'afternoon' }),
      makeBooking({ id: 'c', date: '2026-06-22', event_name: 'مساء ج', time_slot: 'evening' }),   // an old name for the evening
      makeBooking({ id: 'd', date: '2026-06-23', event_name: 'كامل د', time_slot: 'full' }),
    ]} />);
    expect(open(slotChip('غداء أ'))).toEqual(['false', 'true', 'true']);
    expect(open(slotChip('عصر ب'))).toEqual(['true', 'false', 'true']);
    expect(open(slotChip('مساء ج'))).toEqual(['true', 'true', 'false']);
    expect(open(slotChip('كامل د'))).toEqual(['false', 'false', 'false']);
    expect(slotChip('غداء أ').textContent).toBe('ظهراً');
    for (const title of ['غداء أ', 'عصر ب', 'مساء ج', 'كامل د']) expect(slotChip(title).className).not.toMatch(/amber|blue|violet|red/);
  });

  it('keeps a confirmed booking quiet, marks a pending one in the brand colour (dashed) and a cancelled one in red', () => {
    render(<EventsPage bookings={[
      makeBooking({ id: 'a', date: '2026-06-20', event_name: 'حفل أول', status: 'confirmed' }),
      makeBooking({ id: 'b', date: '2026-06-21', event_name: 'حفل ثان', status: 'pending' }),
      makeBooking({ id: 'c', date: '2026-06-22', event_name: 'حفل ثالث', status: 'cancelled' }),
    ]} />);
    const status = (title: string, word: string) => within(card(title) as HTMLElement).getByText(word);
    expect(status('حفل أول', 'مؤكد').className).toContain('text-muted-foreground');
    expect(status('حفل ثان', 'معلّق').className).toContain('border-dashed');
    expect(status('حفل ثان', 'معلّق').className).toContain('text-primary');
    expect(status('حفل ثالث', 'ملغي').className).toContain('text-destructive');
  });

  it('marks the diwan in the brand colour, without an emoji', () => {
    render(<EventsPage bookings={[makeBooking({ id: 'a', date: '2026-06-20', event_name: 'ديوان', book_diwan: true })]} />);
    const chip = within(card('ديوان') as HTMLElement).getByText('الديوان');
    expect(chip.className).toContain('text-primary');
    expect(chip.textContent).toBe('الديوان');
  });
});

