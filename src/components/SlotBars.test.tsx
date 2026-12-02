import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import SlotBars from './SlotBars';
import { slotsTakenBy, daySlots } from '@/lib/availability';
import { makeBooking } from '@/test/factories';

const bars = (c: HTMLElement) => [...c.querySelectorAll('[data-slot]')];

describe('SlotBars', () => {
  it('draws one bar per slot, in time order, taken ones solid and open ones faint', () => {
    const { container } = render(<SlotBars slots={slotsTakenBy('afternoon')} />);
    expect(bars(container).map(b => b.getAttribute('data-slot'))).toEqual(['lunch', 'afternoon', 'wedding']);
    expect(bars(container).map(b => b.getAttribute('data-open'))).toEqual(['true', 'false', 'true']);
    expect(bars(container).map(b => b.className.includes('opacity-25'))).toEqual([true, false, true]);
  });

  it('is hidden from screen readers, because the words next to it say the same', () => {
    const { container } = render(<SlotBars slots={slotsTakenBy('lunch')} />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('takes its size and place from the caller', () => {
    const { container } = render(<SlotBars slots={slotsTakenBy('lunch')} bar="h-1 w-3" className="absolute bottom-1" />);
    expect(container.firstElementChild!.className).toContain('absolute bottom-1');
    expect(bars(container).every(b => b.className.includes('h-1 w-3'))).toBe(true);
  });

  it('shows the same picture for a booking as the calendar shows for its day', () => {
    for (const slot of ['lunch', 'afternoon', 'wedding', 'full'] as const) {
      const fromBooking = slotsTakenBy(slot).map(s => [s.value, s.open]);
      const fromDay = daySlots([makeBooking({ date: '2026-06-09', time_slot: slot })], '2026-06-09').map(s => [s.value, s.open]);
      expect(fromBooking).toEqual(fromDay);
    }
  });
});

describe('slotsTakenBy', () => {
  it.each([
    ['lunch', [false, true, true]], ['afternoon', [true, false, true]], ['wedding', [true, true, false]], ['full', [false, false, false]],
  ] as const)('a %s booking leaves %j open', (slot, open) => {
    expect(slotsTakenBy(slot).map(s => s.open)).toEqual(open.map(o => o));
  });
  it('carries the words for each slot', () => {
    expect(slotsTakenBy('lunch').map(s => s.label)).toEqual(['ظهراً', 'عصراً', 'مساءً']);
  });
});
