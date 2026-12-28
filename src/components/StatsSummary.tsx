import React, { useMemo } from 'react';
import { ExpenseItem } from '../types';
import { formatINR } from '../utils/currency';
import { extractYearMonth, formatLocalDateYMD } from '../utils/date';
import { pluralize } from '../utils/plural';
import { monthComparison } from '../utils/comparison';
import { Minus, Plus, TrendingDown, TrendingUp } from 'lucide-react';

interface StatsSummaryProps {
  expenses: ExpenseItem[];
  onAddExpense: () => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/**
 * Hero summary: one big number (this month's spending), a prominent
 * Add Expense button, and a single quiet row of secondary stats.
 */
export const StatsSummary: React.FC<StatsSummaryProps> = ({ expenses, onAddExpense }) => {
  const stats = useMemo(() => {
    const now = new Date();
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
      monthLabel: `${MONTH_NAMES[currMonth]} ${currYear}`,
      average: monthCount > 0 ? monthTotal / monthCount : 0,
      highest,
      comparison: monthComparison(expenses, now),
    };
  }, [expenses]);

  const { comparison } = stats;
  const prevMonthName = MONTH_NAMES[comparison.previousMonth];

  return (
    <section
      id="stats-summary"
      aria-label="Spending summary"
      className="bg-slate-900 text-white rounded-3xl p-5 sm:p-7 shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5">
        <div className="min-w-0">
          <p className="text-sm text-slate-300">Spent in {stats.monthLabel}</p>
          <p className="mt-1 text-4xl sm:text-5xl font-bold tracking-tight break-words">
            {formatINR(stats.monthTotal, { showDecimals: stats.monthTotal % 1 !== 0 })}
          </p>
          <p className="mt-2 text-sm text-slate-300">
            {pluralize(stats.monthCount, 'expense')} this month
            {stats.todayTotal > 0 && <> &bull; {formatINR(stats.todayTotal)} today</>}
          </p>
          {comparison.direction !== 'none' && (
            <p
              className={`mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-medium ${
                comparison.direction === 'up'
                  ? 'text-rose-300'
                  : comparison.direction === 'down'
                    ? 'text-emerald-300'
                    : 'text-slate-300'
              }`}
            >
              {comparison.direction === 'up' && (
                <>
                  <TrendingUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {Math.abs(comparison.percentChange ?? 0).toFixed(1)}% more than {prevMonthName}{' '}
                    ({formatINR(comparison.previousTotal, { showDecimals: comparison.previousTotal % 1 !== 0 })})
                  </span>
                </>
              )}
              {comparison.direction === 'down' && (
                <>
                  <TrendingDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {Math.abs(comparison.percentChange ?? 0).toFixed(1)}% less than {prevMonthName}{' '}
                    ({formatINR(comparison.previousTotal, { showDecimals: comparison.previousTotal % 1 !== 0 })})
                  </span>
                </>
              )}
              {comparison.direction === 'same' && (
                <>
                  <Minus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Same as {prevMonthName} ({formatINR(comparison.previousTotal, { showDecimals: comparison.previousTotal % 1 !== 0 })})
                  </span>
                </>
              )}
              {comparison.direction === 'no-previous' && (
                <span>No spending in {prevMonthName} to compare</span>
              )}
            </p>
          )}
        </div>

        <button
          id="hero-add-expense-btn"
          type="button"
          onClick={onAddExpense}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-base font-semibold text-slate-900 bg-emerald-400 hover:bg-emerald-300 active:bg-emerald-500 transition-colors shadow-xs shrink-0"
        >
          <Plus className="w-5 h-5" />
          Add Expense
        </button>
      </div>

      {expenses.length > 0 && (
        <dl className="mt-6 pt-4 border-t border-white/10 grid grid-cols-3 gap-3 text-center sm:text-left">
          <div className="min-w-0">
            <dt className="text-[11px] uppercase tracking-wider text-slate-400">Average</dt>
            <dd className="mt-0.5 text-sm sm:text-base font-semibold truncate">
              {formatINR(stats.average)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[11px] uppercase tracking-wider text-slate-400">Highest</dt>
            <dd
              className="mt-0.5 text-sm sm:text-base font-semibold truncate"
              title={stats.highest?.title}
            >
              {stats.highest ? formatINR(stats.highest.amount) : '₹0'}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[11px] uppercase tracking-wider text-slate-400">All time</dt>
            <dd className="mt-0.5 text-sm sm:text-base font-semibold truncate">
              {pluralize(expenses.length, 'expense')}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
};
