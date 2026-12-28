import React, { useState, useEffect } from 'react';
import { ExpenseItem } from '../types';
import { formatLocalDateYMD, parseDateToYMD } from '../utils/date';
import { CATEGORIES, PAYMENT_METHODS, validateExpenseFields, ExpenseFieldErrors, MAX_TITLE_LENGTH, MAX_NOTES_LENGTH, MAX_AMOUNT } from '../utils/validation';
import { useModalA11y } from './useModalA11y';
import { IndianRupee, X, Save, AlertCircle } from 'lucide-react';

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: {
    title: string;
    amount: number;
    category: string;
    date: string;
    paymentMethod: string;
    notes?: string;
  }) => Promise<void>;
  editingExpense?: ExpenseItem | null;
  collectionName: string;
}


export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingExpense,
  collectionName,
}) => {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>('Food & Dining');
  const [date, setDate] = useState(() => formatLocalDateYMD(new Date()));
  const [paymentMethod, setPaymentMethod] = useState('UPI / PhonePe');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ExpenseFieldErrors>({});
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen, onClose);

  useEffect(() => {
    if (editingExpense) {
      setTitle(editingExpense.title || '');
      setAmount(editingExpense.amount ? String(editingExpense.amount) : '');
      setCategory(editingExpense.category || 'Food & Dining');
      setDate(editingExpense.date ? parseDateToYMD(editingExpense.date) : formatLocalDateYMD(new Date()));
      setPaymentMethod(editingExpense.paymentMethod || 'UPI / PhonePe');
      setNotes(editingExpense.notes || '');
    } else {
      setTitle('');
      setAmount('');
      setCategory('Food & Dining');
      setDate(formatLocalDateYMD(new Date()));
      setPaymentMethod('UPI / PhonePe');
      setNotes('');
    }
    setError(null);
    setFieldErrors({});
  }, [editingExpense, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = parseFloat(amount);
    const errors = validateExpenseFields({
      title,
      amount: parsedAmount,
      category,
      date,
      paymentMethod,
      notes,
    });
    setFieldErrors(errors);
    const firstInvalid = (['amount', 'title', 'date', 'notes'] as const).find((f) => errors[f]);
    if (firstInvalid) {
      setError('Please fix the highlighted fields below.');
      document.getElementById(`expense-${firstInvalid}-input`)?.focus();
      return;
    }

    try {
      setSubmitting(true);
      await onSave({
        title: title.trim(),
        amount: parsedAmount,
        category,
        date,
        paymentMethod,
        notes: notes.trim(),
      });
      onClose();
    } catch (err: any) {
      console.error('Failed to save expense:', err);
      setError(err?.message || 'Failed to save to Firestore. Please verify permissions.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="add-expense-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div
        ref={dialogRef}
        id="add-expense-modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-expense-modal-title"
        tabIndex={-1}
        className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden outline-none max-h-[92vh] overflow-y-auto"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div>
            <h3 id="add-expense-modal-title" className="text-base font-semibold text-slate-900">
              {editingExpense ? 'Edit Expense Record' : 'Record New Expense'}
            </h3>
            <p className="text-xs text-slate-500">
              Saving to Firestore collection: <span className="font-mono text-slate-700 font-medium">"{collectionName}"</span>
            </p>
          </div>
          <button
            id="close-expense-modal-btn"
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Amount Field with INR Rupee Prefix */}
          <div>
            <label htmlFor="expense-amount-input" className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
              Amount (INR) <span className="text-red-500">*</span>
            </label>
            <div className="relative rounded-lg shadow-xs">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-600">
                <span className="text-lg font-bold font-mono">₹</span>
              </div>
              <input
                id="expense-amount-input"
                type="number"
                step="0.01"
                min="0.01"
                max={MAX_AMOUNT}
                required
                value={amount}
                aria-invalid={!!fieldErrors.amount}
                aria-describedby={fieldErrors.amount ? 'expense-amount-error' : undefined}
                onChange={(e) => { setAmount(e.target.value); setFieldErrors((p) => ({ ...p, amount: undefined })); }}
                placeholder="0.00"
                className="block w-full rounded-lg border border-slate-300 pl-8 pr-4 py-2.5 text-lg font-bold font-mono text-slate-900 placeholder:text-slate-300 focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800 transition-colors"
              />
            </div>
            {fieldErrors.amount ? (
              <p id="expense-amount-error" role="alert" className="text-xs font-medium text-red-600 mt-1.5">{fieldErrors.amount}</p>
            ) : (
              <p className="text-[11px] text-slate-500 mt-1">
                Amount will be saved and displayed in Indian Rupees (₹).
              </p>
            )}
          </div>

          {/* Title / Description */}
          <div>
            <label htmlFor="expense-title-input" className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
              Description / Title <span className="text-red-500">*</span>
            </label>
            <input
              id="expense-title-input"
              type="text"
              required
              maxLength={MAX_TITLE_LENGTH}
              value={title}
              aria-invalid={!!fieldErrors.title}
              aria-describedby={fieldErrors.title ? 'expense-title-error' : undefined}
              onChange={(e) => { setTitle(e.target.value); setFieldErrors((p) => ({ ...p, title: undefined })); }}
              placeholder="e.g. Swiggy, Groceries, Electricity bill"
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
            />
            {fieldErrors.title && (
              <p id="expense-title-error" role="alert" className="text-xs font-medium text-red-600 mt-1.5">{fieldErrors.title}</p>
            )}
          </div>

          {/* Category & Date Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="expense-category-select" className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                Category
              </label>
              <select
                id="expense-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800 bg-white"
              >
                {!(CATEGORIES as readonly string[]).includes(category) && category && (
                  <option value={category}>{category}</option>
                )}
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="expense-date-input" className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                Date
              </label>
              <input
                id="expense-date-input"
                type="date"
                required
                max={formatLocalDateYMD(new Date())}
                value={date}
                aria-invalid={!!fieldErrors.date}
                aria-describedby={fieldErrors.date ? 'expense-date-error' : undefined}
                onChange={(e) => { setDate(e.target.value); setFieldErrors((p) => ({ ...p, date: undefined })); }}
                className="block w-full min-w-0 box-border rounded-lg border border-slate-300 px-2 sm:px-3 py-2 text-sm text-slate-900 focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800 bg-white"
              />
              {fieldErrors.date && (
                <p id="expense-date-error" role="alert" className="text-xs font-medium text-red-600 mt-1.5">{fieldErrors.date}</p>
              )}
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label htmlFor="expense-payment-method-select" className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
              Payment Method
            </label>
            <select
              id="expense-payment-method-select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800 bg-white"
            >
              {!PAYMENT_METHODS.includes(paymentMethod) && paymentMethod && (
                <option value={paymentMethod}>{paymentMethod}</option>
              )}
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="expense-notes-input" className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              id="expense-notes-input"
              rows={2}
              maxLength={MAX_NOTES_LENGTH}
              value={notes}
              aria-invalid={!!fieldErrors.notes}
              aria-describedby={fieldErrors.notes ? 'expense-notes-error' : undefined}
              onChange={(e) => { setNotes(e.target.value); setFieldErrors((p) => ({ ...p, notes: undefined })); }}
              placeholder="Add optional comments or invoice number..."
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
            />
            {fieldErrors.notes && (
              <p id="expense-notes-error" role="alert" className="text-xs font-medium text-red-600 mt-1.5">{fieldErrors.notes}</p>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              id="cancel-expense-btn"
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              id="save-expense-btn"
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 active:bg-slate-950 rounded-lg shadow-xs transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {submitting ? 'Saving...' : editingExpense ? 'Update Expense' : 'Save Expense (₹)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
