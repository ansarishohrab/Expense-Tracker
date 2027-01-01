import React, { useState, useMemo } from 'react';
import { ExpenseItem, FilterConfig } from '../types';
import { formatINR } from '../utils/currency';
import { extractYearMonth, formatLocalDateYMD } from '../utils/date';
import { groupExpensesByDate } from '../utils/grouping';
import { getCategoryMeta } from './CategoryBadge';
import { useToday } from './useToday';
import { buildExpensesCsv } from '../utils/csv';
import { CATEGORIES, PAYMENT_METHODS } from '../utils/validation';
import { pluralize } from '../utils/plural';
import {
  Search,
  SlidersHorizontal,
  ChevronDown,
  Trash2,
  Pencil,
  Download,
  Plus,
  Sparkles,
  IndianRupee,
  X,
} from 'lucide-react';

interface ExpenseListProps {
  expenses: ExpenseItem[];
  loading: boolean;
  onAddExpense: () => void;
  onEditExpense: (item: ExpenseItem) => void;
  onDeleteExpense: (id: string, title: string) => void;
  onSeedSampleData: () => void;
  seeding: boolean;
}

type SortOption = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc' | 'title-asc';

const PAGE_SIZE = 30;

const inputClass =
  'w-full min-w-0 pl-3 pr-9 py-2.5 bg-white rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-800 focus:ring-1 focus:ring-slate-800 transition-colors';

/**
 * Simple date-grouped expense list. Search, filters, sorting and CSV export
 * live behind a collapsed "Search & filters" toggle so the default view is
 * just your expenses.
 */
export const ExpenseList: React.FC<ExpenseListProps> = ({
  expenses,
  loading,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onSeedSampleData,
  seeding,
}) => {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<FilterConfig>({
    search: '',
    category: 'all',
    paymentMethod: 'all',
    dateRange: 'all',
  });
  const [sort, setSort] = useState<SortOption>('date-desc');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  // Fresh date across midnight / New Year, so "This Month" and the
  // Today/Yesterday labels roll into January without a reload.
  const today = useToday();

  // Filter dropdowns always list every category / payment method (shared
  // lists), plus any legacy values present in the data (e.g. old "UPI / GPay").
  const categories = useMemo(() => {
    const extras = expenses
      .map((e) => e.category)
      .filter((c) => c && !(CATEGORIES as readonly string[]).includes(c));
    return [...CATEGORIES, ...Array.from(new Set(extras)).sort()];
  }, [expenses]);

  const paymentMethods = useMemo(() => {
    const extras = expenses
      .map((e) => e.paymentMethod)
      .filter((m) => m && !PAYMENT_METHODS.includes(m));
    return [...PAYMENT_METHODS, ...Array.from(new Set(extras)).sort()];
  }, [expenses]);

  const activeFilterCount =
    (filters.search.trim() ? 1 : 0) +
    (filters.category !== 'all' ? 1 : 0) +
    (filters.paymentMethod !== 'all' ? 1 : 0) +
    (filters.dateRange !== 'all' ? 1 : 0);

  const clearFilters = () => {
    setFilters({ search: '', category: 'all', paymentMethod: 'all', dateRange: 'all' });
    setVisibleCount(PAGE_SIZE);
  };

  const updateFilters = (patch: Partial<FilterConfig>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setVisibleCount(PAGE_SIZE);
  };

  const filteredExpenses = useMemo(() => {
    return expenses.filter((item) => {
      if (filters.search.trim()) {
        const query = filters.search.toLowerCase().trim();
        const haystack = [item.title, item.category, item.notes, item.paymentMethod, item.date]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query) && !item.amount.toString().includes(query)) {
          return false;
        }
      }
      if (filters.category !== 'all' && item.category !== filters.category) return false;
      if (filters.paymentMethod !== 'all' && item.paymentMethod !== filters.paymentMethod) {
        return false;
      }
      if (filters.dateRange !== 'all') {
        const todayStr = formatLocalDateYMD(today);
        const now = today;
        if (filters.dateRange === 'today') {
          if (item.date !== todayStr) return false;
        } else if (filters.dateRange === 'this_week') {
          const weekAgoStr = formatLocalDateYMD(
            new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
          );
          if (item.date < weekAgoStr || item.date > todayStr) return false;
        } else if (filters.dateRange === 'this_month') {
          const ym = extractYearMonth(item.date);
          if (!ym || ym.year !== now.getFullYear() || ym.month !== now.getMonth() || item.date > todayStr) {
            return false;
          }
        } else if (filters.dateRange === 'this_year') {
          const ym = extractYearMonth(item.date);
          if (!ym || ym.year !== now.getFullYear() || item.date > todayStr) return false;
        }
      }
      return true;
    });
  }, [expenses, filters, today]);

  const sortedExpenses = useMemo(() => {
    const list = [...filteredExpenses];
    switch (sort) {
      case 'date-asc':
        list.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
        break;
      case 'amount-desc':
        list.sort((a, b) => (b.amount || 0) - (a.amount || 0));
        break;
      case 'amount-asc':
        list.sort((a, b) => (a.amount || 0) - (b.amount || 0));
        break;
      case 'title-asc':
        list.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
        break;
      default:
        list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    }
    return list;
  }, [filteredExpenses, sort]);

  const visibleExpenses = sortedExpenses.slice(0, visibleCount);
  const isDateSorted = sort === 'date-desc' || sort === 'date-asc';
  const groups = useMemo(
    () => (isDateSorted ? groupExpensesByDate(visibleExpenses, today) : []),
    [visibleExpenses, isDateSorted, today],
  );

  // CSV export (Blob download; formula-looking cells neutralised in buildExpensesCsv)
  const handleExportCSV = () => {
    if (sortedExpenses.length === 0) return;
    const blob = new Blob(['\uFEFF' + buildExpensesCsv(sortedExpenses)], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `expenses_inr_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderRow = (expense: ExpenseItem) => {
    const meta = getCategoryMeta(expense.category);
    const Icon = meta.icon;
    const subText = [expense.category, expense.paymentMethod].filter(Boolean).join(' • ');
    return (
      <li key={expense.id} id={`expense-row-${expense.id}`} className="flex items-center gap-3 px-4 sm:px-5 py-3.5">
        <span
          aria-hidden="true"
          className={`w-10 h-10 shrink-0 rounded-full border flex items-center justify-center ${meta.bg} ${meta.text} ${meta.border}`}
        >
          <Icon className="w-5 h-5" />
        </span>

        <div className="flex-1 min-w-0">
          <p className="font-semibold text-slate-900 leading-snug break-words">{expense.title}</p>
          {subText && <p className="text-xs text-slate-500 mt-0.5 break-words">{subText}</p>}
          {expense.notes && (
            <p className="text-xs text-slate-400 mt-0.5 break-words">{expense.notes}</p>
          )}
        </div>

        <span className="shrink-0 font-bold text-slate-900 whitespace-nowrap">
          {formatINR(expense.amount)}
        </span>

        <span className="shrink-0 inline-flex items-center">
          <button
            type="button"
            onClick={() => onEditExpense(expense)}
            aria-label={`Edit ${expense.title}`}
            title="Edit expense"
            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteExpense(expense.id, expense.title)}
            aria-label={`Delete ${expense.title}`}
            title="Delete expense"
            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </span>
      </li>
    );
  };

  return (
    <section
      id="expense-list-container"
      aria-label="Your expenses"
      className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden"
    >
      {/* Header row: title + search/filters toggle */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4 pb-3">
        <h2 className="text-base font-bold text-slate-900">Your expenses</h2>
        <button
          id="toggle-filters-btn"
          type="button"
          aria-expanded={filtersOpen}
          aria-controls="expense-filters-panel"
          onClick={() => setFiltersOpen((open) => !open)}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors shrink-0"
        >
          <SlidersHorizontal className="w-4 h-4 text-slate-500" />
          Search &amp; filters
          {activeFilterCount > 0 && (
            <span
              aria-label={`${activeFilterCount} active`}
              className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-slate-900 text-white text-[11px] font-bold"
            >
              {activeFilterCount}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform ${filtersOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* Active filter notice (visible even when the panel is collapsed) */}
      {activeFilterCount > 0 && !filtersOpen && (
        <div className="px-4 sm:px-5 pb-3 flex items-center gap-2 text-sm text-slate-600">
          <span>
            Showing {pluralize(sortedExpenses.length, 'expense')} matching your filters.
          </span>
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 font-medium text-slate-900 underline underline-offset-2"
          >
            <X className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      )}

      {/* Collapsible search / filters / sort / export */}
      {filtersOpen && (
        <div id="expense-filters-panel" className="px-4 sm:px-5 pb-4 space-y-3 border-b border-slate-100">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              id="search-expenses-input"
              aria-label="Search expenses"
              type="text"
              value={filters.search}
              onChange={(e) => updateFilters({ search: e.target.value })}
              placeholder="Search expenses, categories, or amounts..."
              className={`${inputClass} pl-9 pr-14`}
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => updateFilters({ search: '' })}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
              >
                Clear
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-[1.15fr_1.35fr_0.85fr_1.1fr] gap-2">
            <label className="block">
              <span className="sr-only">Filter by category</span>
              <select
                id="filter-category-select"
                value={filters.category}
                onChange={(e) => updateFilters({ category: e.target.value })}
                className={inputClass}
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="sr-only">Filter by payment method</span>
              <select
                id="filter-payment-select"
                value={filters.paymentMethod}
                onChange={(e) => updateFilters({ paymentMethod: e.target.value })}
                className={inputClass}
              >
                <option value="all">All Payment Modes</option>
                {paymentMethods.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="sr-only">Filter by date range</span>
              <select
                id="filter-date-select"
                value={filters.dateRange}
                onChange={(e) =>
                  updateFilters({ dateRange: e.target.value as FilterConfig['dateRange'] })
                }
                className={inputClass}
              >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="this_week">Past 7 Days</option>
                <option value="this_month">This Month</option>
                <option value="this_year">This Year</option>
              </select>
            </label>

            <label className="block">
              <span className="sr-only">Sort expenses</span>
              <select
                id="sort-expenses-select"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as SortOption);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={inputClass}
              >
                <option value="date-desc">Newest first</option>
                <option value="date-asc">Oldest first</option>
                <option value="amount-desc">Amount: high to low</option>
                <option value="amount-asc">Amount: low to high</option>
                <option value="title-asc">Name A–Z</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              id="export-csv-btn"
              type="button"
              onClick={handleExportCSV}
              disabled={sortedExpenses.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-slate-500" />
              Export CSV
            </button>
            {activeFilterCount > 0 && (
              <button
                id="reset-all-filters-btn"
                type="button"
                onClick={clearFilters}
                className="text-sm text-slate-500 hover:text-slate-900 underline underline-offset-2"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>
      )}

      {/* List body */}
      {loading ? (
        <ul className="divide-y divide-slate-100" aria-label="Loading expenses">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={`skeleton-${i}`} className="flex items-center gap-3 px-4 sm:px-5 py-3.5 animate-pulse">
              <span className="w-10 h-10 rounded-full bg-slate-200 shrink-0" />
              <span className="flex-1 space-y-2">
                <span className="block h-4 w-36 max-w-full bg-slate-200 rounded" />
                <span className="block h-3 w-24 max-w-full bg-slate-100 rounded" />
              </span>
              <span className="h-5 w-16 bg-slate-200 rounded shrink-0" />
            </li>
          ))}
        </ul>
      ) : sortedExpenses.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto mb-3 text-slate-500">
            <IndianRupee className="w-6 h-6 text-slate-600" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 mb-1">
            {expenses.length === 0 ? 'No expenses yet' : 'No expenses match your filters'}
          </h3>
          <p className="text-sm text-slate-500 mb-5 max-w-sm mx-auto leading-relaxed">
            {expenses.length === 0
              ? 'Add your first expense to start tracking where your money goes.'
              : 'Try a different search or clear the filters.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {expenses.length === 0 ? (
              <>
                <button
                  id="empty-state-add-btn"
                  type="button"
                  onClick={onAddExpense}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Add your first expense
                </button>
                <button
                  id="empty-state-seed-btn"
                  type="button"
                  onClick={onSeedSampleData}
                  disabled={seeding}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  {seeding ? 'Loading samples...' : 'Try sample data'}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      ) : isDateSorted ? (
        groups.map((group) => (
          <div key={group.date || 'no-date'}>
            <div className="flex items-baseline justify-between gap-3 px-4 sm:px-5 pt-4 pb-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </h3>
              <span className="text-xs font-medium text-slate-400 whitespace-nowrap">
                {formatINR(group.total)}
              </span>
            </div>
            <ul className="divide-y divide-slate-100">{group.items.map(renderRow)}</ul>
          </div>
        ))
      ) : (
        <ul className="divide-y divide-slate-100">{visibleExpenses.map(renderRow)}</ul>
      )}

      {/* Load more instead of pagination */}
      {!loading && sortedExpenses.length > visibleCount && (
        <div className="px-4 sm:px-5 py-4 border-t border-slate-100 text-center">
          <button
            type="button"
            onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            Show more ({sortedExpenses.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </section>
  );
};
