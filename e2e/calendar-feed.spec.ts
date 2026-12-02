import { test, expect } from '@playwright/test';
import { resetData, service, futureDate } from './helpers';

const FEED = `${process.env.VITE_SUPABASE_URL}/functions/v1/calendar`;

test.beforeEach(resetData);

test('the calendar feed lists the events, with nothing about who booked and nothing cancelled', async ({ request }) => {
  const { error } = await service.from('bookings').insert([
    { date: futureDate(10), event_name: 'عرس الاختبار', time_slot: 'lunch', person_name: 'أبو السر', phone: '0509998877', notes: 'ملاحظة خاصة', status: 'confirmed' },
    { date: futureDate(11), event_name: 'حفل ملغى', time_slot: 'wedding', person_name: 'س', phone: '0500000000', notes: '', status: 'cancelled' },
    { date: futureDate(12), event_name: 'حفل معلق', time_slot: 'full', person_name: 'ص', phone: '0500000001', notes: '', status: 'pending' },
  ]);
  expect(error).toBeNull();

  const res = await request.get(FEED);   // no login, no key: calendar apps send neither
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('text/calendar');
  const body = (await res.text()).replace(/\r\n /g, '');   // unfold long lines
  expect(body.startsWith('BEGIN:VCALENDAR')).toBe(true);
  expect(body).toContain('SUMMARY:عرس الاختبار (ظهراً)');
  expect(body).toContain('SUMMARY:حفل معلق (اليوم كاملاً)');
  expect(body).toContain('STATUS:TENTATIVE');
  for (const hidden of ['حفل ملغى', 'أبو السر', '0509998877', 'ملاحظة خاصة']) expect(body).not.toContain(hidden);
});

test('the calendar page offers the subscription, and the address it shows works', async ({ page, request }) => {
  await service.from('bookings').insert({ date: futureDate(10), event_name: 'عرس الاختبار', time_slot: 'wedding', person_name: 'س', phone: '0500000000', status: 'confirmed' });
  await page.goto('/#/calendar');
  await page.getByText('أضف مناسبات القاعة إلى تقويم هاتفك').click();
  await expect(page.getByRole('link', { name: /اشترك/ })).toHaveAttribute('href', FEED.replace(/^https?:/, 'webcal:'));
  const shown = await page.getByLabel('رابط التقويم').inputValue();
  expect(shown).toBe(FEED);
  const res = await request.get(shown);
  expect(await res.text()).toContain('SUMMARY:عرس الاختبار (مساءً)');
});
