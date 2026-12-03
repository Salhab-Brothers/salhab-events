// The calendar feed: the family's events as an .ics subscription that phones keep up to date.
// The environment is passed in so it can be unit tested. Public data only: it reads the same columns
// a visitor can read, with a public key, so it can never reach a phone number or a note.
import { buildFeed, pickPublicKey, type FeedRow } from './feed.ts';

export interface Deps {
  env: (name: string) => string | undefined;
  fetch: typeof fetch;
  now: () => Date;
}

/** Events from this many days back are in the feed; older ones would only make it heavier. */
const DAYS_BACK = 90;
const LIMIT = 2000;
const day = 86_400_000;

export const createHandler = (deps: Deps) => async (req: Request): Promise<Response> => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const url = deps.env('SUPABASE_URL');
  const key = pickPublicKey(deps.env('SUPABASE_PUBLISHABLE_KEYS'), deps.env('SUPABASE_ANON_KEY'));
  if (!url || !key) return new Response('not configured', { status: 500, headers: { 'Cache-Control': 'no-store' } });

  const now = deps.now();
  const from = new Date(now.getTime() - DAYS_BACK * day).toISOString().slice(0, 10);
  const query = `select=id,date,event_name,time_slot,status&status=neq.cancelled&date=gte.${from}&order=date.asc&limit=${LIMIT}`;
  let rows: FeedRow[];
  try {
    const res = await deps.fetch(`${url}/rest/v1/bookings?${query}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!res.ok) throw new Error(`database answered ${res.status}`);
    rows = await res.json();
  } catch (err) {
    console.error('calendar: could not read the bookings', err);
    return new Response('could not read the events', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }

  return new Response(req.method === 'HEAD' ? null : buildFeed(rows, now), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Cache-Control': 'public, max-age=900, s-maxage=900',
    },
  });
};
