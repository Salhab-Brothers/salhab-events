import { useLayoutEffect, useRef, useState } from 'react';
import { format, parseISO, isAfter, startOfToday } from 'date-fns';
import { formatFullDate } from '@/lib/levantineMonths';
import { Download, RefreshCw, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import EventsPicture, { PICTURE_WIDTH } from '@/components/EventsPicture';
import { PAPER, paint } from '@/lib/paper';
import { drawScale, isPhone, PHONE_LIMITS, COMPUTER_LIMITS } from '@/lib/canvasScale';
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

// The picture is always laid out PICTURE_WIDTH wide and drawn at up to 4x; the preview on screen is only scaled to fit.
// How large it can be drawn depends on the device (see src/lib/canvasScale.ts): a computer manages 4x even for a long
// list, a phone a smaller scale.
const JPEG_QUALITY = 0.95;

const onAPhone = () => isPhone(navigator, typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

interface DownloadEventsImageProps {
  bookings: Booking[];
  onRefresh?: () => Promise<void> | void;
}

export default function DownloadEventsImage({ bookings, onRefresh }: DownloadEventsImageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0 });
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

  const renderCanvas = async () => {
    await document.fonts.ready;
    const scale = drawScale(PICTURE_WIDTH, ref.current!.offsetHeight, onAPhone() ? PHONE_LIMITS : COMPUTER_LIMITS);
    return html2canvas(ref.current!, {
      scale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: paint(PAPER.background),
      imageTimeout: 0,
      onclone: (doc: Document) => {
        const el = doc.querySelector<HTMLElement>('[data-printable]');
        if (el) {
          el.style.maxWidth = 'none';
          el.style.width = `${PICTURE_WIDTH}px`;
          // The picture is the full-size card: drop the preview's scaling and clipping in this copy.
          el.style.transform = 'none';
          for (let parent = el.parentElement; parent; parent = parent.parentElement) {
            parent.style.overflow = 'visible';
            parent.style.height = 'auto';
          }
        }
      },
    });
  };

  const handleDownload = async () => {
    setLoading(true);
    const canvas = await renderCanvas();
    const link = document.createElement('a');
    link.download = `افراح-ال-سلهب-${format(today, 'yyyy-MM-dd')}.jpg`;
    link.href = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    link.click();
    updateTimestamp();
    setLoading(false);
  };

  // On a phone the share sheet sends the picture straight to WhatsApp; elsewhere the button is not shown.
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([], 'a.jpg', { type: 'image/jpeg' })] });
  const handleShare = async () => {
    setLoading(true);
    try {
      const canvas = await renderCanvas();
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
      if (blob) await navigator.share({ files: [new File([blob], `افراح-ال-سلهب-${format(today, 'yyyy-MM-dd')}.jpg`, { type: 'image/jpeg' })] });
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
          <p className="font-body text-muted-foreground text-sm mt-0.5">{upcoming.length} مناسبة قادمة</p>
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
            {loading ? 'جارٍ التحميل...' : 'تحميل الصورة'}
          </Button>
        </div>
      </div>

      {/* Printable card. The image is always 960px wide; on a smaller screen the preview is scaled down to fit. */}
      <div ref={frame} className="w-full overflow-hidden rounded-xl border border-border" style={{ height: fit.height || undefined }}>
        <div
          ref={ref}
          data-printable="1"
          dir="rtl"
          style={{ width: PICTURE_WIDTH, transform: `scale(${fit.scale})`, transformOrigin: 'top right' }}
        >
          <EventsPicture upcoming={upcoming} created={formatFullDate(today)} />
        </div>
      </div>
    </div>
  );
}