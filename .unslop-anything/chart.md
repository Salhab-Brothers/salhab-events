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
- Style: none

## Accepted
- reduced-motion: kept on every page. One global rule in src/index.css turns the fade and slide animations off for prefers-reduced-motion; the detector only looks per file. Verified in a browser (2026-12-02).
- focus-removed (Home.tsx main): the content area is a programmatic target of the skip link (tabIndex -1), not a tab stop.
- placeholder-label (RequestPage name fields): a real Label is bound with htmlFor; the placeholder only repeats it.
- emoji-icon in badges, the checkbox label and the shared image (AdminPage, EventCardDownload, FormControls): the meaning is also in the text, and the image is a card for WhatsApp.
- hover-scale (ReviewsPage stars): the scale is the affordance of a rating control.
- icon-tile (ConflictDialog): one warning icon in a tinted circle on a single dialog, not a pattern repeated on rows.
- status-dot (calendar DayCell): marks a booking; each cell also names its status in words for screen readers.

## Off limits
- none
