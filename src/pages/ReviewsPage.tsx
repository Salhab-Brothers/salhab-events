// Stryker disable StringLiteral: the strings here are CSS classes and wording, which the screenshot and browser tests cover
import { SUCCESS_BOX } from '@/lib/look';
import { useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Star, Send, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { entities } from '@/api/api';
import { formatDayMonthYear } from '@/lib/levantineMonths';
import Captcha from '@/components/Captcha';
import { honeypotTripped } from '@/lib/honeypot';
import { captchaSiteKey, sendPublic } from '@/lib/publicSubmit';

const starClass = (filled: boolean) =>
  filled ? 'fill-gold text-gold' : 'text-muted-foreground/40';

/** Read-only stars (a rating that was already given). */
function StarDisplay({ value }: { value: number }) {
  return (
    <div className="flex gap-1" role="img" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map(s => <Star key={s} size={16} className={starClass(s <= value)} />)}
    </div>
  );
}

/** Clickable stars for choosing a rating. */
function StarInput({ value, onChange }: { value: number; onChange: (rating: number) => void }) {
  return (
    <div className="flex" role="group" aria-labelledby="review-rating-heading">
      {[1, 2, 3, 4, 5].map(s => (
        <button
          key={s}
          type="button"
          aria-label={`${s} من 5`}
          aria-pressed={s === value}
          onClick={() => onChange(s)}
          className="rounded p-1.5 transition-transform hover:scale-110 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Star size={28} className={starClass(s <= value)} />
        </button>
      ))}
    </div>
  );
}

interface ReviewForm {
  reviewer_name: string;
  event_name: string;
  rating: number;
  comment: string;
  event_date: string;
}

const EMPTY_FORM: ReviewForm = { reviewer_name: '', event_name: '', rating: 0, comment: '', event_date: '' };

export default function ReviewsPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState<ReviewForm>(EMPTY_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [captchaRound, setCaptchaRound] = useState(0);

  // The summary counts up to 200 reviews; the list below shows the newest 50.
  const { data: reviews = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['reviews'],
    queryFn: () => entities.Review.list('-created_date', 200),
    // The database client already tries a failed read four times; trying all of that again would keep a person waiting about 16 seconds.
    retry: false,
  });

  const createMutation = useMutation({
    mutationFn: (data: ReviewForm) => sendPublic('review', { ...data, event_date: data.event_date || null },
      token, row => entities.Review.create(row)),
    // A captcha token works once; ask for a fresh one.
    onSettled: () => { setToken(null); setCaptchaRound(n => n + 1); },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reviews'] });
      setSubmitted(true);
      setForm(EMPTY_FORM);
      setTimeout(() => setSubmitted(false), 8000);
    },
  });

  const avgRating = reviews.length
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : 0;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.rating) return;
    // Honeypot: bots fill the hidden field; pretend success and drop it.
    if (honeypotTripped(e.currentTarget)) { setSubmitted(true); return; }
    createMutation.mutate(form);
  };

  return (
    <div className="animate-fade-in mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl sm:text-3xl text-foreground mb-1">التقييمات والمراجعات</h1>
        <p className="font-body text-muted-foreground text-sm">شاركنا رأيك في تجربتك في قاعة أفراح آل سلهب</p>
      </div>

      {/* Summary */}
      {reviews.length > 0 && (
        <div className="bg-card border border-border/50 rounded-2xl p-4 sm:p-5 mb-6 flex flex-col items-center gap-4 sm:flex-row sm:gap-6 shadow-sm">
          <div className="text-center">
            <p className="font-heading font-bold text-4xl text-gold">{avgRating.toFixed(1)}</p>
            <StarDisplay value={Math.round(avgRating)} />
            <p className="text-xs font-body text-muted-foreground mt-1">{reviews.length} تقييم</p>
          </div>
          <div className="w-full min-w-0 flex-1 space-y-1.5">
            {[5, 4, 3, 2, 1].map(s => {
              const count = reviews.filter(r => r.rating === s).length;
              const pct = (count / reviews.length) * 100;
              return (
                <div key={s} className="flex items-center gap-2">
                  <span className="text-xs font-body text-muted-foreground w-4 text-center">{s}</span>
                  <Star size={10} className="fill-gold text-gold shrink-0" />
                  <div className="h-2 min-w-0 flex-1 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-gold rounded-full transition-[width]" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs font-body text-muted-foreground w-4 text-center">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Form */}
      <div className="bg-card border border-border/50 rounded-2xl p-4 sm:p-6 shadow-sm mb-6">
        <h2 className="font-heading font-bold text-base text-foreground mb-4 flex items-center gap-2">
          <MessageSquare size={18} className="text-primary" />
          أضف تقييمك
        </h2>
        {submitted && (
          <div role="status" className={`p-3 mb-4 ${SUCCESS_BOX}`}>
            <p className="text-sm font-body font-medium">✓ شكراً! تم إرسال تقييمك وسيظهر بعد مراجعة الإدارة</p>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="review-name" className="font-body text-sm font-medium">اسمك *</Label>
              <Input
                id="review-name"
                required
                value={form.reviewer_name}
                onChange={e => setForm(f => ({ ...f, reviewer_name: e.target.value }))}
                className="font-body"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="review-event" className="font-body text-sm font-medium">اسم المناسبة</Label>
              <Input
                id="review-event"
                placeholder="اختياري"
                value={form.event_name}
                onChange={e => setForm(f => ({ ...f, event_name: e.target.value }))}
                className="font-body"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <p id="review-rating-heading" className="font-body text-sm font-medium">التقييم *</p>
            <StarInput value={form.rating} onChange={v => setForm(f => ({ ...f, rating: v }))} />
            {!form.rating && <p className="text-xs text-muted-foreground font-body">اختر عدد النجوم</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="review-comment" className="font-body text-sm font-medium">تعليقك (اختياري)</Label>
            <Textarea
              id="review-comment"
              placeholder="شاركنا تجربتك..."
              value={form.comment}
              onChange={e => setForm(f => ({ ...f, comment: e.target.value }))}
              className="font-body resize-none"
              rows={3}
            />
          </div>

          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <Captcha key={captchaRound} onToken={setToken} />
          {createMutation.isError && (
            <p role="alert" className="text-sm font-body text-destructive">تعذّر إرسال التقييم. حاول مرة أخرى.</p>
          )}
          {!!captchaSiteKey() && !token && !createMutation.isPending && !!form.rating && (
            <p className="text-xs font-body text-muted-foreground">أكمل التحقق أعلاه لتفعيل زر الإرسال</p>
          )}
          <Button type="submit" disabled={!form.rating || createMutation.isPending || (!!captchaSiteKey() && !token)} className="w-full font-body gap-2 sm:w-auto">
            <Send size={15} />
            {createMutation.isPending ? 'جارٍ الإرسال...' : 'إرسال التقييم'}
          </Button>
        </form>
      </div>

      {/* Reviews list */}
      <div className="space-y-3">
        {reviews.slice(0, 50).map(r => (
          <div key={r.id} className="bg-card border border-border/50 rounded-xl p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2 mb-2">
              <div>
                <p className="font-heading font-bold text-sm text-foreground">{r.reviewer_name}</p>
                {r.event_name && <p className="text-xs font-body text-muted-foreground">{r.event_name}</p>}
              </div>
              <div className="flex flex-col items-end gap-1">
                <StarDisplay value={r.rating} />
                <p className="text-xs font-body text-muted-foreground">
                  {formatDayMonthYear(r.created_date)}
                </p>
              </div>
            </div>
            {r.comment && <p className="text-sm font-body text-muted-foreground leading-relaxed">{r.comment}</p>}
          </div>
        ))}
        {isLoading && <p role="status" className="text-center font-body text-muted-foreground py-10">جارٍ التحميل...</p>}
        {isError && (
          <div role="alert" className="py-10 text-center font-body">
            <p className="text-foreground">تعذّر تحميل التقييمات. تحقق من الاتصال وحاول مرة أخرى.</p>
            <button type="button" onClick={() => refetch()} className="mt-2 text-sm text-primary hover:underline">إعادة المحاولة</button>
          </div>
        )}
        {!isLoading && !isError && reviews.length === 0 && (
          <p className="text-center font-body text-muted-foreground py-10">لا توجد تقييمات بعد - كن أول من يقيّم!</p>
        )}
      </div>
    </div>
  );
}