import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@/test/user';
import { makeBooking } from '@/test/factories';

const { html2canvas } = vi.hoisted(() => ({ html2canvas: vi.fn() }));
vi.mock('html2canvas', () => ({ default: html2canvas }));

import DownloadEventsImage from './DownloadEventsImage';

let clickSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 5, 15, 9, 5));
  html2canvas.mockReset();
  html2canvas.mockResolvedValue({ toDataURL: () => 'data:image/jpeg;base64,AAA' });
  Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true });
  clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const bookings = [
  makeBooking({ id: '1', date: '2026-06-15', time_slot: 'lunch', event_name: 'مناسبة اليوم', book_diwan: true }), // today (Monday)
  makeBooking({ id: '2', date: '2026-06-19', time_slot: 'afternoon', event_name: 'عصر الجمعة' }), // Friday
  makeBooking({ id: '3', date: '2026-06-20', time_slot: 'full', event_name: 'كامل السبت' }), // Saturday
  makeBooking({ id: '4', date: '2026-06-22', time_slot: 'wedding', event_name: 'مساء' }),
  makeBooking({ id: '5', date: '2026-06-23', time_slot: 'morning', event_name: 'قديم الاسم' }),
  makeBooking({ id: '6', date: '2026-06-01', event_name: 'مضى' }),
  makeBooking({ id: '7', date: '2026-06-24', status: 'cancelled', event_name: 'ملغى' }),
];

describe('DownloadEventsImage', () => {
  it('lists only upcoming, non-cancelled events (including today)', () => {
    render(<DownloadEventsImage bookings={bookings} />);
    expect(screen.getByText('5 مناسبة قادمة')).toBeInTheDocument();
    expect(screen.getByText('مناسبة اليوم')).toBeInTheDocument();
    expect(screen.queryByText('مضى')).toBeNull();
    expect(screen.queryByText('ملغى')).toBeNull();
    expect(screen.getAllByText('الديوان')).toHaveLength(1);   // only the one event that booked the diwan
  });

  it('shows the time of day as a word and three bars, never a colour of its own', () => {
    const { container } = render(<DownloadEventsImage bookings={[makeBooking({ id: 'w', date: '2026-06-22', time_slot: 'wedding', event_name: 'مساء' })]} />);
    const open = [...container.querySelectorAll('[data-slot]')].map(b => b.getAttribute('data-open'));
    expect(open).toEqual(['true', 'true', 'false']);
  });

  it('shows an empty state and disables download', () => {
    render(<DownloadEventsImage bookings={[]} />);
    expect(screen.getByText('لا توجد مناسبات قادمة')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /تحميل الصورة/ })).toBeDisabled();
  });

  it('renders the stored last-update time', () => {
    localStorage.setItem('salhab_image_timestamp', new Date(2026, 5, 14, 15, 30).toISOString());
    render(<DownloadEventsImage bookings={bookings} />);
    expect(screen.getByText(/آخر تحديث: الأحد 14 حزيران 2026 الساعة 3:30 م/)).toBeInTheDocument();
  });

  it('formats morning and midnight times', () => {
    localStorage.setItem('salhab_image_timestamp', new Date(2026, 5, 14, 0, 7).toISOString());
    render(<DownloadEventsImage bookings={bookings} />);
    expect(screen.getByText(/الساعة 12:07 ص/)).toBeInTheDocument();
  });

  it('downloads the image and records the time', async () => {
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: /تحميل الصورة/ }));
    await waitFor(() => expect(clickSpy).toHaveBeenCalledTimes(1));
    expect(html2canvas).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('salhab_image_timestamp')).toBeTruthy();
    expect(await screen.findByText(/آخر تحديث/)).toBeInTheDocument();
  });

  it('prepares the cloned document for rendering', async () => {
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: /تحميل الصورة/ }));
    await waitFor(() => expect(html2canvas).toHaveBeenCalled());
    const { onclone } = html2canvas.mock.calls[0]![1]! as { onclone: (d: Document) => void };

    const doc = document.implementation.createHTMLDocument('x');
    doc.body.innerHTML = '<div data-printable style="max-width:960px;transform:scale(0.4)"><p>x</p></div>';
    onclone(doc);
    const card = doc.querySelector<HTMLElement>('[data-printable]')!;
    expect(card.style.width).toBe('960px');
    expect(card.style.maxWidth).toBe('none');
    expect(card.style.transform).toBe('none');   // the picture is the full-size card, not the scaled preview
    expect(card.parentElement!.style.overflow).toBe('visible');

    onclone(document.implementation.createHTMLDocument('empty')); // nothing to patch
  });

  it('draws a computer\'s picture at 4x even for a long list, up to the longest side a browser allows', async () => {
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get');
    height.mockReturnValue(3588);   // about 14 events: 3840 x 14352 pixels
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: /تحميل الصورة/ }));
    await waitFor(() => expect(html2canvas).toHaveBeenCalledTimes(1));
    expect(html2canvas.mock.calls[0]![1]).toMatchObject({ scale: 4 });
    height.mockReturnValue(8000);   // 4x would be 32000 pixels long
    await userEvent.click(screen.getByRole('button', { name: /تحميل الصورة/ }));
    await waitFor(() => expect(html2canvas).toHaveBeenCalledTimes(2));
    expect((html2canvas.mock.calls[1]![1] as { scale: number }).scale).toBe(2);   // 16000 / 8000
  });

  it('draws a phone\'s picture smaller when the list is long, since a phone\'s canvas holds about 16 million pixels', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)');
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(3588);
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: /تحميل الصورة/ }));
    await waitFor(() => expect(html2canvas).toHaveBeenCalledTimes(1));
    const scale = (html2canvas.mock.calls[0]![1] as { scale: number }).scale;
    expect(scale).toBeCloseTo(Math.sqrt(16_000_000 / (960 * 3588)), 5);
    expect(960 * scale * 3588 * scale).toBeLessThanOrEqual(16_000_001);
  });

  it('saves the picture as a high-quality JPEG', async () => {
    const toDataURL = vi.fn(() => 'data:image/jpeg;base64,AAA');
    html2canvas.mockResolvedValue({ toDataURL });
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: /تحميل الصورة/ }));
    await waitFor(() => expect(toDataURL).toHaveBeenCalledWith('image/jpeg', 0.95));
  });

  it('refreshes through the callback and records the time', async () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    render(<DownloadEventsImage bookings={bookings} onRefresh={onRefresh} />);
    await userEvent.click(screen.getByRole('button', { name: /تحديث الصورة/ }));
    await waitFor(() => expect(onRefresh).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/آخر تحديث/)).toBeInTheDocument();
  });

  it('refreshes without a callback', async () => {
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: /تحديث الصورة/ }));
    expect(await screen.findByText(/آخر تحديث/)).toBeInTheDocument();
  });
});

describe('DownloadEventsImage: the preview', () => {
  it('has a frame no wider than the picture, so that a wide screen leaves no gap beside it', () => {
    const { container } = render(<DownloadEventsImage bookings={bookings} />);
    const frame = container.querySelector('[data-printable]')!.parentElement!;
    expect(frame.style.maxWidth).toBe('960px');
  });
});

describe('DownloadEventsImage: the choice of picture', () => {
  beforeEach(() => localStorage.removeItem('salhab_picture_style'));

  it('offers a table and a list, shows the table first, and says which one is on', () => {
    render(<DownloadEventsImage bookings={bookings} />);
    const group = screen.getByRole('group', { name: 'شكل الصورة' });
    expect(within(group).getAllByRole('button').map(b => b.textContent)).toEqual(['جدول', 'قائمة']);
    expect(within(group).getByRole('button', { name: 'جدول' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: 'قائمة' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('19/06/2026')).toBeInTheDocument();           // the table writes dates in numbers
    expect(document.querySelector('[data-month-number]')).toBeNull();     // and has no month headings
  });

  it('switches to the list, and remembers the choice', async () => {
    const { unmount } = render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: 'قائمة' }));
    expect(screen.getByRole('button', { name: 'قائمة' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'جدول' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('19/06/2026')).toBeNull();
    expect(document.querySelector('[data-month-number]')).not.toBeNull();   // the list has month headings
    expect(localStorage.getItem('salhab_picture_style')).toBe('list');
    unmount();
    render(<DownloadEventsImage bookings={bookings} />);   // the next visit
    expect(screen.getByRole('button', { name: 'قائمة' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches back to the table', async () => {
    localStorage.setItem('salhab_picture_style', 'list');
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: 'جدول' }));
    expect(localStorage.getItem('salhab_picture_style')).toBe('table');
    expect(screen.getByText('19/06/2026')).toBeInTheDocument();
  });

  it('draws whichever picture is chosen when downloading', async () => {
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: /تحميل الصورة/ }));
    await waitFor(() => expect(html2canvas).toHaveBeenCalledTimes(1));
    expect(html2canvas.mock.calls[0]![0].textContent).toContain('19/06/2026');   // the table
    await userEvent.click(screen.getByRole('button', { name: 'قائمة' }));
    await userEvent.click(screen.getByRole('button', { name: /تحميل الصورة/ }));
    await waitFor(() => expect(html2canvas).toHaveBeenCalledTimes(2));
    expect(html2canvas.mock.calls[1]![0].textContent).not.toContain('19/06/2026');   // the list
  });

  it('shows the table when a saved value is not one of the two, and still works when the browser will not remember', async () => {
    localStorage.setItem('salhab_picture_style', 'something else');
    const { unmount } = render(<DownloadEventsImage bookings={bookings} />);
    expect(screen.getByRole('button', { name: 'جدول' })).toHaveAttribute('aria-pressed', 'true');
    unmount();
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('private window'); });
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: 'قائمة' }));
    expect(screen.getByRole('button', { name: 'قائمة' })).toHaveAttribute('aria-pressed', 'true');   // it still switches
    blocked.mockRestore();
  });

  it('shows the table when the browser will not even say what was saved', () => {
    const blocked = vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key: string) => {
      if (key === 'salhab_picture_style') throw new Error('blocked');
      return null;
    });
    render(<DownloadEventsImage bookings={bookings} />);
    expect(screen.getByRole('button', { name: 'جدول' })).toHaveAttribute('aria-pressed', 'true');
    blocked.mockRestore();
  });
});

describe('DownloadEventsImage: sharing', () => {
  const setShare = (share: unknown, canShare: unknown) => {
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: canShare, configurable: true });
  };
  afterEach(() => { delete (navigator as unknown as Record<string, unknown>).share; delete (navigator as unknown as Record<string, unknown>).canShare; });

  it('has no share button where the browser cannot share files', () => {
    setShare(undefined, undefined);
    render(<DownloadEventsImage bookings={bookings} />);
    expect(screen.queryByRole('button', { name: 'مشاركة' })).toBeNull();
  });

  it('sends the picture to the share sheet', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share, () => true);
    html2canvas.mockResolvedValue({ toBlob: (cb: (b: Blob) => void) => cb(new Blob(['x'])) });
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: 'مشاركة' }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0]![0]!.files[0]!.type).toBe('image/jpeg');
    expect(localStorage.getItem('salhab_image_timestamp')).toBeTruthy();
  });

  it('is quiet when the share sheet is closed, and logs any other failure', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const share = vi.fn().mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'AbortError' })).mockRejectedValueOnce(new Error('boom'));
    setShare(share, () => true);
    html2canvas.mockResolvedValue({ toBlob: (cb: (b: Blob) => void) => cb(new Blob(['x'])) });
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: 'مشاركة' }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(error).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'مشاركة' }));
    await waitFor(() => expect(error).toHaveBeenCalled());
  });

  it('does nothing when the picture could not be made into a file', async () => {
    const share = vi.fn();
    setShare(share, () => true);
    html2canvas.mockResolvedValue({ toBlob: (cb: (b: null) => void) => cb(null) });
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: 'مشاركة' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'مشاركة' })).toBeEnabled());
    expect(share).not.toHaveBeenCalled();
  });
});
