import React, { useState, useMemo, useEffect } from 'react';
import { ExpenseItem, SortConfig, FilterConfig } from '../types';
import { formatINR } from '../utils/currency';
import { formatDisplayDate, extractYearMonth, formatLocalDateYMD, formatTime } from '../utils/date';
import { CategoryBadge } from './CategoryBadge';
import { buildExpensesCsv } from '../utils/csv';
import { CATEGORIES, PAYMENT_METHODS } from '../utils/validation';
import { pluralize } from '../utils/plural';
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Trash2,
  Edit3,
  FileCode,
  Download,
  Filter,
  CreditCard,
  Plus,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
} from 'lucide-react';

interface ExpenseTableProps {
  expenses: ExpenseItem[];
  loading: boolean;
  collectionName: string;
  onAddExpense: () => void;
  onEditExpense: (item: ExpenseItem) => void;
  onDeleteExpense: (id: string, title: string) => void;
  onInspectDoc: (item: ExpenseItem) => void;
  onSeedSampleData: () => void;
  seeding: boolean;
  externalSearchFilter?: string;
  onClearExternalSearch?: () => void;
}

export const ExpenseTable: React.FC<ExpenseTableProps> = ({
  expenses,
  loading,
  collectionName,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onInspectDoc,
  onSeedSampleData,
  seeding,
  externalSearchFilter,
  onClearExternalSearch,
}) => {
  const [filters, setFilters] = useState<FilterConfig>({
    search: externalSearchFilter || '',
    category: 'all',
    paymentMethod: 'all',
    dateRange: 'all',
  });

  useEffect(() => {
    if (externalSearchFilter !== undefined) {
      setFilters((prev) => ({ ...prev, search: externalSearchFilter }));
      setPage(1);
    }
  }, [externalSearchFilter]);

  const [sort, setSort] = useState<SortConfig>({
    key: 'date',
    direction: 'desc',
  });

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Filter dropdowns always list every category / payment method (shared
  // lists), plus any legacy values present in the data.
  const categories = useMemo(() => {
    const extras = expenses.map((e) => e.category).filter((c) => c && !(CATEGORIES as readonly string[]).includes(c));
    return [...CATEGORIES, ...Array.from(new Set(extras)).sort()];
  }, [expenses]);

  const paymentMethods = useMemo(() => {
    const extras = expenses.map((e) => e.paymentMethod).filter((m) => m && !PAYMENT_METHODS.includes(m));
    return [...PAYMENT_METHODS, ...Array.from(new Set(extras)).sort()];
  }, [expenses]);

  // Filter logic
  const filteredExpenses = useMemo(() => {
    return expenses.filter((item) => {
      // Search match
      if (filters.search.trim()) {
        const query = filters.search.toLowerCase().trim();
        const matchesTitle = item.title?.toLowerCase().includes(query);
        const matchesCat = item.category?.toLowerCase().includes(query);
        const matchesNotes = item.notes?.toLowerCase().includes(query);
        const matchesPay = item.paymentMethod?.toLowerCase().includes(query);
        const matchesAmt = item.amount.toString().includes(query);
        const matchesDate = item.date?.toLowerCase().includes(query);
        if (!matchesTitle && !matchesCat && !matchesNotes && !matchesPay && !matchesAmt && !matchesDate) {
          return false;
        }
      }

      // Category filter
      if (filters.category !== 'all' && item.category !== filters.category) {
        return false;
      }

      // Payment method filter
      if (filters.paymentMethod !== 'all' && item.paymentMethod !== filters.paymentMethod) {
        return false;
      }

      // Date range filter
      if (filters.dateRange !== 'all') {
        const todayStr = formatLocalDateYMD(new Date());
        const now = new Date();
        const currYear = now.getFullYear();
        const currMonth = now.getMonth();

        if (filters.dateRange === 'today') {
          if (item.date !== todayStr) return false;
        } else if (filters.dateRange === 'this_week') {
          const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          const weekAgoStr = formatLocalDateYMD(weekAgo);
          if (item.date < weekAgoStr || item.date > todayStr) return false;
        } else if (filters.dateRange === 'this_month') {
          const ym = extractYearMonth(item.date);
          if (!ym || ym.year !== currYear || ym.month !== currMonth || item.date > todayStr) {
            return false;
          }
        } else if (filters.dateRange === 'this_year') {
          const ym = extractYearMonth(item.date);
          if (!ym || ym.year !== currYear || item.date > todayStr) {
            return false;
          }
        }
      }

      return true;
    });
  }, [expenses, filters]);

  // Sorting logic
  const sortedExpenses = useMemo(() => {
    const list = [...filteredExpenses];
    list.sort((a, b) => {
      let comparison = 0;
      if (sort.key === 'date') {
        comparison = (a.date || '').localeCompare(b.date || '');
      } else if (sort.key === 'amount') {
        comparison = (a.amount || 0) - (b.amount || 0);
      } else if (sort.key === 'title') {
        comparison = (a.title || '').localeCompare(b.title || '');
      } else if (sort.key === 'category') {
        comparison = (a.category || '').localeCompare(b.category || '');
      }
      return sort.direction === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [filteredExpenses, sort]);

  // Pagination (clamped so deleting/filtering the last page never shows an empty page)
  const totalPages = Math.max(1, Math.ceil(sortedExpenses.length / pageSize));
  const safePage = Math.min(page, totalPages);
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  const paginatedExpenses = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedExpenses.slice(start, start + pageSize);
  }, [sortedExpenses, safePage, pageSize]);

  // Handle Sort Click
  const handleSort = (key: SortConfig['key']) => {
    setSort((prev) => {
      if (prev.key === key) {
        return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key, direction: key === 'amount' || key === 'date' ? 'desc' : 'asc' };
    });
  };

  // CSV Export (Blob download: titles with #, ? etc. cannot break the file;
  // formula-looking cells are neutralised in buildExpensesCsv)
  const handleExportCSV = () => {
    if (sortedExpenses.length === 0) return;
    const blob = new Blob(['\uFEFF' + buildExpensesCsv(sortedExpenses)], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `firestore_expenses_inr_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Selection toggle
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(paginatedExpenses.map((e) => e.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleToggleRow = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  // Calculate sum of selected
  const selectedSum = useMemo(() => {
    return expenses
      .filter((e) => selectedIds.has(e.id))
      .reduce((acc, curr) => acc + (curr.amount || 0), 0);
  }, [expenses, selectedIds]);

  const renderSortIcon = (key: SortConfig['key']) => {
    if (sort.key !== key) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-60" />;
    }
    return sort.direction === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-slate-900" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-slate-900" />
    );
  };

  return (
    <div id="expense-table-container" className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
      {/* Table Toolbar & Search Filters */}
      <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/40 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search bar */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              id="search-expenses-input"
              aria-label="Search expenses"
              type="text"
              value={filters.search}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, search: e.target.value }));
                setPage(1);
              }}
              placeholder="Search expenses, categories, or amounts..."
              className="w-full pl-9 pr-4 py-2 bg-white rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-800 focus:ring-1 focus:ring-slate-800 transition-colors shadow-2xs"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => {
                  setFilters((prev) => ({ ...prev, search: '' }));
                  if (onClearExternalSearch) onClearExternalSearch();
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
              >
                Clear
              </button>
            )}
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {expenses.length === 0 && (
              <button
                id="seed-sample-btn-toolbar"
                type="button"
                onClick={onSeedSampleData}
                disabled={seeding || loading}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-colors disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {seeding ? 'Seeding...' : 'Load Sample ₹ Data'}
              </button>
            )}

            <button
              id="export-csv-btn"
              type="button"
              onClick={handleExportCSV}
              disabled={sortedExpenses.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors disabled:opacity-50 shadow-2xs"
              title="Download table data as CSV with INR amounts"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export CSV</span>
            </button>

            <button
              id="add-expense-btn-toolbar"
              type="button"
              onClick={onAddExpense}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 active:bg-slate-950 rounded-xl shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Expense (₹)</span>
            </button>
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mr-1">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-medium">Filter by:</span>
          </div>

          {/* Category Dropdown */}
          <select
            id="filter-category-select"
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, category: e.target.value }));
              setPage(1);
            }}
            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-slate-800"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {/* Payment Method Dropdown */}
          <select
            id="filter-payment-select"
            aria-label="Filter by payment method"
            value={filters.paymentMethod}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, paymentMethod: e.target.value }));
              setPage(1);
            }}
            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-slate-800"
          >
            <option value="all">All Payment Modes</option>
            {paymentMethods.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>

          {/* Date Range Dropdown */}
          <select
            id="filter-date-select"
            aria-label="Filter by date range"
            value={filters.dateRange}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, dateRange: e.target.value as any }));
              setPage(1);
            }}
            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-slate-800"
          >
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="this_week">Past 7 Days</option>
            <option value="this_month">This Month</option>
            <option value="this_year">This Year</option>
          </select>

          {(filters.search || filters.category !== 'all' || filters.paymentMethod !== 'all' || filters.dateRange !== 'all') && (
            <button
              id="reset-all-filters-btn"
              type="button"
              onClick={() => {
                setFilters({ search: '', category: 'all', paymentMethod: 'all', dateRange: 'all' });
                setPage(1);
              }}
              className="text-xs text-slate-500 hover:text-slate-900 underline underline-offset-2 ml-1"
            >
              Reset Filters
            </button>
          )}

          {/* Multi-selection summary indicator */}
          {selectedIds.size > 0 && (
            <div className="ml-auto inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              <span className="font-medium">{selectedIds.size} selected</span>
              <span className="font-mono font-bold">Sum: {formatINR(selectedSum)}</span>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-slate-400 hover:text-slate-700 ml-1"
              >
                &times;
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Data Table */}
      <div className="overflow-x-auto">
        <table id="firestore-expenses-table" className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-semibold uppercase tracking-wider text-slate-500 select-none">
              <th className="w-8 sm:w-10 px-2 sm:px-4 py-3 text-center hidden sm:table-cell">
                <input
                  type="checkbox"
                  aria-label="Select all rows on this page"
                  checked={paginatedExpenses.length > 0 && paginatedExpenses.every((e) => selectedIds.has(e.id))}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-800"
                />
              </th>

              {/* Date Header */}
              <th
                onClick={() => handleSort('date')}
                className="px-2 sm:px-4 py-3 cursor-pointer hover:text-slate-900 hover:bg-slate-100/70 transition-colors hidden sm:table-cell"
              >
                <div className="flex items-center gap-1.5">
                  <span>Date</span>
                  {renderSortIcon('date')}
                </div>
              </th>

              {/* Title Header */}
              <th
                onClick={() => handleSort('title')}
                className="px-2 sm:px-4 py-3 cursor-pointer hover:text-slate-900 hover:bg-slate-100/70 transition-colors min-w-[80px] sm:min-w-[160px] lg:min-w-[200px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Description / Merchant</span>
                  {renderSortIcon('title')}
                </div>
              </th>

              {/* Category Header */}
              <th
                onClick={() => handleSort('category')}
                className="px-2 sm:px-4 py-3 cursor-pointer hover:text-slate-900 hover:bg-slate-100/70 transition-colors hidden lg:table-cell"
              >
                <div className="flex items-center gap-1.5">
                  <span>Category</span>
                  {renderSortIcon('category')}
                </div>
              </th>

              {/* Payment Mode Header */}
              <th className="px-2 sm:px-4 py-3 hidden lg:table-cell">
                <div className="flex items-center gap-1.5">
                  <span>Payment Mode</span>
                </div>
              </th>

              {/* Notes / Details Header */}
              <th className="px-4 py-3 hidden lg:table-cell">
                <span>Notes / Ref</span>
              </th>

              {/* Amount (INR) Header */}
              <th
                onClick={() => handleSort('amount')}
                className="px-2 sm:px-5 py-3 cursor-pointer hover:text-slate-900 hover:bg-slate-100/70 transition-colors text-right"
              >
                <div className="flex items-center justify-end gap-1.5">
                  <IndianRupee className="w-3 h-3 text-slate-500" />
                  <span className="hidden sm:inline">Amount (INR)</span><span className="sm:hidden">Amount</span>
                  {renderSortIcon('amount')}
                </div>
              </th>

              {/* Actions Header */}
              <th className="w-20 sm:w-24 px-2 sm:px-4 py-3 text-right">
                <span>Actions</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-sm">
            {loading ? (
              // Skeleton loading rows
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={`skeleton-${i}`} className="animate-pulse">
                  <td className="px-4 py-4 text-center">
                    <div className="w-4 h-4 bg-slate-200 rounded mx-auto" />
                  </td>
                  <td className="px-4 py-4">
                    <div className="h-4 w-20 bg-slate-200 rounded" />
                  </td>
                  <td className="px-4 py-4">
                    <div className="h-4 w-36 bg-slate-200 rounded mb-1" />
                    <div className="h-3 w-20 bg-slate-100 rounded" />
                  </td>
                  <td className="px-4 py-4">
                    <div className="h-5 w-24 bg-slate-200 rounded-full" />
                  </td>
                  <td className="px-4 py-4">
                    <div className="h-4 w-20 bg-slate-200 rounded" />
                  </td>
                  <td className="px-4 py-4 hidden md:table-cell">
                    <div className="h-4 w-28 bg-slate-100 rounded" />
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="h-5 w-20 bg-slate-200 rounded ml-auto" />
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="h-6 w-14 bg-slate-200 rounded ml-auto" />
                  </td>
                </tr>
              ))
            ) : paginatedExpenses.length === 0 ? (
              // Empty State
              <tr>
                <td colSpan={8} className="px-6 py-16 text-center">
                  <div className="max-w-md mx-auto">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto mb-3 text-slate-500">
                      <IndianRupee className="w-6 h-6 text-slate-600" />
                    </div>
                    <h4 className="text-base font-semibold text-slate-900 mb-1">
                      {expenses.length === 0
                        ? `No expenses in "${collectionName}"`
                        : 'No expenses match your filters'}
                    </h4>
                    <p className="text-xs text-slate-500 mb-5 leading-relaxed">
                      {expenses.length === 0
                        ? `Your Firestore collection "${collectionName}" currently has no documents. Add an expense or seed sample Indian Rupee records to see them in this table.`
                        : 'Try adjusting your search keywords, category filters, or date range options.'}
                    </p>
                    <div className="flex items-center justify-center gap-3">
                      {expenses.length === 0 ? (
                        <>
                          <button
                            id="empty-state-seed-btn"
                            type="button"
                            onClick={onSeedSampleData}
                            disabled={seeding}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {seeding ? 'Populating...' : 'Seed Sample ₹ Records'}
                          </button>
                          <button
                            id="empty-state-add-btn"
                            type="button"
                            onClick={onAddExpense}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add Expense (₹)
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setFilters({ search: '', category: 'all', paymentMethod: 'all', dateRange: 'all' })
                          }
                          className="px-4 py-2 rounded-xl text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                        >
                          Clear Active Filters
                        </button>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              // Table Rows
              paginatedExpenses.map((expense) => {
                const isSelected = selectedIds.has(expense.id);
                return (
                  <tr
                    key={expense.id}
                    id={`expense-row-${expense.id}`}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      isSelected ? 'bg-emerald-50/40' : ''
                    }`}
                  >
                    {/* Checkbox */}
                    <td className="px-2 sm:px-4 py-3.5 text-center hidden sm:table-cell">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleRow(expense.id)}
                        className="rounded border-slate-300 text-slate-900 focus:ring-slate-800"
                      />
                    </td>

                    {/* Date */}
                    <td className="px-2 sm:px-4 py-3.5 text-xs whitespace-nowrap hidden sm:table-cell">
                      <div className="font-semibold text-slate-800">
                        {formatDisplayDate(expense.date)}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono hidden sm:flex items-center gap-1.5">
                        <span>{expense.date}</span>
                        {expense.createdAt && formatTime(expense.createdAt) && (
                          <span className="text-slate-500 font-medium">
                            • {formatTime(expense.createdAt)}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Title / Description */}
                    <td className="px-2 sm:px-4 py-3.5">
                      <div className="font-semibold text-slate-900 leading-snug break-words">
                        {expense.title}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono truncate max-w-[200px] hidden lg:block" title={`Firestore ID: ${expense.id}`}>
                        ID: {expense.id}
                      </div>
                      <div className="lg:hidden mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-slate-500 sm:hidden">{formatDisplayDate(expense.date)}</span>
                        <CategoryBadge category={expense.category} />
                        <span className="text-[11px] text-slate-500">{expense.paymentMethod || 'UPI / Online'}</span>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="px-2 sm:px-4 py-3.5 whitespace-nowrap hidden lg:table-cell">
                      <CategoryBadge category={expense.category} />
                    </td>

                    {/* Payment Mode */}
                    <td className="px-2 sm:px-4 py-3.5 whitespace-nowrap hidden lg:table-cell">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200/80">
                        <CreditCard className="w-3 h-3 text-slate-500" />
                        {expense.paymentMethod || 'UPI / Online'}
                      </span>
                    </td>

                    {/* Notes */}
                    <td className="px-4 py-3.5 text-xs text-slate-500 max-w-[180px] truncate hidden lg:table-cell" title={expense.notes}>
                      {expense.notes || <span className="text-slate-300 italic">—</span>}
                    </td>

                    {/* Amount in Indian Rupees */}
                    <td className="px-2 sm:px-5 py-3.5 text-right whitespace-nowrap">
                      <span className="font-mono text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                        {formatINR(expense.amount)}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-2 sm:px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 justify-end">
                        <button
                          type="button"
                          onClick={() => onInspectDoc(expense)}
                          title="Inspect raw Firestore doc"
                          className="p-1 text-slate-400 hidden sm:block hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                        >
                          <FileCode className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditExpense(expense)}
                          title="Edit expense"
                          className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(expense.id, expense.title)}
                          title="Delete expense"
                          className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Table Footer & Pagination */}
      <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex items-center gap-3">
          <span>
            Showing{' '}
            <strong className="text-slate-800">
              {sortedExpenses.length === 0 ? 0 : (safePage - 1) * pageSize + 1}
            </strong>{' '}
            to{' '}
            <strong className="text-slate-800">
              {Math.min(safePage * pageSize, sortedExpenses.length)}
            </strong>{' '}
            of <strong className="text-slate-800">{sortedExpenses.length}</strong> {sortedExpenses.length === 1 ? 'record' : 'records'}
          </span>

          <div className="h-3 w-px bg-slate-200" />

          {/* Rows per page */}
          <div className="flex items-center gap-1.5">
            <span>Rows:</span>
            <select
              id="page-size-select"
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="bg-white border border-slate-200 rounded px-1.5 py-0.5 text-xs text-slate-700 focus:outline-none"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>

        {/* Page navigation */}
        <div className="flex items-center gap-2">
          <button
            id="prev-page-btn"
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition-colors"
            title="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-medium text-slate-700">
            Page {safePage} of {totalPages}
          </span>
          <button
            id="next-page-btn"
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition-colors"
            title="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
