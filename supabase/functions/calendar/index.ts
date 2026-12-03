// The family's events as a calendar subscription (.ics). The logic lives in handler.ts and feed.ts (unit tested);
// this file only wires in Deno. Public: deploy with `supabase functions deploy calendar --no-verify-jwt`.
import { createHandler } from './handler.ts';

Deno.serve(createHandler({ env: (name) => Deno.env.get(name), fetch, now: () => new Date() }));
