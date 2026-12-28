import { formatLocalDateYMD } from './date';

/** Shared limits — keep in sync with firestore.rules. */
export const MAX_TITLE_LENGTH = 120;
export const MAX_NOTES_LENGTH = 500;
export const MAX_AMOUNT = 10_000_000; // ₹1 crore

// Note: legacy records may still carry "UPI / GPay"; the form and filters
// add such values back as extra options so old data stays editable/filterable.
export const DEFAULT_PAYMENT_METHOD = 'UPI / Google Pay';

export const PAYMENT_METHODS = [
  'UPI / Google Pay',
  'UPI / PhonePe',
  'UPI / Paytm',
  'Amazon Pay / UPI',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Cash',
  'Auto Debit (ECS)',
  'Other',
];

export const CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Shopping',
  'Bills & Utilities',
  'Travel & Transport',
  'Entertainment',
  'Healthcare',
  'Education',
  'Investments',
  'Personal Care',
  'Office & Work',
  'Others',
] as const;

export interface ExpenseInput {
  title: string;
  amount: number;
  category: string;
  date: string;
  paymentMethod: string;
  notes?: string;
}

export type ExpenseFieldErrors = Partial<Record<'title' | 'amount' | 'date' | 'notes', string>>;

/** Per-field errors so the form can show each message next to its input. */
export function validateExpenseFields(input: ExpenseInput, today = formatLocalDateYMD(new Date())): ExpenseFieldErrors {
  const errors: ExpenseFieldErrors = {};
  const title = input.title.trim();
  if (!title) errors.title = 'Please provide a title or merchant for this expense.';
  else if (title.length > MAX_TITLE_LENGTH) errors.title = `Title must be ${MAX_TITLE_LENGTH} characters or less.`;
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    errors.amount = 'Please enter a valid amount greater than ₹0.';
  } else if (input.amount > MAX_AMOUNT) {
    errors.amount = `Amount must be ₹${MAX_AMOUNT.toLocaleString('en-IN')} or less.`;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    errors.date = 'Please choose a valid date.';
  } else {
    const parsed = new Date(`${input.date}T12:00:00`);
    if (Number.isNaN(parsed.getTime()) || formatLocalDateYMD(parsed) !== input.date) {
      errors.date = 'Please choose a valid date.';
    } else if (input.date > today) {
      errors.date = 'Expense date cannot be in the future. Please pick today or an earlier date.';
    }
  }
  if ((input.notes ?? '').trim().length > MAX_NOTES_LENGTH) {
    errors.notes = `Notes must be ${MAX_NOTES_LENGTH} characters or less.`;
  }
  return errors;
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
