import type { ExpenseItem } from '../types';

/**
 * Escape one CSV cell. Cells starting with =, +, -, @ (or tab/CR before them)
 * are prefixed with a single quote so spreadsheet apps treat them as text,
 * not formulas (CSV/formula injection).
 */
export function escapeCsvCell(value: string | number): string {
  let text = String(value ?? '');
  if (/^[\t\r]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildExpensesCsv(expenses: ExpenseItem[]): string {
  const headers = ['Doc ID', 'Date', 'Description', 'Category', 'Payment Method', 'Amount (INR)', 'Notes'];
  const rows = expenses.map((exp) =>
    [
      escapeCsvCell(exp.id),
      escapeCsvCell(exp.date),
      escapeCsvCell(exp.title),
      escapeCsvCell(exp.category),
      escapeCsvCell(exp.paymentMethod || ''),
      exp.amount.toFixed(2),
      escapeCsvCell(exp.notes || ''),
    ].join(','),
  );
  return [headers.join(','), ...rows].join('\n');
}
