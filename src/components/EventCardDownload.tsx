import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { formatFullDateStr } from '@/lib/levantineMonths';
import { TIME_SLOT_LABELS, normalizeSlot } from '@/lib/data';
import { slotsTakenBy } from '@/lib/availability';
import { PAPER, paint } from '@/lib/paper';
import type { Booking, TimeSlot } from '@/types';

// Draw a rounded rectangle path
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// Wrap text to fit within maxWidth, returns array of lines
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? current + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

// The card follows the app's colour system: gold means booked, the time of day is a word and three bars
// (never a colour of its own), teal marks the diwan.
const GOLD = paint(PAPER.gold);
const INK = paint(PAPER.foreground);
const LINE = paint(PAPER.gold, 0.6);   // the thin gold rules and ornaments
const MUTED = paint(PAPER.mutedForeground);

/** The three slots as bars in reading order (lunch on the right): the booked ones solid, the open ones faint. */
function drawSlotBars(ctx: CanvasRenderingContext2D, cx: number, cy: number, slot: TimeSlot) {
  const w = 72, h = 14, gap = 14;
  const slots = slotsTakenBy(normalizeSlot(slot));
  const left = cx - (slots.length * w + (slots.length - 1) * gap) / 2;
  slots.forEach((s, i) => {
    ctx.globalAlpha = s.open ? 0.25 : 1;
    ctx.fillStyle = GOLD;
    roundRect(ctx, left + (slots.length - 1 - i) * (w + gap), cy - h / 2, w, h, h / 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function drawCard(booking: Booking) {
  const W = 1080;
  const H = 1620;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // ── Background gradient ──
  const bg = ctx.createLinearGradient(0, 0, W * 0.6, H);
  bg.addColorStop(0, paint(PAPER.card));
  bg.addColorStop(0.6, paint(PAPER.background));
  bg.addColorStop(1, paint(PAPER.secondary));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // ── Subtle pattern dots ──
  ctx.fillStyle = paint(PAPER.gold, 0.07);
  for (let y = 40; y < H; y += 60) {
    for (let x = 40; x < W; x += 60) {
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ── Gold top band ──
  const topGrad = ctx.createLinearGradient(0, 0, W, 0);
  topGrad.addColorStop(0, GOLD);
  topGrad.addColorStop(0.5, LINE);
  topGrad.addColorStop(1, GOLD);
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 18);

  // ── Outer border ──
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, W - 60, H - 60);

  // Inner thin border
  ctx.strokeStyle = paint(PAPER.gold, 0.4);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(46, 46, W - 92, H - 92);

  // ── Header area ──
  const headerY = 80;

  // Corner ornaments (simple geometric)
  const drawOrnament = (cx: number, cy: number) => {
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = LINE;
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  };
  drawOrnament(80, 100); drawOrnament(W - 80, 100);
  drawOrnament(80, H - 100); drawOrnament(W - 80, H - 100);

  // Subtitle
  ctx.fillStyle = MUTED;
  ctx.font = 'bold 36px Tahoma, Arial';
  ctx.fillText('نظام حجوزات آل سلهب', W / 2, headerY + 80);

  // Gold divider line with diamond
  const divY1 = headerY + 120;
  const goldLine = ctx.createLinearGradient(120, 0, W - 120, 0);
  goldLine.addColorStop(0, 'transparent');
  goldLine.addColorStop(0.3, LINE);
  goldLine.addColorStop(0.7, LINE);
  goldLine.addColorStop(1, 'transparent');
  ctx.strokeStyle = goldLine;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(120, divY1); ctx.lineTo(W - 120, divY1); ctx.stroke();

  // Main title
  ctx.fillStyle = INK;
  ctx.font = 'bold 88px Tahoma, Arial';
  ctx.fillText('أفراح آل سلهب', W / 2, headerY + 200);

  // Gold underline
  const underGrad = ctx.createLinearGradient(W / 2 - 200, 0, W / 2 + 200, 0);
  underGrad.addColorStop(0, 'transparent');
  underGrad.addColorStop(0.5, LINE);
  underGrad.addColorStop(1, 'transparent');
  ctx.strokeStyle = underGrad;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(W / 2 - 200, headerY + 240); ctx.lineTo(W / 2 + 200, headerY + 240); ctx.stroke();

  // ── The slot, as bars ──
  drawSlotBars(ctx, W / 2, headerY + 360, booking.time_slot);

  // ── Event name ──
  ctx.fillStyle = INK;
  ctx.font = 'bold 72px Tahoma, Arial';
  const nameLines = wrapText(ctx, booking.event_name, W - 160);
  const nameStartY = headerY + 490;
  nameLines.forEach((line, i) => {
    ctx.fillText(line, W / 2, nameStartY + i * 88);
  });
  const afterName = nameStartY + nameLines.length * 88 + 20;

  // ── Divider ──
  const div2Grad = ctx.createLinearGradient(200, 0, W - 200, 0);
  div2Grad.addColorStop(0, 'transparent');
  div2Grad.addColorStop(0.5, LINE);
  div2Grad.addColorStop(1, 'transparent');
  ctx.strokeStyle = div2Grad;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(200, afterName); ctx.lineTo(W - 200, afterName); ctx.stroke();

  // ── Date box ──
  const dateBoxY = afterName + 40;
  const dateBoxH = 160;
  roundRect(ctx, 120, dateBoxY, W - 240, dateBoxH, 24);
  ctx.fillStyle = paint(PAPER.gold, 0.12);
  ctx.fill();
  ctx.strokeStyle = paint(PAPER.gold, 0.5);
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = MUTED;
  ctx.font = 'bold 32px Tahoma, Arial';
  ctx.fillText('تاريخ المناسبة', W / 2, dateBoxY + 44);

  ctx.fillStyle = INK;
  ctx.font = 'bold 52px Tahoma, Arial';
  const dateLabel = formatFullDateStr(booking.date);
  ctx.fillText(dateLabel, W / 2, dateBoxY + 112);

  // ── Time slot pill ──
  const pillY = dateBoxY + dateBoxH + 50;
  const pillW = 420;
  const pillH = 80;
  const pillX = (W - pillW) / 2;

  roundRect(ctx, pillX, pillY, pillW, pillH, 40);
  ctx.fillStyle = paint(PAPER.gold, 0.1);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = 'bold 38px Tahoma, Arial';
  ctx.fillText(TIME_SLOT_LABELS[booking.time_slot], W / 2, pillY + pillH / 2);

  // ── Badges row ──
  const badgeY = pillY + pillH + 60;
  const badges: { label: string; bg: string; border: string; text: string }[] = [];
  if (booking.book_diwan) badges.push({ label: 'الديوان', bg: paint(PAPER.primary, 0.1), border: paint(PAPER.primary, 0.4), text: paint(PAPER.primary) });
  badges.push({ label: 'مؤكد', bg: 'transparent', border: LINE, text: INK });

  const bW = 300;
  const bH = 72;
  const gap = 30;
  const totalBadgeW = badges.length * bW + (badges.length - 1) * gap;
  let bStartX = (W - totalBadgeW) / 2;

  badges.forEach(b => {
    roundRect(ctx, bStartX, badgeY, bW, bH, 36);
    ctx.fillStyle = b.bg;
    ctx.fill();
    ctx.strokeStyle = b.border;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = b.text;
    ctx.font = 'bold 36px Tahoma, Arial';
    ctx.fillText(b.label, bStartX + bW / 2, badgeY + bH / 2);
    bStartX += bW + gap;
  });

  // ── Footer ──
  const footerY = H - 160;
  const footGrad = ctx.createLinearGradient(120, 0, W - 120, 0);
  footGrad.addColorStop(0, 'transparent');
  footGrad.addColorStop(0.3, LINE);
  footGrad.addColorStop(0.7, LINE);
  footGrad.addColorStop(1, 'transparent');
  ctx.strokeStyle = footGrad;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(120, footerY); ctx.lineTo(W - 120, footerY); ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = 'bold 40px Tahoma, Arial';
  ctx.fillText('قاعة أفراح آل سلهب', W / 2, footerY + 55);

  // ── Gold bottom band ──
  const botGrad = ctx.createLinearGradient(0, 0, W, 0);
  botGrad.addColorStop(0, GOLD);
  botGrad.addColorStop(0.5, LINE);
  botGrad.addColorStop(1, GOLD);
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, H - 18, W, 18);

  return canvas;
}

interface EventCardDownloadProps {
  booking: Booking;
  size?: ButtonProps['size'];
}

export default function EventCardDownload({ booking, size = 'sm' }: EventCardDownloadProps) {
  const [loading, setLoading] = useState(false);

  const handleDownload = () => {
    setLoading(true);
    setTimeout(() => {
      const canvas = drawCard(booking);
      const link = document.createElement('a');
      const safeName = booking.event_name.replace(/\s+/g, '-');
      link.download = `${safeName}-${booking.date}.jpg`;
      link.href = canvas.toDataURL('image/jpeg', 1.0);
      link.click();
      setLoading(false);
    }, 20);
  };

  return (
    <Button
      size={size}
      variant="outline"
      onClick={handleDownload}
      disabled={loading}
      className="gap-1.5 font-body shrink-0"
      title="تحميل بطاقة الفعالية"
    >
      <Download size={14} />
      {loading ? '...' : 'بطاقة'}
    </Button>
  );
}