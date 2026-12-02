// Stryker disable StringLiteral: the strings here are CSS classes and wording, which the screenshot and browser tests cover
import { useState } from 'react';
import { CalendarPlus, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { webcalUrl } from '@/lib/calendarFeed';

/** Put the hall's events in the phone's own calendar, where they stay up to date. Closed until asked for. */
export default function SubscribeCalendar({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard (an old browser or an insecure page): the address is also shown in the box below to copy by hand.
    }
  };

  return (
    <details className="mb-5 rounded-xl border border-border/50 bg-card px-4 py-3 font-body text-sm shadow-sm">
      <summary className="flex cursor-pointer items-center gap-2 font-medium text-foreground">
        <CalendarPlus size={16} aria-hidden="true" />
        أضف مناسبات القاعة إلى تقويم هاتفك
      </summary>
      <div className="mt-3 space-y-3">
        <p className="text-muted-foreground">تظهر المناسبات في تقويم الهاتف وتتحدث وحدها كل بضع ساعات. لا تظهر فيها أسماء أو أرقام هواتف.</p>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <a href={webcalUrl(url)}>اشترك من آيفون أو تطبيق التقويم</a>
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={copy} className="gap-1.5">
            <Copy size={14} aria-hidden="true" />
            {copied ? 'تم النسخ' : 'نسخ الرابط'}
          </Button>
        </div>
        <input
          readOnly
          dir="ltr"
          value={url}
          aria-label="رابط التقويم"
          onFocus={e => e.currentTarget.select()}
          className="w-full rounded-md border border-border bg-muted/40 px-2 py-1.5 text-xs text-muted-foreground"
        />
        <p className="text-xs text-muted-foreground">في تقويم Google: الإعدادات، إضافة تقويم، من عنوان URL، ثم الصق الرابط.</p>
      </div>
    </details>
  );
}
