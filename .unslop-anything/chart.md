# Chart

Stack: React 19, Vite, TypeScript, Tailwind 3, Radix, Supabase (static site on Vercel)
Platforms: web (phones first, via WhatsApp links; also desktop), installable PWA
Visits: on

## Top tasks
1. See which dates are free and ask for one (calendar, then the request form).
2. Admin: approve or reject requests and keep the bookings list up to date (admin page).

## Users and context
Family members of the Salhab hall, a few dozen people, on their phones, in Arabic (RTL). They arrive from a WhatsApp link. No money is handled here.

## Brand
- Color: teal (primary, from the logo) with a gold accent
- Type: Cairo Variable, self-hosted, for headings and body
- Keep: the teal and gold palette, Cairo, the hall's own wording
- Colour system (2026-12-02, src/lib/look.ts): gold is what is booked (soft = partly booked, solid = full; the --gold token). Teal is the brand, what needs a decision (a pending booking is dashed, a pending request is tinted) and success. Red is only cancelled, rejected, delete and errors. Violet is one colour for every Islamic holiday (the moon or the mosque says which). Everything else is neutral, including a free day and a confirmed booking. The time of day is never a colour: it is its word plus the same three small bars (lunch, afternoon, evening) on the calendar, the events list, the admin lists, the day dialog and the stats.
- Style: none

## Accepted
- reduced-motion: kept on every page. One global rule in src/index.css turns the fade and slide animations off for prefers-reduced-motion; the detector only looks per file. Verified in a browser (2026-12-02).
- focus-removed (Home.tsx main): the content area is a programmatic target of the skip link (tabIndex -1), not a tab stop.
- placeholder-label (RequestPage name fields): a real Label is bound with htmlFor; the placeholder only repeats it.
- emoji-icon in badges, the checkbox label and the shared image (AdminPage, EventCardDownload, FormControls): the meaning is also in the text, and the image is a card for WhatsApp.
- ReviewsPage stars and rating bars stay amber: gold is the hall's accent and a star rating is a convention people read at a glance.
- hover-scale (ReviewsPage stars): the scale is the affordance of a rating control.
- icon-tile (ConflictDialog): one warning icon in a tinted circle on a single dialog, not a pattern repeated on rows.
- status-dot (calendar DayCell): marks a booking; each cell also names its status in words for screen readers.

## Off limits
- none
