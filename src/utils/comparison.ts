import { extractYearMonth } from './date';

export type MonthComparisonDirection =
  | 'up' // spent more than last month
  | 'down' // spent less than last month
  | 'same' // identical totals
  | 'no-previous' // spending this month, nothing last month to compare with
  | 'none'; // no spending in either month — nothing to show

export interface MonthComparison {
  currentTotal: number;
  previousTotal: number;
  /** 0-indexed month of the previous month (11 = December). */
  previousMonth: number;
  previousYear: number;
  /** Signed % change vs last month, or null when it cannot be computed. */
  percentChange: number | null;
  direction: MonthComparisonDirection;
}

/**
 * This month's spending vs last month's — the comparison the old
 * dashboard showed and the simple UI dropped. Dates go through
 * extractYearMonth, so legacy imported rows (e.g. "30-Nov-26")
 * count toward the right month.
 */
export function monthComparison(
  expenses: ReadonlyArray<{ amount?: number; date: string }>,
  now = new Date(),
): MonthComparison {
  const currYear = now.getFullYear();
  const currMonth = now.getMonth();
  const previousMonth = currMonth === 0 ? 11 : currMonth - 1;
  const previousYear = currMonth === 0 ? currYear - 1 : currYear;

  let currentTotal = 0;
  let previousTotal = 0;
  for (const item of expenses) {
    const ym = extractYearMonth(item.date);
    if (!ym) continue;
    if (ym.year === currYear && ym.month === currMonth) {
      currentTotal += item.amount || 0;
    } else if (ym.year === previousYear && ym.month === previousMonth) {
      previousTotal += item.amount || 0;
    }
  }

  let direction: MonthComparisonDirection;
  let percentChange: number | null = null;
  if (currentTotal === 0 && previousTotal === 0) {
    direction = 'none';
  } else if (previousTotal === 0) {
    direction = 'no-previous';
  } else {
    percentChange = ((currentTotal - previousTotal) / previousTotal) * 100;
    // Compare to the paisa so float dust never reads as a change.
    const diffPaise = Math.round((currentTotal - previousTotal) * 100);
    direction = diffPaise > 0 ? 'up' : diffPaise < 0 ? 'down' : 'same';
    if (direction === 'same') percentChange = 0;
  }

  return { currentTotal, previousTotal, previousMonth, previousYear, percentChange, direction };
}
