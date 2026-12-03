import { useLayoutEffect, useRef, useState } from 'react';
import { format, parseISO, isAfter, startOfToday } from 'date-fns';
import { formatFullDate } from '@/lib/levantineMonths';
import { Download, RefreshCw, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import EventsPictures, { PICTURE_WIDTH } from '@/components/EventsPicture';
import { PAPER, paint } from '@/lib/paper';
import html2canvas from 'html2canvas';
import type { Booking } from '@/types';

const TIMESTAMP_KEY = 'salhab_image_timestamp';

function formatTimestampAr(date: string) {
  const d = new Date(date);
  let h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, '0');
  const ampm = h >= 12 ? 'م' : 'ص';
  h = h % 12 || 12;
  return `آخر تحديث: ${formatFullDate(d)} الساعة ${h}:${m} ${ampm}`;
}

// Each page is laid out PICTURE_WIDTH x PICTURE_HEIGHT (1080 x 1350, 4:5) and drawn at three times that, so 3240 x 4050
// pixels. WhatsApp shrinks a photo to about 1600 pixels on its longest side when it is sent as a photo, so a page this
// shape keeps its text; the full size is there for saving, for zooming, and for sending as a file or in HD. Three times is
// the most a phone can draw: its canvas holds about 16 million pixels, and 4x would be 23 million.
const SCALE = 3;
const JPEG_QUALITY = 0.95;

interface DownloadEventsImageProps {
  bookings: Booking[];
  onRefresh?: () => Promise<void> | void;
}

export default function DownloadEventsImage({ bookings, onRefresh }: DownloadEventsImageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0 });
  const [pageCount, setPageCount] = useState(1);
  const [loading, setLoading] = useState(false);
  const [timestamp, setTimestamp] = useState(() => localStorage.getItem(TIMESTAMP_KEY) || null);
  const today = startOfToday();

  const upcoming = bookings
    .filter(b => b.status !== 'cancelled' && (isAfter(parseISO(b.date), today) || b.date === format(today, 'yyyy-MM-dd')))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Shrinks the on-screen preview to the width available (never enlarges it). Only the look changes:
  // the card keeps its 960px layout, and the export below undoes the scaling in its own copy.
  useLayoutEffect(() => {
    const card = ref.current;
    const box = frame.current;
    if (!card || !box) return;
    const measure = () => {
      const scale = box.clientWidth > 0 ? Math.min(1, box.clientWidth / PICTURE_WIDTH) : 1;
      setFit(prev => (prev.scale === scale && prev.height === card.offsetHeight * scale ? prev : { scale, height: card.offsetHeight * scale }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(card);
    return () => observer.disconnect();
  }, [upcoming.length]);

  const updateTimestamp = () => {
    const now = new Date().toISOString();
    localStorage.setItem(TIMESTAMP_KEY, now);
    setTimestamp(now);
  };

  /** One canvas for each page, in order. */
  const renderPages = async () => {
    await document.fonts.ready;
    const pages = [...ref.current!.querySelectorAll<HTMLElement>('[data-picture-page]')];
    const canvases: HTMLCanvasElement[] = [];
    for (const page of pages) {
      canvases.push(await html2canvas(page, {
        scale: SCALE,
        useCORS: true,
        allowTaint: false,
        backgroundColor: paint(PAPER.background),
        imageTimeout: 0,
        onclone: (doc: Document) => {
          const stage = doc.querySelector<HTMLElement>('[data-picture-stage]');
          if (stage) {
            // The pictures are the full-size pages: drop the preview's scaling and clipping in this copy.
            stage.style.transform = 'none';
            for (let parent = stage.parentElement; parent; parent = parent.parentElement) {
              parent.style.overflow = 'visible';
              parent.style.height = 'auto';
            }
          }
        },
      }));
    }
    return canvases;
  };

  const fileName = (index: number) => `افراح-ال-سلهب-${format(today, 'yyyy-MM-dd')}${pageCount > 1 ? `-${index + 1}` : ''}.jpg`;

  const handleDownload = async () => {
    setLoading(true);
    const canvases = await renderPages();
    canvases.forEach((canvas, i) => {
      const link = document.createElement('a');
      link.download = fileName(i);
      link.href = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
      link.click();
    });
    updateTimestamp();
    setLoading(false);
  };

  // On a phone the share sheet sends the pictures straight to WhatsApp, as one album; elsewhere the button is not shown.
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([], 'a.jpg', { type: 'image/jpeg' })] });
  const handleShare = async () => {
    setLoading(true);
    try {
      const canvases = await renderPages();
      const blobs = await Promise.all(canvases.map(canvas => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY))));
      const files = blobs.flatMap((blob, i) => (blob ? [new File([blob], fileName(i), { type: 'image/jpeg' })] : []));
      if (files.length > 0) await navigator.share({ files });
      updateTimestamp();
    } catch (err) {
      if ((err as Error).name !== 'AbortError') console.error('Share failed', err);   // closing the share sheet is not an error
    }
    setLoading(false);
  };

  const handleRefresh = async () => {
    setLoading(true);
    if (onRefresh) await onRefresh();
    updateTimestamp();
    setLoading(false);
  };

  return (
    <div className="animate-fade-in">
      {/* Controls */}
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-heading font-bold text-xl text-foreground">تحميل صورة المناسبات القادمة</h2>
          <p className="font-body text-muted-foreground text-sm mt-0.5">
            {upcoming.length} مناسبة قادمة{pageCount > 1 ? ` · ${pageCount} صور` : ''}
          </p>
          {timestamp && (
            <p className="font-body text-xs text-primary/70 mt-1">{formatTimestampAr(timestamp)}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={handleRefresh}
            disabled={loading}
            className="gap-2 font-body"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            تحديث الصورة
          </Button>
          {canShare && (
            <Button variant="outline" onClick={handleShare} disabled={loading || upcoming.length === 0} className="gap-2 font-body">
              <Share2 size={16} />
              مشاركة
            </Button>
          )}
          <Button onClick={handleDownload} disabled={loading || upcoming.length === 0} className="gap-2 font-body">
            <Download size={16} />
            {loading ? 'جارٍ التحميل...' : pageCount > 1 ? `تحميل الصور (${pageCount})` : 'تحميل الصورة'}
          </Button>
        </div>
      </div>

      {/* The pages, one above the other. Each is PICTURE_WIDTH wide; on a smaller screen the preview is scaled down to fit. */}
      <div ref={frame} className="w-full overflow-hidden" style={{ height: fit.height || undefined }}>
        <div
          ref={ref}
          data-picture-stage="1"
          dir="rtl"
          style={{ width: PICTURE_WIDTH, display: 'flex', flexDirection: 'column', gap: 28, transform: `scale(${fit.scale})`, transformOrigin: 'top right' }}
        >
          <EventsPictures upcoming={upcoming} created={formatFullDate(today)} onPages={setPageCount} />
        </div>
      </div>
    </div>
  );
}