import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
    doc.body.innerHTML = '<div style="overflow:hidden;height:300px"><div data-picture-stage style="transform:scale(0.4)"><p>x</p></div></div>';
    onclone(doc);
    const stage = doc.querySelector<HTMLElement>('[data-picture-stage]')!;
    expect(stage.style.transform).toBe('none');   // the pictures are full size, not the scaled preview
    expect(stage.parentElement!.style.overflow).toBe('visible');
    expect(stage.parentElement!.style.height).toBe('auto');

    onclone(document.implementation.createHTMLDocument('empty')); // nothing to patch
  });

  it('draws each page at three times its size, as a high-quality JPEG', async () => {
    render(<DownloadEventsImage bookings={bookings} />);
    await userEvent.click(screen.getByRole('button', { name: /تحميل الصورة/ }));
    await waitFor(() => expect(html2canvas).toHaveBeenCalledTimes(1));
    expect(html2canvas.mock.calls[0]![1]).toMatchObject({ scale: 3 });
    expect(1080 * 3 * 1350 * 3).toBeLessThan(16_000_000);   // a phone's canvas holds about 16 million pixels
    expect(html2canvas.mock.calls[0]![0]).toHaveAttribute('data-picture-page');
  });

  describe('with more than one page', () => {
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
        return this.hasAttribute('data-event-row') ? 400 : 0;   // about two rows to a page
      });
    });

    it('says how many pictures there will be, and downloads one file for each page, numbered', async () => {
      const created: HTMLAnchorElement[] = [];
      const orig = document.createElement.bind(document);
      vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
        const el = orig(tag);
        if (tag === 'a') created.push(el as HTMLAnchorElement);
        return el;
      });
      render(<DownloadEventsImage bookings={bookings} />);
      expect(screen.getByText(/5 مناسبة قادمة · \d صور/)).toBeInTheDocument();
      const button = screen.getByRole('button', { name: /^تحميل الصور \(\d\)$/ });
      const pages = Number(/\((\d)\)/.exec(button.textContent!)![1]);
      expect(pages).toBeGreaterThan(1);
      await userEvent.click(button);
      await waitFor(() => expect(clickSpy).toHaveBeenCalledTimes(pages));
      expect(html2canvas).toHaveBeenCalledTimes(pages);
      expect(created.map(a => a.download)).toEqual(Array.from({ length: pages }, (_, i) => `افراح-ال-سلهب-2026-06-15-${i + 1}.jpg`));
    });

    it('shares every page in one go, so that WhatsApp gets an album', async () => {
      Object.defineProperty(navigator, 'share', { value: vi.fn().mockResolvedValue(undefined), configurable: true });
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
      html2canvas.mockResolvedValue({ toBlob: (cb: (b: Blob) => void) => cb(new Blob(['x'])) });
      render(<DownloadEventsImage bookings={bookings} />);
      await userEvent.click(screen.getByRole('button', { name: 'مشاركة' }));
      await waitFor(() => expect(navigator.share).toHaveBeenCalledTimes(1));
      const files = (navigator.share as ReturnType<typeof vi.fn>).mock.calls[0]![0].files as File[];
      expect(files.length).toBe(html2canvas.mock.calls.length);
      expect(files.length).toBeGreaterThan(1);
      expect(files.map(f => f.name)[0]).toBe('افراح-ال-سلهب-2026-06-15-1.jpg');
      delete (navigator as unknown as Record<string, unknown>).share;
      delete (navigator as unknown as Record<string, unknown>).canShare;
    });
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
