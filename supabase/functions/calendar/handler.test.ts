import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createHandler, type Deps } from './handler.ts';

const NOW = new Date('2026-12-02T10:00:00.000Z');
const ROWS = [{ id: 'b1', date: '2026-12-31', event_name: 'عرس', time_slot: 'wedding', status: 'confirmed' }];

let env: Record<string, string>;
let fetchMock: ReturnType<typeof vi.fn>;

const handler = () => createHandler({ env: (n) => env[n], fetch: fetchMock as unknown as Deps['fetch'], now: () => NOW });
const get = (method = 'GET') => handler()(new Request('https://fn.example/calendar', { method }));

beforeEach(() => {
  env = { SUPABASE_URL: 'https://p.supabase.co', SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_pub"}' };
  fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify(ROWS)));
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('calendar feed', () => {
  it('answers with the events as a calendar file that apps can cache for a few minutes', async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/calendar; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('public, max-age=900, s-maxage=900');
    const body = await res.text();
    expect(body.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(body).toContain('SUMMARY:عرس (مساءً)');
  });

  it('reads only the public columns of bookings that are not cancelled, from 90 days back, with the public key', async () => {
    await get();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://p.supabase.co/rest/v1/bookings?select=id,date,event_name,time_slot,status&status=neq.cancelled&date=gte.2026-09-03&order=date.asc&limit=2000');
    expect(init.headers).toEqual({ apikey: 'sb_pub', Authorization: 'Bearer sb_pub' });
    expect(url).not.toMatch(/phone|notes|person_name/);
  });

  it('uses the legacy anon key when there is no publishable one', async () => {
    env = { SUPABASE_URL: 'https://p.supabase.co', SUPABASE_ANON_KEY: 'legacy' };
    await get();
    expect(fetchMock.mock.calls[0]![1].headers.apikey).toBe('legacy');
  });

  it('answers a HEAD request with the headers and no body', async () => {
    const res = await get('HEAD');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/calendar; charset=utf-8');
    expect(await res.text()).toBe('');
  });

  it.each(['POST', 'PUT', 'DELETE'])('refuses %s', async (method) => {
    const res = await get(method);
    expect(res.status).toBe(405);
    expect(res.headers.get('allow')).toBe('GET, HEAD');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('says it is not configured, and caches nothing, without a URL or a key', async () => {
    env = { SUPABASE_PUBLISHABLE_KEYS: '{"default":"k"}' };
    const noUrl = await get();
    env = { SUPABASE_URL: 'https://p.supabase.co' };
    const noKey = await get();
    for (const res of [noUrl, noKey]) {
      expect(res.status).toBe(500);
      expect(res.headers.get('cache-control')).toBe('no-store');
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers 502, uncached and logged, when the database cannot be read', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network'));
    const failed = await get();
    fetchMock.mockImplementationOnce(async () => new Response('nope', { status: 503 }));
    const refused = await get();
    for (const res of [failed, refused]) {
      expect(res.status).toBe(502);
      expect(res.headers.get('cache-control')).toBe('no-store');
    }
    expect(console.error).toHaveBeenCalledWith('calendar: could not read the bookings', expect.any(Error));
  });
});
