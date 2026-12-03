// What the "download" and "share" buttons turn into a picture: the upcoming events as an agenda, in large type,
// so that it can be read in a WhatsApp chat on a phone. It is always drawn on light paper, in the app's own font and
// the colours of src/lib/paper.ts, 960px wide (the buttons scale it up 3 to 4 times).
import { parseISO } from 'date-fns';
import { TIME_SLOT_LABELS, normalizeSlot } from '@/lib/data';
import { slotsTakenBy } from '@/lib/availability';
import { LEVANTINE_MONTHS } from '@/lib/levantineMonths';
import { groupByMonth } from '@/lib/eventsPicture';
import { PAPER, paint } from '@/lib/paper';
import type { Booking } from '@/types';

export const PICTURE_WIDTH = 960;

const WEEKDAY_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const FONT = "'Cairo Variable', 'Cairo', sans-serif";

const ink = paint(PAPER.foreground);
const quiet = paint(PAPER.mutedForeground);
const brass = paint(PAPER.gold);
const teal = paint(PAPER.primary);
const hairline = paint(PAPER.border);

/** The family's mark as a solid tile (the same drawing as public/favicon.svg), so it holds up on paper. */
export function HallMark({ size }: { size: number }) {
  const white = paint([0, 0, 100]);
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ display: 'block' }}>
      <rect width="80" height="80" rx="18" fill={teal} />
      <circle cx="40" cy="40" r="31" stroke={white} strokeWidth="3" opacity="0.55" />
      <path d="M40 12 L59 20 L68 40 L59 60 L40 68 L21 60 L12 40 L21 20 Z" stroke={white} strokeWidth="3" opacity="0.85" />
      <path d="M40 23 L52 40 L40 57 L28 40 Z" fill={white} fillOpacity="0.3" stroke={white} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="40" cy="40" r="4.5" fill={white} />
    </svg>
  );
}

function EventRow({ event }: { event: Booking }) {
  const day = parseISO(event.date);
  const favourite = day.getDay() === 5 || day.getDay() === 6;   // Friday and Saturday, as in the app
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 32, padding: '22px 0', borderBottom: `2px solid ${hairline}` }}>
      <div style={{ width: 156, textAlign: 'center', lineHeight: 1.15, whiteSpace: 'nowrap' }}>
        <div style={{ fontSize: 28, fontWeight: 600, color: favourite ? teal : quiet }}>{WEEKDAY_AR[day.getDay()]}</div>
        <div style={{ fontSize: 68, fontWeight: 800, color: ink }}>{day.getDate()}</div>
        <div style={{ fontSize: 26, fontWeight: 600, color: brass, marginTop: 8 }}>{LEVANTINE_MONTHS[day.getMonth()]}</div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 40, fontWeight: 700, color: ink, lineHeight: 1.3 }}>{event.event_name}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 10 }}>
          <span style={{ fontSize: 30, fontWeight: 600, color: quiet }}>{TIME_SLOT_LABELS[event.time_slot]}</span>
          <span style={{ display: 'flex', gap: 5, color: brass }}>
            {slotsTakenBy(normalizeSlot(event.time_slot)).map(s => (
              <span key={s.value} data-slot={s.value} data-open={s.open} style={{ width: 30, height: 8, borderRadius: 4, background: 'currentColor', opacity: s.open ? 0.25 : 1 }} />
            ))}
          </span>
          {event.book_diwan && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 30, fontWeight: 700, color: teal }}>
              <span style={{ width: 14, height: 14, background: teal, transform: 'translateY(8px) rotate(45deg)' }} />
              الديوان
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** `created` is the day the picture was made, already written out ("الخميس 3 كانون الأول 2026"). */
export default function EventsPicture({ upcoming, created }: { upcoming: Booking[]; created: string }) {
  const groups = groupByMonth(upcoming);
  return (
    <div style={{ fontFamily: FONT, WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale', width: PICTURE_WIDTH, boxSizing: 'border-box', padding: '64px 60px 48px', background: paint(PAPER.background), borderTop: `14px solid ${brass}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
        <HallMark size={104} />
        <div>
          <h1 style={{ margin: 0, fontSize: 60, fontWeight: 800, color: ink, lineHeight: 1.2 }}>أفراح آل سلهب</h1>
          <p style={{ margin: 0, fontSize: 34, color: quiet }}>المناسبات القادمة</p>
        </div>
      </div>

      {groups.length === 0 ? (
        <p style={{ textAlign: 'center', color: quiet, fontSize: 32, padding: '80px 0' }}>لا توجد مناسبات قادمة</p>
      ) : groups.map(group => (
        <section key={group.key} style={{ marginTop: 40 }}>
          <div style={{ position: 'relative' }}>
            <span aria-hidden="true" data-month-number style={{ position: 'absolute', top: -52, insetInlineStart: 8, fontSize: 104, fontWeight: 800, lineHeight: 1, color: paint(PAPER.gold, 0.16) }}>{group.month}</span>
            <h2 style={{ position: 'relative', margin: 0, paddingBottom: 6, fontSize: 34, fontWeight: 700, color: brass, borderBottom: `4px solid ${paint(PAPER.gold, 0.6)}` }}>{group.label}</h2>
          </div>
          {group.events.map(event => <EventRow key={event.id} event={event} />)}
        </section>
      ))}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 44, fontSize: 26, color: quiet }}>
        <span style={{ fontWeight: 700, color: ink }}>مناسبات آل سلهب</span>
        <span>{created}</span>
      </div>
    </div>
  );
}
