// Stryker disable StringLiteral: the strings here are CSS classes and wording, which the screenshot and browser tests cover
import { REQUEST_STATUS } from '@/lib/look';
import { useEffect, useState, useCallback } from 'react';
import { Check, Trash2, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDialog } from '@/components/useDialog';
import { entities } from '@/api/api';
import type { Review } from '@/types';

/** `onChanged` runs after an approve or a delete, so the tab's pending count can follow. */
export default function ReviewModeration({ onChanged }: { onChanged?: () => void }) {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const { confirm, dialog } = useDialog();

  const load = useCallback(async () => {
    try {
      setReviews(await entities.Review.list('-created_date', 200));
    } catch (err) {
      console.error('Failed to load reviews', err);
      setError('تعذّر تحميل التقييمات');
    }
  }, []);

  // Stryker disable next-line ArrayDeclaration: load never changes, so the effect runs once either way
  useEffect(() => { load(); }, [load]);

  const act = async (id: string, fn: () => Promise<unknown>) => {
    setError('');
    setBusy(id);
    try { await fn(); } catch (err) {
      console.error('Review action failed', err);
      setError('تعذّر تنفيذ العملية');
    }
    setBusy(null);
    await load();
    onChanged?.();
  };

  const remove = async (r: Review) => {
    if (await confirm('حذف هذا التقييم؟')) await act(r.id, () => entities.Review.delete(r.id));
  };

  if (error && !reviews) return <p role="alert" className="text-sm font-body text-destructive">{error}</p>;
  if (!reviews) return <p role="status" className="font-body text-muted-foreground text-sm">جارٍ التحميل...</p>;
  if (reviews.length === 0) return <p className="font-body text-muted-foreground text-sm">لا توجد تقييمات</p>;

  // What waits for a decision comes first, newest first; the rest keep the order they came in.
  const ordered = [...reviews.filter(r => !r.approved), ...reviews.filter(r => r.approved)];

  return (
    <div className="space-y-3">
      {error && <p role="alert" className="text-sm font-body text-destructive">{error}</p>}
      {ordered.map((r) => (
        <div key={r.id} className="bg-card border border-border/50 rounded-xl p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="font-body font-semibold text-sm">{r.reviewer_name}</span>
              <span className="flex items-center gap-0.5 text-gold text-xs"><Star size={11} className="fill-gold" />{r.rating}</span>
              {!r.approved && (
                <span className={REQUEST_STATUS.pending}>بانتظار المراجعة</span>
              )}
            </div>
            {r.event_name && <p className="text-xs text-muted-foreground font-body">{r.event_name}</p>}
            {r.comment && <p className="text-sm font-body mt-1 break-words">{r.comment}</p>}
          </div>
          <div className="flex gap-1.5 sm:shrink-0">
            {!r.approved && (
              <Button size="sm" disabled={busy === r.id} onClick={() => act(r.id, () => entities.Review.update(r.id, { approved: true }))} className="gap-1">
                <Check size={14} /> {busy === r.id ? '...' : 'قبول'}
              </Button>
            )}
            <Button size="sm" variant="outline" disabled={busy === r.id} aria-label={`حذف تقييم ${r.reviewer_name}`} onClick={() => remove(r)}>
              <Trash2 size={14} />
            </Button>
          </div>
        </div>
      ))}
      {dialog}
    </div>
  );
}
