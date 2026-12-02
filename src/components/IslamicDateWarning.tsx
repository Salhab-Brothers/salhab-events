// Stryker disable StringLiteral: the strings here are CSS classes and wording, which the screenshot and browser tests cover
import { getIslamicEvents } from '@/lib/islamicDates';
import { HOLIDAY_BOX } from '@/lib/look';

export default function IslamicDateWarning({ dateStr }: { dateStr: string }) {
  if (!dateStr) return null;
  const events = getIslamicEvents(dateStr);
  const first = events[0];
  if (!first) return null;

  return (
    <div className={`flex items-start gap-2.5 rounded-xl border p-3 ${HOLIDAY_BOX}`}>
      <span className="text-lg leading-none mt-0.5">{first.emoji}</span>
      <div className="text-sm font-body">
        <p className="font-semibold">تنبيه: هذا اليوم مناسبة إسلامية</p>
        <ul className="mt-0.5 space-y-0.5">
          {events.map((ev, i) => (
            <li key={i} className="opacity-90">- {ev.label}</li>
          ))}
        </ul>
        <p className="mt-1 text-xs opacity-70">يمكنك المتابعة والحجز في هذا اليوم</p>
      </div>
    </div>
  );
}