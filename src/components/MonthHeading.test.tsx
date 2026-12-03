import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonthHeading from './MonthHeading';

describe('MonthHeading', () => {
  it('reads as the month name and year only, with the number kept out of what a screen reader says', () => {
    render(<div className="relative isolate"><MonthHeading month={new Date(2026, 11, 1)} /></div>);
    expect(screen.getByRole('heading', { level: 3, name: 'كانون الأول 2026' })).toBeInTheDocument();
    const number = document.querySelector('[data-month-number]')!;
    expect(number).toHaveAttribute('data-month-number', '12');
    expect(number).toHaveAttribute('aria-hidden', 'true');
    expect(number).toBeEmptyDOMElement();   // no text of its own: the stylesheet draws the number
  });

  it('shows the number of the month, 1 for January and 12 for December', () => {
    const numbers = [0, 5, 11].map(m => {
      const { container, unmount } = render(<div><MonthHeading month={new Date(2027, m, 15)} /></div>);
      const text = container.querySelector('[data-month-number]')!.getAttribute('data-month-number');
      unmount();
      return text;
    });
    expect(numbers).toEqual(['1', '6', '12']);
  });

  it('passes its class to the heading and keeps the number faint and behind it', () => {
    render(<div><MonthHeading month={new Date(2026, 0, 1)} className="text-lg" /></div>);
    expect(screen.getByRole('heading').className).toContain('text-lg');
    const classes = document.querySelector('[data-month-number]')!.className.split(/\s+/);
    expect(classes).toContain('-z-10');
    expect(classes).toContain('text-gold/15');
    expect(classes).toContain('pointer-events-none');
    expect(classes).toContain('before:content-[attr(data-month-number)]');
  });

  it('adds nothing to the heading\'s classes when none are given', () => {
    render(<div><MonthHeading month={new Date(2026, 0, 1)} /></div>);
    expect(screen.getByRole('heading').className.trim()).toBe('mb-3 text-center');
  });
});
