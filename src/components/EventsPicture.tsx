// What the "download" and "share" buttons turn into pictures: the upcoming events as an agenda in large type, on pages
// shaped for a phone (1080 x 1350, 4:5). WhatsApp shrinks a photo to about 1600 pixels on its longest side, so one very
// tall picture would arrive as a thin strip nobody could read; several pages each keep their size. It is always drawn on
// light paper, in the app's own font and the colours of src/lib/paper.ts.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { parseISO } from 'date-fns';
import { TIME_SLOT_LABELS, normalizeSlot } from '@/lib/data';
import { slotsTakenBy } from '@/lib/availability';
import { LEVANTINE_MONTHS } from '@/lib/levantineMonths';
import { groupByMonth } from '@/lib/eventsPicture';
import { paginate, type PageSection } from '@/lib/paginatePicture';
import { PAPER, paint } from '@/lib/paper';
import type { Booking } from '@/types';

export const PICTURE_WIDTH = 1080;
export const PICTURE_HEIGHT = 1350;

const WEEKDAY_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const FONT = "'Cairo Variable', 'Cairo', sans-serif";

const ink = paint(PAPER.foreground);
const quiet = paint(PAPER.mutedForeground);
const brass = paint(PAPER.gold);
const teal = paint(PAPER.primary);
const hairline = paint(PAPER.border);

// Page layout, in picture pixels.
const SIDE = 56;
const HEADER_HEIGHT = 108;
const FOOTER_HEIGHT = 64;
const TOP = 44;
const BOTTOM = 30;
const HEADING_HEIGHT = 64;
const SECTION_GAP = 28;
const ROW_ESTIMATE = 150;   // until the real heights have been measured
/** The height the month headings and rows may fill on one page. */
export const BODY_BUDGET = PICTURE_HEIGHT - TOP - BOTTOM - HEADER_HEIGHT - 26 - FOOTER_HEIGHT - 24;

/** The family's mark as a solid tile (the same drawing as public/favicon.svg), so it holds up on paper. */
function HallMark({ size }: { size: number }) {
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
    <div data-event-row={event.id} style={{ display: 'flex', alignItems: 'center', gap: 26, padding: '20px 0', borderBottom: `2px solid ${hairline}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: 290, flex: 'none' }}>
        <div style={{ width: 108, textAlign: 'center', fontSize: 90, fontWeight: 800, lineHeight: 1.1, color: ink }}>{day.getDate()}</div>
        <div style={{ lineHeight: 1.25, whiteSpace: 'nowrap' }}>
          <div style={{ fontSize: 32, fontWeight: 700, color: favourite ? teal : quiet }}>{WEEKDAY_AR[day.getDay()]}</div>
          <div style={{ fontSize: 30, fontWeight: 600, color: brass }}>{LEVANTINE_MONTHS[day.getMonth()]}</div>
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 46, fontWeight: 700, color: ink, lineHeight: 1.3 }}>{event.event_name}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 6 }}>
          <span style={{ fontSize: 32, fontWeight: 600, color: quiet }}>{TIME_SLOT_LABELS[event.time_slot]}</span>
          <span style={{ display: 'flex', gap: 5, color: brass }}>
            {slotsTakenBy(normalizeSlot(event.time_slot)).map(s => (
              <span key={s.value} data-slot={s.value} data-open={s.open} style={{ width: 32, height: 9, borderRadius: 5, background: 'currentColor', opacity: s.open ? 0.25 : 1 }} />
            ))}
          </span>
          {event.book_diwan && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 32, fontWeight: 700, color: teal }}>
              <span style={{ width: 14, height: 14, background: teal, transform: 'translateY(8px) rotate(45deg)' }} />
              الديوان
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function MonthHeading({ section, first }: { section: PageSection; first: boolean }) {
  return (
    <div style={{ position: 'relative', height: HEADING_HEIGHT, marginTop: first ? 0 : SECTION_GAP, boxSizing: 'border-box' }}>
      <span aria-hidden="true" data-month-number style={{ position: 'absolute', top: -34, insetInlineStart: 8, fontSize: 100, fontWeight: 800, lineHeight: 1, color: paint(PAPER.gold, 0.16) }}>{section.month}</span>
      <h2 style={{ position: 'relative', margin: 0, height: HEADING_HEIGHT, boxSizing: 'border-box', display: 'flex', alignItems: 'flex-end', paddingBottom: 6, fontSize: 36, fontWeight: 700, color: brass, borderBottom: `4px solid ${paint(PAPER.gold, 0.6)}` }}>
        {section.label}
        {section.continued && <span style={{ fontSize: 26, fontWeight: 600, color: quiet, marginInlineStart: 14, marginBottom: 2 }}>(تابع)</span>}
      </h2>
    </div>
  );
}

interface PageProps { sections: PageSection[]; number: number; count: number; created: string }

function PicturePage({ sections, number, count, created }: PageProps) {
  return (
    <div data-picture-page={number} style={{ fontFamily: FONT, WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale', width: PICTURE_WIDTH, height: PICTURE_HEIGHT, boxSizing: 'border-box', padding: `${TOP}px ${SIDE}px ${BOTTOM}px`, background: paint(PAPER.background), borderTop: `14px solid ${brass}`, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 24, height: HEADER_HEIGHT, flex: 'none' }}>
        <HallMark size={92} />
        <div>
          <h1 style={{ margin: 0, fontSize: 52, fontWeight: 800, color: ink, lineHeight: 1.2 }}>أفراح آل سلهب</h1>
          <p style={{ margin: 0, fontSize: 30, color: quiet, lineHeight: 1.3 }}>المناسبات القادمة</p>
        </div>
      </div>
      <div style={{ height: 26, flex: 'none' }} />

      <div style={{ flex: 1, minHeight: 0 }}>
        {sections.length === 0 ? (
          <p style={{ textAlign: 'center', color: quiet, fontSize: 34, padding: '120px 0' }}>لا توجد مناسبات قادمة</p>
        ) : sections.map((section, i) => (
          <section key={`${section.key}-${section.continued}`}>
            <MonthHeading section={section} first={i === 0} />
            {section.events.map(event => <EventRow key={event.id} event={event} />)}
          </section>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: FOOTER_HEIGHT, flex: 'none', fontSize: 26, color: quiet }}>
        <span style={{ fontWeight: 700, color: ink }}>مناسبات آل سلهب</span>
        {count > 1 && <span style={{ fontWeight: 600 }}>صفحة {number} من {count}</span>}
        <span>{created}</span>
      </div>
    </div>
  );
}

/**
 * The pictures, one per page. A row's height depends on its name (a long one takes two lines), so the pages are first
 * filled from an estimate, then each row is measured where it sits and the pages are filled again, once more when the
 * font has loaded. `created` is the day the pictures were made, already written out ("الخميس 3 كانون الأول 2026").
 */
export default function EventsPictures({ upcoming, created, onPages }: { upcoming: Booking[]; created: string; onPages?: (count: number) => void }) {
  const groups = useMemo(() => groupByMonth(upcoming), [upcoming]);
  const root = useRef<HTMLDivElement>(null);
  const [heights, setHeights] = useState<Record<string, number>>({});

  const pages = useMemo(
    () => paginate(groups, { heading: HEADING_HEIGHT, sectionGap: SECTION_GAP, row: e => heights[e.id] || ROW_ESTIMATE }, BODY_BUDGET),
    [groups, heights],
  );

  useLayoutEffect(() => {
    const read = () => {
      const next: Record<string, number> = {};
      root.current?.querySelectorAll<HTMLElement>('[data-event-row]').forEach(el => { next[el.dataset.eventRow!] = el.offsetHeight; });
      setHeights(prev => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    read();
    let live = true;
    void document.fonts?.ready.then(() => { if (live) read(); });
    return () => { live = false; };
  }, [pages]);

  useLayoutEffect(() => { onPages?.(pages.length); }, [pages.length, onPages]);

  return (
    <div ref={root} style={{ display: 'contents' }}>
      {pages.map((sections, i) => <PicturePage key={i} sections={sections} number={i + 1} count={pages.length} created={created} />)}
    </div>
  );
}
