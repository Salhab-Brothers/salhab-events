import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@/test/user';
import { makeBooking, makeRequest } from '@/test/factories';

const { Booking, BookingRequest } = vi.hoisted(() => ({
  Booking: { create: vi.fn(), delete: vi.fn() },
  BookingRequest: { update: vi.fn() },
}));
vi.mock('@/api/api', () => ({ entities: { Booking, BookingRequest } }));
vi.mock('@/components/DownloadEventsImage', () => ({ default: () => <div>download-tab</div> }));
vi.mock('@/components/ReviewModeration', () => ({
  default: ({ onChanged }: { onChanged?: () => void }) => <div>reviews-tab<button onClick={onChanged}>changed</button></div>,
}));
vi.mock('@/components/EventCardDownload', () => ({ default: () => <span>card</span> }));
vi.mock('./AddBookingPage', () => ({
  default: (p: { editingBooking: unknown; onBookingAdded: () => void; onCancel: () => void }) => (
    <div>
      add-tab{p.editingBooking ? ':editing' : ''}
      <button onClick={p.onBookingAdded}>saved</button>
      <button onClick={p.onCancel}>cancelled</button>
    </div>
  ),
}));

import AdminPage from './AdminPage';
import type { Booking as BookingRow, BookingRequest as RequestRow } from '@/types';

const props = () => ({
  bookings: [] as BookingRow[],
  requests: [] as RequestRow[],
  onRefresh: vi.fn(),
  onEditBooking: vi.fn(),
  editingBooking: null as BookingRow | null,
  onClearEdit: vi.fn(),
  onLogout: vi.fn(),
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  Booking.create.mockResolvedValue(undefined);
  Booking.delete.mockResolvedValue(undefined);
  BookingRequest.update.mockResolvedValue(undefined);
});

const goTo = (name: string) => userEvent.click(screen.getByRole('button', { name }));

describe('AdminPage requests', () => {
  it('shows an empty state', () => {
    render(<AdminPage {...props()} />);
    expect(screen.getByText('لا توجد طلبات')).toBeInTheDocument();
  });

  it('lists requests newest first with a pending badge, without mutating the input', () => {
    const older = makeRequest({ id: 'o', event_name: 'أقدم', submitted_at: '2026-01-01T10:00:00Z', status: 'approved' });
    const newer = makeRequest({ id: 'n', event_name: 'أحدث', submitted_at: '2026-02-01T10:00:00Z' });
    const p = { ...props(), requests: [older, newer] };
    const { container } = render(<AdminPage {...p} />);
    const titles = [...container.querySelectorAll('h3')].map((h) => h.textContent);
    expect(titles).toEqual(['أحدث', 'أقدم']);
    expect(p.requests[0]).toBe(older);
    expect(screen.getByText('بانتظار المراجعة')).toBeInTheDocument();
    expect(screen.getByText('مقبول')).toBeInTheDocument();
    expect(screen.getAllByText('قبول')).toHaveLength(1); // only pending requests have actions
    expect(screen.getByText('1')).toBeInTheDocument(); // badge
  });

  it('approves: creates the booking, marks the request, then refreshes', async () => {
    const p = { ...props(), requests: [makeRequest({ first_name: 'خالد', second_name: '', third_name: '', last_name: 'سلهب' })] };
    render(<AdminPage {...p} />);
    await userEvent.click(screen.getByText('قبول'));
    await waitFor(() => expect(p.onRefresh).toHaveBeenCalled());
    expect(Booking.create).toHaveBeenCalledWith(expect.objectContaining({
      person_name: 'خالد سلهب', status: 'confirmed', event_name: 'غداء', phone: '0501234567', notes: '',
    }));
    expect(BookingRequest.update).toHaveBeenCalledWith('r1', { status: 'approved' });
  });

  it('warns before approving a request that clashes with a booking, and approves only if confirmed', async () => {
    const clash = makeBooking({ date: '2026-06-20', time_slot: 'full', event_name: 'عرس قائم' });
    const p = { ...props(), bookings: [clash], requests: [makeRequest({ date: '2026-06-20', time_slot: 'lunch' })] };
    render(<AdminPage {...p} />);
    await userEvent.click(screen.getByText('قبول'));
    expect(await screen.findByRole('dialog')).toHaveTextContent('عرس قائم');
    await userEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
    expect(Booking.create).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText('قبول'));
    await userEvent.click(await screen.findByRole('button', { name: 'تأكيد' }));
    await waitFor(() => expect(Booking.create).toHaveBeenCalled());
  });

  it('does not warn for a cancelled booking or another day', async () => {
    const p = { ...props(), bookings: [makeBooking({ date: '2026-06-20', time_slot: 'full', status: 'cancelled' }), makeBooking({ id: 'x', date: '2026-06-21', time_slot: 'full' })], requests: [makeRequest({ date: '2026-06-20', time_slot: 'lunch' })] };
    render(<AdminPage {...p} />);
    await userEvent.click(screen.getByText('قبول'));
    await waitFor(() => expect(Booking.create).toHaveBeenCalled());
  });

  it('links a decided request to a ready-made WhatsApp reply, but not a pending one', () => {
    const p = { ...props(), requests: [
      makeRequest({ id: 'a', status: 'approved', phone: '0501234567' }),
      makeRequest({ id: 'b', status: 'pending' }),
    ] };
    render(<AdminPage {...p} />);
    const links = screen.getAllByRole('link', { name: 'رد عبر واتساب' });
    expect(links).toHaveLength(1);
    expect(links[0]!.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/972501234567\?text=/);
  });

  it('rejects a request', async () => {
    const p = { ...props(), requests: [makeRequest()] };
    render(<AdminPage {...p} />);
    await userEvent.click(screen.getByText('رفض'));
    await userEvent.click(await screen.findByRole('button', { name: 'تأكيد' }));
    await waitFor(() => expect(p.onRefresh).toHaveBeenCalled());
    expect(BookingRequest.update).toHaveBeenCalledWith('r1', { status: 'rejected' });
    expect(Booking.create).not.toHaveBeenCalled();
  });

  it('asks before rejecting, naming the event and the person, and leaves the request alone if the admin cancels', async () => {
    const p = { ...props(), requests: [makeRequest({ event_name: 'عرس سامي' })] };
    render(<AdminPage {...p} />);
    await userEvent.click(screen.getByText('رفض'));
    expect(await screen.findByRole('dialog')).toHaveTextContent('رفض طلب "عرس سامي" من خالد أحمد سلهب؟');
    await userEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
    expect(BookingRequest.update).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'رفض' })).toBeEnabled();
  });

  it('lists what waits for a decision first, then the decided ones, newest first in each group', () => {
    const p = { ...props(), requests: [
      makeRequest({ id: 'a', event_name: 'مقبول جديد', status: 'approved', submitted_at: '2026-03-01T10:00:00Z' }),
      makeRequest({ id: 'b', event_name: 'منتظر قديم', status: 'pending', submitted_at: '2026-01-01T10:00:00Z' }),
      makeRequest({ id: 'c', event_name: 'مرفوض قديم', status: 'rejected', submitted_at: '2026-01-05T10:00:00Z' }),
      makeRequest({ id: 'd', event_name: 'منتظر جديد', status: 'pending', submitted_at: '2026-02-01T10:00:00Z' }),
    ] };
    const { container } = render(<AdminPage {...p} />);
    expect([...container.querySelectorAll('h3')].map(h => h.textContent)).toEqual(['منتظر جديد', 'منتظر قديم', 'مقبول جديد', 'مرفوض قديم']);
  });

  it('shows how many requests and reviews are waiting, each on its own tab, and nothing when none are', () => {
    const { rerender } = render(<AdminPage {...{ ...props(), requests: [makeRequest()], pendingReviews: 3 }} />);
    expect(screen.getByRole('button', { name: /^الطلبات/ })).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: /^التقييمات/ })).toHaveTextContent('3');
    expect(screen.getByRole('button', { name: /^الحجوزات/ })).not.toHaveTextContent(/\d/);
    rerender(<AdminPage {...props()} />);
    expect(screen.getByRole('button', { name: /^التقييمات/ })).not.toHaveTextContent(/\d/);
  });

  it('passes the reviews tab a way to tell the page that a review changed', async () => {
    const p = { ...props(), onReviewsChanged: vi.fn() };
    render(<AdminPage {...p} />);
    await goTo('التقييمات');
    await userEvent.click(await screen.findByRole('button', { name: 'changed' }));
    expect(p.onReviewsChanged).toHaveBeenCalledTimes(1);
  });

  it('tells the admin when an action fails, and still refreshes', async () => {
    BookingRequest.update.mockRejectedValue(new Error('nope'));
    const p = { ...props(), requests: [makeRequest()] };
    render(<AdminPage {...p} />);
    await userEvent.click(screen.getByText('رفض'));
    await userEvent.click(await screen.findByRole('button', { name: 'تأكيد' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('تعذّر تنفيذ العملية. حاول مرة أخرى.');
    expect(p.onRefresh).not.toHaveBeenCalled();   // refreshes once the admin has read it
    await userEvent.click(screen.getByRole('button', { name: 'حسناً' }));
    await waitFor(() => expect(p.onRefresh).toHaveBeenCalled());
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows progress on the approve button while working', async () => {
    let finish!: () => void;
    Booking.create.mockReturnValue(new Promise<void>((r) => { finish = r; }));
    render(<AdminPage {...{ ...props(), requests: [makeRequest()] }} />);
    await userEvent.click(screen.getByText('قبول'));
    expect(screen.getByText('...').closest('button')).toBeDisabled();
    finish();
    await waitFor(() => expect(screen.getByText('قبول')).toBeInTheDocument());
  });
});

describe('AdminPage bookings', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 5, 15));   // Monday 15 June 2026
  });
  afterEach(() => vi.useRealTimers());

  const twoBookings = [
    makeBooking({ id: 'b2', date: '2026-09-01', event_name: 'ثاني', book_diwan: true }),
    makeBooking({ id: 'b1', date: '2026-07-01', event_name: 'أول' }),
  ];

  it('shows an empty state without an export button', async () => {
    render(<AdminPage {...props()} />);
    await goTo('الحجوزات');
    expect(screen.getByText('لا توجد حجوزات')).toBeInTheDocument();
    expect(screen.queryByText('تصدير CSV')).toBeNull();
  });

  it('lists bookings oldest first with the diwan badge', async () => {
    const p = { ...props(), bookings: twoBookings };
    const { container } = render(<AdminPage {...p} />);
    await goTo('الحجوزات');
    expect([...container.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['أول', 'ثاني']);
    expect(screen.getByText('الديوان')).toBeInTheDocument();
    expect(p.bookings[0]!.id).toBe('b2');
  });

  it('puts upcoming events first, soonest first, and the ones that have passed below under their own heading, dimmed', async () => {
    const p = { ...props(), bookings: [
      makeBooking({ id: 'p1', date: '2026-05-01', event_name: 'مضى قديم' }),
      makeBooking({ id: 'u2', date: '2026-08-01', event_name: 'قادم بعيد' }),
      makeBooking({ id: 'p2', date: '2026-06-14', event_name: 'مضى أمس' }),
      makeBooking({ id: 'u1', date: '2026-06-15', event_name: 'اليوم' }),
    ] };
    const { container } = render(<AdminPage {...p} />);
    await goTo('الحجوزات');
    expect([...container.querySelectorAll('h3')].map(h => h.textContent)).toEqual(['اليوم', 'قادم بعيد', 'مضى أمس', 'مضى قديم']);
    expect(screen.getByRole('heading', { name: 'مناسبات مضت' })).toBeInTheDocument();
    const dim = (title: string) => screen.getByText(title).closest('.rounded-xl')!.className.includes('opacity-70');
    expect([dim('اليوم'), dim('قادم بعيد'), dim('مضى أمس'), dim('مضى قديم')]).toEqual([false, false, true, true]);
  });

  it('has no heading for past events when there are none', async () => {
    render(<AdminPage {...{ ...props(), bookings: twoBookings }} />);
    await goTo('الحجوزات');
    expect(screen.queryByRole('heading', { name: 'مناسبات مضت' })).toBeNull();
  });

  it('exports the bookings as a CSV file', async () => {
    const createObjectURL = vi.fn(() => 'blob:x');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<AdminPage {...{ ...props(), bookings: twoBookings }} />);
    await goTo('الحجوزات');
    await userEvent.click(screen.getByText('تصدير CSV'));
    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:x');
  });

  it('opens the editor for a booking', async () => {
    const p = { ...props(), bookings: [twoBookings[1]!] };
    render(<AdminPage {...p} />);
    await goTo('الحجوزات');
    await userEvent.click(screen.getByTitle('تعديل'));
    expect(p.onEditBooking).toHaveBeenCalledWith(twoBookings[1]);
    expect(screen.getByText(/add-tab/)).toBeInTheDocument();
  });

  it('deletes after confirmation and refreshes', async () => {
    const p = { ...props(), bookings: [twoBookings[1]!] };
    render(<AdminPage {...p} />);
    await goTo('الحجوزات');
    await userEvent.click(screen.getByRole('button', { name: /^حذف/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/هل تريد حذف/);
    await userEvent.click(screen.getByRole('button', { name: 'تأكيد' }));
    await waitFor(() => expect(Booking.delete).toHaveBeenCalledWith('b1'));
    expect(p.onRefresh).toHaveBeenCalled();
  });

  it('keeps the booking when the admin declines', async () => {
    const p = { ...props(), bookings: [twoBookings[1]!] };
    render(<AdminPage {...p} />);
    await goTo('الحجوزات');
    await userEvent.click(screen.getByRole('button', { name: /^حذف/ }));
    await userEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(Booking.delete).not.toHaveBeenCalled();
    expect(p.onRefresh).not.toHaveBeenCalled();
  });
});

describe('AdminPage shell', () => {
  it('opens on the editor when editing and returns to bookings after saving or cancelling', async () => {
    const p = { ...props(), editingBooking: makeBooking() };
    render(<AdminPage {...p} />);
    expect(screen.getByText('add-tab:editing')).toBeInTheDocument();
    await userEvent.click(screen.getByText('saved'));
    expect(p.onRefresh).toHaveBeenCalled();
    expect(p.onClearEdit).toHaveBeenCalledTimes(1);
    expect(screen.getByText('لا توجد حجوزات')).toBeInTheDocument();
    await goTo('إضافة حجز');
    await userEvent.click(screen.getByText('cancelled'));
    expect(p.onClearEdit).toHaveBeenCalledTimes(2);
    expect(screen.getByText('لا توجد حجوزات')).toBeInTheDocument();
  });

  it('switches to the reviews and download tabs', async () => {
    render(<AdminPage {...props()} />);
    await goTo('التقييمات');
    expect(screen.getByText('reviews-tab')).toBeInTheDocument();
    await goTo('تحميل الصورة');
    expect(screen.getByText('download-tab')).toBeInTheDocument();
  });

  it('logs out', async () => {
    const p = props();
    render(<AdminPage {...p} />);
    await userEvent.click(screen.getByRole('button', { name: /خروج/ }));
    expect(p.onLogout).toHaveBeenCalled();
  });
});

describe('AdminPage tabs and details', () => {
  const markers = { requests: 'لا توجد طلبات', bookings: 'لا توجد حجوزات', add: /add-tab/, reviews: 'reviews-tab', download: 'download-tab' };
  const visible = () => Object.entries(markers).filter(([, m]) => screen.queryByText(m)).map(([k]) => k);

  it('shows only the content of the open tab, and marks that tab as pressed', async () => {
    render(<AdminPage {...props()} />);
    expect(visible()).toEqual(['requests']);
    for (const [name, key] of [['الحجوزات', 'bookings'], ['إضافة حجز', 'add'], ['التقييمات', 'reviews'], ['تحميل الصورة', 'download']] as const) {
      await goTo(name);
      expect(visible()).toEqual([key]);
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1);
    }
  });

  it('counts only the pending requests in the badge, and shows no badge without any', () => {
    const three = [makeRequest({ id: 'a' }), makeRequest({ id: 'b' }), makeRequest({ id: 'c', status: 'approved' })];
    const { unmount } = render(<AdminPage {...{ ...props(), requests: three }} />);
    expect(screen.getByRole('button', { name: /الطلبات/ })).toHaveTextContent('2');
    unmount();
    render(<AdminPage {...{ ...props(), requests: [makeRequest({ status: 'rejected' })] }} />);
    expect(screen.getByRole('button', { name: /الطلبات/ })).toHaveTextContent(/^الطلبات$/);
  });

  it('hides the empty states once there is something to show', async () => {
    render(<AdminPage {...{ ...props(), requests: [makeRequest()], bookings: [makeBooking()] }} />);
    expect(screen.queryByText('لا توجد طلبات')).toBeNull();
    await goTo('الحجوزات');
    expect(screen.queryByText('لا توجد حجوزات')).toBeNull();
  });

  it('disables the reject button while rejecting', async () => {
    let finish!: () => void;
    BookingRequest.update.mockReturnValue(new Promise<void>((r) => { finish = r; }));
    render(<AdminPage {...{ ...props(), requests: [makeRequest()] }} />);
    expect(screen.getByRole('button', { name: 'رفض' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'رفض' }));
    await userEvent.click(await screen.findByRole('button', { name: 'تأكيد' }));
    expect(screen.getByRole('button', { name: '...' })).toBeDisabled();
    finish();
    await waitFor(() => expect(screen.getByRole('button', { name: 'رفض' })).toBeEnabled());
  });

  it('shows the diwan badge only on bookings that have one, and labels the row buttons by event', async () => {
    render(<AdminPage {...{ ...props(), bookings: [makeBooking({ event_name: 'عرس سامي', book_diwan: false })] }} />);
    await goTo('الحجوزات');
    expect(screen.queryByText('الديوان')).toBeNull();
    expect(screen.getByRole('button', { name: 'تعديل عرس سامي' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حذف عرس سامي' })).toBeInTheDocument();
  });

  it('exports a CSV with the bookings in it, named for the family', async () => {
    const seen: { blob?: Blob; name?: string } = {};
    Object.assign(URL, { createObjectURL: vi.fn((b: Blob) => { seen.blob = b; return 'blob:x'; }), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { seen.name = this.download; });
    render(<AdminPage {...{ ...props(), bookings: [makeBooking({ event_name: 'عرس سامي' })] }} />);
    await goTo('الحجوزات');
    await userEvent.click(screen.getByText('تصدير CSV'));
    expect(seen.blob!.type).toBe('text/csv;charset=utf-8;');
    expect(await seen.blob!.text()).toContain('عرس سامي');
    expect(seen.name).toBe('حجوزات-آل-سلهب.csv');
  });
});

describe('AdminPage wording and logging', () => {
  it('labels a rejected request, and logs what went wrong when an action fails', async () => {
    render(<AdminPage {...{ ...props(), requests: [makeRequest({ id: 'x', status: 'rejected' }), makeRequest({ id: 'y' })] }} />);
    expect(screen.getByText('مرفوض')).toBeInTheDocument();
    Booking.create.mockRejectedValue(new Error('down'));
    await userEvent.click(screen.getByText('قبول'));
    await waitFor(() => expect(console.error).toHaveBeenCalledWith('Admin action failed', expect.any(Error)));
  });
});

describe('AdminPage colours', () => {
  it('marks a request that waits for a decision in the brand colour, keeps an approved one quiet and a rejected one red', () => {
    render(<AdminPage {...{ ...props(), requests: [
      makeRequest({ id: 'p', event_name: 'ينتظر', status: 'pending' }),
      makeRequest({ id: 'a', event_name: 'مقبول أ', status: 'approved' }),
      makeRequest({ id: 'r', event_name: 'مرفوض ر', status: 'rejected' }),
    ] }} />);
    const badge = (word: string) => screen.getByText(word, { selector: 'span.rounded-full' });
    expect(badge('بانتظار المراجعة').className).toContain('bg-primary/10');
    expect(badge('مقبول').className).toContain('text-muted-foreground');
    expect(badge('مرفوض').className).toContain('text-destructive');
  });

  it('shows a booking\'s time of day as its word plus the three bars, and the diwan in the brand colour', async () => {
    render(<AdminPage {...{ ...props(), bookings: [makeBooking({ id: 'x', event_name: 'ظهر', time_slot: 'lunch', book_diwan: true })] }} />);
    await goTo('الحجوزات');
    const card = screen.getByText('ظهر').closest('.rounded-xl')!;
    expect([...card.querySelectorAll('[data-slot]')].map(b => b.getAttribute('data-open'))).toEqual(['false', 'true', 'true']);
    expect(screen.getByText('الديوان').className).toContain('text-primary');
  });
});

