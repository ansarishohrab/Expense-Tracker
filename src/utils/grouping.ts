import type { ExpenseItem } from '../types';
import { formatDisplayDate, formatLocalDateYMD } from './date';

export interface ExpenseDateGroup {
  date: string;
  label: string;
  total: number;
  items: ExpenseItem[];
}

/** "Today" / "Yesterday" / "28 Dec 2026" heading for a YYYY-MM-DD date. */
export function dateGroupLabel(date: string, today = new Date()): string {
  const todayStr = formatLocalDateYMD(today);
  if (date === todayStr) return 'Today';
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date === formatLocalDateYMD(yesterday)) return 'Yesterday';
  return formatDisplayDate(date);
}

/**
 * Groups expenses by their date, keeping the order items first appear in
 * (so a date-sorted list stays date-ordered). Each group carries its total.
 */
export function groupExpensesByDate(
  items: ExpenseItem[],
  today = new Date(),
): ExpenseDateGroup[] {
  const groups: ExpenseDateGroup[] = [];
  const byDate = new Map<string, ExpenseDateGroup>();
  for (const item of items) {
    const date = item.date || '';
    let group = byDate.get(date);
    if (!group) {
      group = { date, label: dateGroupLabel(date, today), total: 0, items: [] };
      byDate.set(date, group);
      groups.push(group);
    }
    group.items.push(item);
    group.total += item.amount || 0;
  }
  return groups;
}
