import type { ExpenseItem } from '../types';
import { extractYearMonth, formatLocalDateYMD } from './date';

export interface MonthSummary {
  monthTotal: number;
  monthCount: number;
  todayTotal: number;
  average: number;
  highest: ExpenseItem | null;
}

/**
 * Hero numbers for the calendar month containing `now`. Dates go
 * through extractYearMonth, so legacy imported rows (e.g. "01-Jan-27")
 * count toward the right month, and January 2027 never picks up
 * December 2026 (or January 2026) rows.
 */
export function monthSummary(expenses: ExpenseItem[], now = new Date()): MonthSummary {
  const currYear = now.getFullYear();
  const currMonth = now.getMonth();
  const todayStr = formatLocalDateYMD(now);

  let monthTotal = 0;
  let monthCount = 0;
  let todayTotal = 0;
  let highest: ExpenseItem | null = null;

  for (const item of expenses) {
    const ym = extractYearMonth(item.date);
    if (ym && ym.year === currYear && ym.month === currMonth) {
      monthTotal += item.amount || 0;
      monthCount += 1;
    }
    if (item.date === todayStr) todayTotal += item.amount || 0;
    if (!highest || item.amount > highest.amount) highest = item;
  }

  return {
    monthTotal,
    monthCount,
    todayTotal,
    average: monthCount > 0 ? monthTotal / monthCount : 0,
    highest,
  };
}
