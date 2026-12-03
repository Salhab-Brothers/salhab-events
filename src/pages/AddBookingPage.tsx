// Stryker disable StringLiteral: the strings here are CSS classes and wording, which the screenshot and browser tests cover
import { SUCCESS_BOX } from '@/lib/look';
import { useState, type FormEvent } from 'react';
import { format } from 'date-fns';
import { CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { entities } from '@/api/api';
import IslamicDateWarning from '@/components/IslamicDateWarning';
import ConflictDialog from '@/components/ConflictDialog';
import { DiwanCheckbox, SlotPicker } from '@/components/FormControls';
import { normalizeSlot } from '@/lib/data';
import { isValidPhone, PHONE_ERROR } from '@/lib/phone';
import type { Booking, BookingInput } from '@/types';



const EMPTY_FORM: BookingInput = {
  date: '', event_name: '', time_slot: 'lunch', person_name: '', phone: '', notes: '', book_diwan: false,
};

const formFromBooking = (b: Booking): BookingInput => ({
  date: b.date,
  event_name: b.event_name,
  time_slot: normalizeSlot(b.time_slot),
  person_name: b.person_name,
  phone: b.phone ?? '',
  notes: b.notes ?? '',
  book_diwan: b.book_diwan,
});

interface AddBookingPageProps {
  bookings: Booking[];
  onBookingAdded: () => void;
  editingBooking: Booking | null;
  onCancel: () => void;
}

export default function AddBookingPage({ bookings, onBookingAdded, editingBooking, onCancel }: AddBookingPageProps) {
  const [form, setForm] = useState<BookingInput>(() =>
    editingBooking ? formFromBooking(editingBooking) : EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [phoneError, setPhoneError] = useState(false);
  const [conflicts, setConflicts] = useState<Booking[] | null>(null); // null = no modal

  const set = <K extends keyof BookingInput>(key: K, val: BookingInput[K]) => setForm(f => ({ ...f, [key]: val }));

  const findConflicts = () => {
    const newSlot = normalizeSlot(form.time_slot);
    return bookings.filter(b => {
      if (b.status === 'cancelled') return false;
      if (editingBooking && b.id === editingBooking.id) return false;
      if (b.date !== form.date) return false;
      const bSlot = normalizeSlot(b.time_slot);
      // full conflicts with everything; same slot conflicts with itself
      if (bSlot === 'full' || newSlot === 'full') return true;
      return bSlot === newSlot;
    });
  };

  const saveBooking = async () => {
    setLoading(true);
    setError('');
    try {
      if (editingBooking) {
        // An edit keeps the booking's status (a cancelled booking stays cancelled until the admin says otherwise).
        await entities.Booking.update(editingBooking.id, { ...form });
      } else {
        await entities.Booking.create({ ...form, status: 'confirmed' });
      }
    } catch (err) {
      console.error('Save booking failed', err);
      setError('تعذّر حفظ الحجز. حاول مرة أخرى.');
      setLoading(false);
      setConflicts(null);
      return;
    }
    setLoading(false);
    setConflicts(null);
    setSuccess(true);
    onBookingAdded();
    if (!editingBooking) {
      setForm(EMPTY_FORM);
      setTimeout(() => setSuccess(false), 3000);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidPhone(form.phone)) { setPhoneError(true); return; }
    const found = findConflicts();
    if (found.length > 0) {
      setConflicts(found);
      return;
    }
    await saveBooking();
  };

  return (
    <div className="animate-fade-in mx-auto max-w-2xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl sm:text-3xl text-foreground mb-1">
          {editingBooking ? 'تعديل الحجز' : 'إضافة حجز جديد'}
        </h1>
        <p className="font-body text-muted-foreground text-sm">أدخل تفاصيل المناسبة للحجز</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-card border border-border/50 rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <Label htmlFor="add-date" className="font-body text-sm font-medium">التاريخ *</Label>
            <Input
              id="add-date"
              type="date"
              required
              value={form.date}
              onChange={e => { set('date', e.target.value); setConflicts(null); }}
              className="font-body"
              // A new booking cannot be in the past, but an old one can still be corrected.
              min={editingBooking ? undefined : format(new Date(), 'yyyy-MM-dd')}
            />
          </div>
          <div className="space-y-1.5">
            <p id="add-slot-heading" className="font-body text-sm font-medium">الوقت *</p>
            <SlotPicker value={form.time_slot} onChange={slot => { set('time_slot', slot); setConflicts(null); }} labelId="add-slot-heading" />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="add-event" className="font-body text-sm font-medium">اسم المناسبة *</Label>
          <Input
            id="add-event"
            required
            placeholder="مثال: عرس أبو محمد، تجمع آل سلهب"
            value={form.event_name}
            onChange={e => set('event_name', e.target.value)}
            className="font-body"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <Label htmlFor="add-person" className="font-body text-sm font-medium">اسم الشخص المسؤول *</Label>
            <Input
              id="add-person"
              required
              value={form.person_name}
              onChange={e => set('person_name', e.target.value)}
              className="font-body"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="add-phone" className="font-body text-sm font-medium">رقم الهاتف *</Label>
            <Input
              id="add-phone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              required
              placeholder="05xxxxxxxx"
              value={form.phone}
              onChange={e => { set('phone', e.target.value); setPhoneError(false); }}
              aria-invalid={phoneError}
              aria-describedby={phoneError ? 'add-phone-error' : undefined}
              className="font-body"
              dir="ltr"
            />
            {phoneError && <p id="add-phone-error" role="alert" className="text-sm font-body text-destructive">{PHONE_ERROR}</p>}
          </div>
        </div>

        <DiwanCheckbox
          id="book_diwan"
          checked={!!form.book_diwan}
          onChange={checked => set('book_diwan', checked)}
          hint="يشمل الحجز ديوان آل سلهب"
        />

        <div className="space-y-1.5">
          <Label htmlFor="add-notes" className="font-body text-sm font-medium">ملاحظات (اختياري)</Label>
          <Textarea
            id="add-notes"
            placeholder="أي تفاصيل إضافية..."
            value={form.notes}
            onChange={e => set('notes', e.target.value)}
            className="font-body resize-none"
            rows={3}
          />
        </div>

        {/* Islamic date warning */}
        <IslamicDateWarning dateStr={form.date} />

        {/* Conflict dialog */}
        {conflicts && (
          <ConflictDialog
            conflicts={conflicts}
            onOverride={saveBooking}
            onCancel={() => setConflicts(null)}
          />
        )}

        {/* Success */}
        {success && (
          <div role="status" className={`flex items-center gap-3 p-4 ${SUCCESS_BOX}`}>
            <CheckCircle size={18} className="shrink-0" />
            <p className="text-sm font-body font-medium">
              تم {editingBooking ? 'تعديل' : 'إضافة'} الحجز بنجاح!
            </p>
          </div>
        )}

        {error && <p role="alert" className="text-sm font-body text-destructive">{error}</p>}

        <div className="flex gap-3 pt-1">
          {editingBooking && (
            <Button type="button" variant="outline" onClick={onCancel} className="font-body flex-1">
              إلغاء
            </Button>
          )}
          <Button type="submit" disabled={loading} className="font-body flex-1">
            {loading ? 'جارٍ الحفظ...' : editingBooking ? 'حفظ التعديلات' : 'إضافة الحجز'}
          </Button>
        </div>
      </form>
    </div>
  );
}