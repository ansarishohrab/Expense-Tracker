import { formatLocalDateYMD } from './date';

/** Shared limits — keep in sync with firestore.rules. */
export const MAX_TITLE_LENGTH = 120;
export const MAX_NOTES_LENGTH = 500;
export const MAX_AMOUNT = 10_000_000; // ₹1 crore

export const PAYMENT_METHODS = [
  'UPI / PhonePe',
  'UPI / Google Pay',
  'UPI / GPay',
  'UPI / Paytm',
  'Amazon Pay / UPI',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Cash',
  'Auto Debit (ECS)',
  'Other',
];

export interface ExpenseInput {
  title: string;
  amount: number;
  category: string;
  date: string;
  paymentMethod: string;
  notes?: string;
}

/** Returns an error message, or null when the input is valid. */
export function validateExpenseInput(input: ExpenseInput, today = formatLocalDateYMD(new Date())): string | null {
  const title = input.title.trim();
  if (!title) return 'Please provide a title or merchant for this expense.';
  if (title.length > MAX_TITLE_LENGTH) return `Title must be ${MAX_TITLE_LENGTH} characters or less.`;
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return 'Please enter a valid amount greater than ₹0.';
  }
  if (input.amount > MAX_AMOUNT) {
    return `Amount must be ₹${MAX_AMOUNT.toLocaleString('en-IN')} or less.`;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return 'Please choose a valid date.';
  const parsed = new Date(`${input.date}T12:00:00`);
  if (Number.isNaN(parsed.getTime()) || formatLocalDateYMD(parsed) !== input.date) {
    return 'Please choose a valid date.';
  }
  if (input.date > today) return 'Expense date cannot be in the future.';
  if ((input.notes ?? '').trim().length > MAX_NOTES_LENGTH) {
    return `Notes must be ${MAX_NOTES_LENGTH} characters or less.`;
  }
  return null;
}
