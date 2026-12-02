import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import SubscribeCalendar from './SubscribeCalendar';

const URL_ = 'https://p.supabase.co/functions/v1/calendar';

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('SubscribeCalendar', () => {
  it('is closed until asked for, and names what it does', () => {
    const { container } = render(<SubscribeCalendar url={URL_} />);
    expect(container.querySelector('details')).not.toHaveAttribute('open');
    expect(screen.getByText('أضف مناسبات القاعة إلى تقويم هاتفك')).toBeInTheDocument();
  });

  it('offers a subscribe link that phones open as a calendar subscription', () => {
    render(<SubscribeCalendar url={URL_} />);
    expect(screen.getByRole('link', { name: /اشترك/ })).toHaveAttribute('href', 'webcal://p.supabase.co/functions/v1/calendar');
  });

  it('shows the address to copy by hand, selecting it when it is focused', () => {
    render(<SubscribeCalendar url={URL_} />);
    const box = screen.getByLabelText('رابط التقويم') as HTMLInputElement;
    expect(box).toHaveValue(URL_);
    expect(box).toHaveAttribute('readonly');
    const select = vi.spyOn(box, 'select');
    fireEvent.focus(box);
    expect(select).toHaveBeenCalledTimes(1);
  });

  it('copies the https address, says so, and goes back to normal after two seconds', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<SubscribeCalendar url={URL_} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'نسخ الرابط' })); });
    expect(writeText).toHaveBeenCalledWith(URL_);
    expect(await screen.findByRole('button', { name: 'تم النسخ' })).toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(1900); });
    expect(screen.getByRole('button', { name: 'تم النسخ' })).toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(200); });
    expect(screen.getByRole('button', { name: 'نسخ الرابط' })).toBeInTheDocument();
  });

  it('copes without a clipboard: nothing breaks and it does not claim to have copied', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true });
    render(<SubscribeCalendar url={URL_} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'نسخ الرابط' })); });
    expect(screen.queryByRole('button', { name: 'تم النسخ' })).toBeNull();
    expect(screen.getByLabelText('رابط التقويم')).toHaveValue(URL_);
  });
});
