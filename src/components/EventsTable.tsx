// The second way to draw the shared picture: the upcoming events as a table, one line to an event, with the date written
// out in numbers ("04/12/2026"). Denser than the agenda in EventsPicture, so a long list makes a shorter picture. It is
// always drawn on light paper, in the app's own font and the colours of src/lib/paper.ts, PICTURE_WIDTH wide.
import { parseISO } from 'date-fns';
import { TIME_SLOT_LABELS, normalizeSlot } from '@/lib/data';
import { slotsTakenBy } from '@/lib/availability';
import { formatNumericDate } from '@/lib/levantineMonths';
import { PICTURE_WIDTH, HallMark } from '@/components/EventsPicture';
import { PAPER, paint } from '@/lib/paper';
import type { Booking } from '@/types';

const WEEKDAY_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const FONT = "'Cairo Variable', 'Cairo', sans-serif";

const ink = paint(PAPER.foreground);
const quiet = paint(PAPER.mutedForeground);
const brass = paint(PAPER.gold);
const teal = paint(PAPER.primary);
const hairline = paint(PAPER.border);
const stripe = paint(PAPER.gold, 0.07);

const DATE_COLUMN = 196;
const TIME_COLUMN = 176;

function Row({ event, index }: { event: Booking; index: number }) {
  const day = parseISO(event.date);
  const favourite = day.getDay() === 5 || day.getDay() === 6;   // Friday and Saturday, as in the app
  return (
    <div data-event-row={event.id} style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '12px 14px', backgroundColor: index % 2 === 1 ? stripe : 'transparent', borderBottom: `2px solid ${hairline}` }}>
      <div style={{ width: DATE_COLUMN, flex: 'none', lineHeight: 1.3 }}>
        <div style={{ fontSize: 24, fontWeight: 600, color: favourite ? teal : quiet }}>{WEEKDAY_AR[day.getDay()]}</div>
        <div style={{ fontSize: 30, fontWeight: 700, color: ink, direction: 'ltr', textAlign: 'right' }}>{formatNumericDate(day)}</div>
      </div>
      <div style={{ flex: 1, minWidth: 0, fontSize: 31, fontWeight: 700, color: ink, lineHeight: 1.35 }}>{event.event_name}</div>
      <div style={{ width: TIME_COLUMN, flex: 'none' }}>
        {/* The renderer sets Arabic text a little low, so the label has a tall line and the bars sit well below it. */}
        <div style={{ fontSize: 26, fontWeight: 600, color: ink, lineHeight: 1.6 }}>{TIME_SLOT_LABELS[event.time_slot]}</div>
        <div style={{ display: 'flex', gap: 5, color: brass, marginTop: 14 }}>
          {slotsTakenBy(normalizeSlot(event.time_slot)).map(s => (
            <span key={s.value} data-slot={s.value} data-open={s.open} style={{ width: 30, height: 8, borderRadius: 4, background: 'currentColor', opacity: s.open ? 0.25 : 1 }} />
          ))}
        </div>
        {event.book_diwan && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 24, fontWeight: 700, color: teal, lineHeight: 1.5 }}>
            <span style={{ width: 11, height: 11, background: teal, transform: 'translateY(6px) rotate(45deg)' }} />
            الديوان
          </div>
        )}
      </div>
    </div>
  );
}

/** `created` is the day the picture was made, already written out ("الخميس 3 كانون الأول 2026"). */
export default function EventsTable({ upcoming, created }: { upcoming: Booking[]; created: string }) {
  const rows = [...upcoming].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div style={{ fontFamily: FONT, WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale', width: PICTURE_WIDTH, boxSizing: 'border-box', padding: '48px 40px 36px', background: paint(PAPER.background), borderTop: `14px solid ${brass}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, paddingBottom: 22, borderBottom: `4px solid ${paint(PAPER.gold, 0.6)}` }}>
        <HallMark size={84} />
        <div>
          <h1 style={{ margin: 0, fontSize: 52, fontWeight: 800, color: ink, lineHeight: 1.2 }}>أفراح آل سلهب</h1>
          <p style={{ margin: 0, fontSize: 30, color: quiet, lineHeight: 1.3 }}>المناسبات القادمة</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p style={{ textAlign: 'center', color: quiet, fontSize: 32, padding: '80px 0' }}>لا توجد مناسبات قادمة</p>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 18, padding: '12px 14px', marginTop: 18, background: paint(PAPER.secondary), fontSize: 24, fontWeight: 700, color: quiet, borderBottom: `3px solid ${paint(PAPER.gold, 0.6)}` }}>
            <span style={{ width: DATE_COLUMN, flex: 'none' }}>التاريخ</span>
            <span style={{ flex: 1 }}>المناسبة</span>
            <span style={{ width: TIME_COLUMN, flex: 'none' }}>الوقت</span>
          </div>
          {rows.map((event, i) => <Row key={event.id} event={event} index={i} />)}
        </>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 30, fontSize: 26, color: quiet }}>
        <span style={{ fontWeight: 700, color: ink }}>مناسبات آل سلهب</span>
        <span>{created}</span>
      </div>
    </div>
  );
}
