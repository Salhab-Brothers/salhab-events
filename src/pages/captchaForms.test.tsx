import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@/test/user';
import { renderWithQuery } from '@/test/render';

const { invoke, BookingRequest, Review } = vi.hoisted(() => ({
  invoke: vi.fn(),
  BookingRequest: { create: vi.fn() },
  Review: { list: vi.fn(), create: vi.fn() },
}));
vi.mock('@/api/api', () => ({ supabase: { functions: { invoke } }, entities: { BookingRequest, Review } }));
// Stand-in widget: a button that "solves" the challenge.
vi.mock('@/components/Captcha', () => ({
  default: ({ onToken }: { onToken: (t: string | null) => void }) => (
    <button type="button" onClick={() => onToken('tok')}>solve</button>
  ),
}));

import RequestPage from './RequestPage';
import ReviewsPage from './ReviewsPage';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site');
  invoke.mockResolvedValue({ error: null });
  Review.list.mockResolvedValue([]);
});
afterEach(() => vi.unstubAllEnvs());

describe('captcha on the booking request form', () => {
  it('blocks sending until solved, then sends through the verifying function', async () => {
    const { container } = renderWithQuery(<RequestPage />);
    await userEvent.type(screen.getByLabelText('الاسم الأول'), 'خالد');
    await userEvent.type(screen.getByLabelText('اسم العائلة'), 'سلهب');
    await userEvent.type(screen.getByLabelText(/رقم الهاتف/), '0501234567');
    fireEvent.change(container.querySelector('input[type="date"]')!, { target: { value: '2099-07-01' } });
    await userEvent.type(screen.getByLabelText(/اسم المناسبة/), 'عرس');

    const send = screen.getByRole('button', { name: /إرسال/ });
    expect(send).toBeDisabled();
    expect(screen.getByText('أكمل التحقق أعلاه لتفعيل زر الإرسال')).toBeInTheDocument();   // says why the button is off
    await userEvent.click(screen.getByRole('button', { name: 'solve' }));
    expect(send).toBeEnabled();
    expect(screen.queryByText('أكمل التحقق أعلاه لتفعيل زر الإرسال')).toBeNull();
    await userEvent.click(send);

    await screen.findByText('تم إرسال طلبك بنجاح');
    expect(invoke).toHaveBeenCalledWith('submit', { body: expect.objectContaining({ kind: 'request', token: 'tok' }) });
    expect(BookingRequest.create).not.toHaveBeenCalled();
  });
});

describe('after a failed send', () => {
  it('asks for a fresh captcha: the old token is dropped and the widget is shown again', async () => {
    invoke.mockResolvedValue({ error: new Error('down') });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = renderWithQuery(<RequestPage />);
    await userEvent.type(screen.getByLabelText('الاسم الأول'), 'خالد');
    await userEvent.type(screen.getByLabelText('اسم العائلة'), 'سلهب');
    await userEvent.type(screen.getByLabelText(/رقم الهاتف/), '0501234567');
    fireEvent.change(container.querySelector('input[type="date"]')!, { target: { value: '2099-07-01' } });
    await userEvent.type(screen.getByLabelText(/اسم المناسبة/), 'عرس');
    const widget = screen.getByRole('button', { name: 'solve' });
    await userEvent.click(widget);
    await userEvent.click(screen.getByRole('button', { name: /إرسال/ }));
    await screen.findByText(/تعذّر إرسال الطلب/);
    expect(screen.getByRole('button', { name: /إرسال/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'solve' })).not.toBe(widget);   // a new widget, not the used one
  });
});

describe('after a failed review', () => {
  it('asks for a fresh captcha: the old token is dropped and the widget is shown again', async () => {
    invoke.mockResolvedValue({ error: new Error('down') });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    renderWithQuery(<ReviewsPage />);
    await userEvent.type(screen.getByLabelText(/اسمك/), 'سارة');
    expect(screen.queryByText('أكمل التحقق أعلاه لتفعيل زر الإرسال')).toBeNull();   // the stars come first
    await userEvent.click(document.querySelectorAll('form button[type="button"]')[4]!);
    const widget = screen.getByRole('button', { name: 'solve' });
    await userEvent.click(widget);
    await userEvent.click(screen.getByRole('button', { name: /إرسال التقييم/ }));
    await screen.findByText(/تعذّر إرسال التقييم/);
    expect(screen.getByRole('button', { name: /إرسال التقييم/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'solve' })).not.toBe(widget);
  });
});

describe('captcha on the review form', () => {
  it('blocks sending until solved, then sends through the verifying function', async () => {
    renderWithQuery(<ReviewsPage />);
    await userEvent.type(screen.getByLabelText(/اسمك/), 'سارة');
    await userEvent.click(document.querySelectorAll('form button[type="button"]')[4]!);

    const send = screen.getByRole('button', { name: /إرسال التقييم/ });
    expect(send).toBeDisabled();
    expect(screen.getByText('أكمل التحقق أعلاه لتفعيل زر الإرسال')).toBeInTheDocument();   // says why the button is off
    await userEvent.click(screen.getByRole('button', { name: 'solve' }));
    expect(screen.queryByText('أكمل التحقق أعلاه لتفعيل زر الإرسال')).toBeNull();
    await userEvent.click(send);

    await screen.findByText(/شكراً/);
    expect(invoke).toHaveBeenCalledWith('submit', { body: expect.objectContaining({ kind: 'review', token: 'tok' }) });
    expect(Review.create).not.toHaveBeenCalled();
  });
});
