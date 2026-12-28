import React, { useMemo } from 'react';
import { ExpenseItem } from '../types';
import { formatINR } from '../utils/currency';
import { extractYearMonth } from '../utils/date';
import { pluralize } from '../utils/plural';
import { IndianRupee, Calendar, Receipt, ArrowUpRight, TrendingUp, TrendingDown } from 'lucide-react';

interface StatsSummaryProps {
  expenses: ExpenseItem[];
  filteredExpenses: ExpenseItem[];
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const StatsSummary: React.FC<StatsSummaryProps> = ({ expenses, filteredExpenses }) => {
  // All-time aggregate
  const totalAmount = useMemo(
    () => expenses.reduce((sum, item) => sum + (item.amount || 0), 0),
    [expenses]
  );

  // Active month resolution: find latest transaction date or current calendar month
  const { thisMonthExpenses, thisMonthTotal, monthLabel, momChange } = useMemo(() => {
    const now = new Date();
    const currYear = now.getFullYear();
    const currMonth = now.getMonth(); // 0-indexed

    // Check if any expenses match current calendar month
    const hasCurrentCalendarMonth = expenses.some((item) => {
      const ym = extractYearMonth(item.date);
      return ym && ym.year === currYear && ym.month === currMonth;
    });

    let targetYear = currYear;
    let targetMonth = currMonth;

    // If no transactions in current calendar month, use the most recent transaction's month
    if (!hasCurrentCalendarMonth && expenses.length > 0) {
      const sorted = [...expenses]
        .filter((e) => Boolean(e.date))
        .sort((a, b) => b.date.localeCompare(a.date));

      if (sorted.length > 0) {
        const ym = extractYearMonth(sorted[0].date);
        if (ym) {
          targetYear = ym.year;
          targetMonth = ym.month;
        }
      }
    }

    // Previous month in sequence
    const prevDate = new Date(targetYear, targetMonth - 1, 1);
    const prevYear = prevDate.getFullYear();
    const prevMonth = prevDate.getMonth();

    const currList: ExpenseItem[] = [];
    const prevList: ExpenseItem[] = [];

    expenses.forEach((item) => {
      const ym = extractYearMonth(item.date);
      if (!ym) return;
      if (ym.year === targetYear && ym.month === targetMonth) {
        currList.push(item);
      } else if (ym.year === prevYear && ym.month === prevMonth) {
        prevList.push(item);
      }
    });

    const currTotal = currList.reduce((sum, item) => sum + (item.amount || 0), 0);
    const prevTotal = prevList.reduce((sum, item) => sum + (item.amount || 0), 0);

    const change = prevTotal > 0 ? ((currTotal - prevTotal) / prevTotal) * 100 : null;

    return {
      thisMonthExpenses: currList,
      thisMonthTotal: currTotal,
      monthLabel: `${MONTH_NAMES[targetMonth]} ${targetYear}`,
      momChange: change,
    };
  }, [expenses]);

  // Average and highest calculations
  const displayItems = filteredExpenses.length > 0 ? filteredExpenses : expenses;
  const filteredTotal = filteredExpenses.reduce((sum, item) => sum + (item.amount || 0), 0);
  const averageAmount = displayItems.length > 0 ? (filteredExpenses.length > 0 ? filteredTotal : totalAmount) / displayItems.length : 0;

  const highestExpense = displayItems.reduce(
    (highest: ExpenseItem | null, item: ExpenseItem) => {
      if (!highest || item.amount > highest.amount) {
        return item;
      }
      return highest;
    },
    null as ExpenseItem | null
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="stats-summary-grid">
      {/* Card 1: THIS MONTH'S TOTAL SPENDING */}
      <div
        id="stat-card-this-month"
        className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs hover:border-indigo-300 transition-all relative overflow-hidden"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              This Month's Spending
            </span>
          </div>
          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
            <Calendar className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl font-bold tracking-tight text-indigo-900 font-mono">
            {formatINR(thisMonthTotal)}
          </div>
          <div className="flex items-center justify-between mt-1 text-xs">
            <span className="text-slate-500">
              {pluralize(thisMonthExpenses.length, 'transaction')} &bull; {monthLabel}
            </span>
            {momChange !== null && (
              <span
                className={`inline-flex items-center font-medium ${
                  momChange > 0 ? 'text-rose-600' : 'text-emerald-600'
                }`}
              >
                {momChange > 0 ? (
                  <TrendingUp className="w-3 h-3 mr-0.5" />
                ) : (
                  <TrendingDown className="w-3 h-3 mr-0.5" />
                )}
                {Math.abs(momChange).toFixed(1)}%
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Card 2: Total Recorded All-Time */}
      <div
        id="stat-card-total-expenses"
        className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs hover:border-slate-300 transition-all"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Recorded (All-Time)
          </span>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <IndianRupee className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl font-bold tracking-tight text-slate-900 font-mono">
            {formatINR(totalAmount)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Across {pluralize(expenses.length, 'total ledger record')}
          </p>
        </div>
      </div>

      {/* Card 3: Average Transaction */}
      <div
        id="stat-card-avg-expense"
        className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs hover:border-slate-300 transition-all"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Avg. Transaction
          </span>
          <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
            <Receipt className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl font-bold tracking-tight text-slate-900 font-mono">
            {formatINR(averageAmount)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Average across {pluralize(displayItems.length, 'record')}
          </p>
        </div>
      </div>

      {/* Card 4: Highest Single Transaction */}
      <div
        id="stat-card-highest-expense"
        className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs hover:border-slate-300 transition-all"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Highest Expense
          </span>
          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
            <ArrowUpRight className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl font-bold tracking-tight text-slate-900 font-mono">
            {highestExpense ? formatINR(highestExpense.amount) : '₹0.00'}
          </div>
          <p className="text-xs text-slate-500 mt-1 truncate" title={highestExpense?.title || 'None'}>
            {highestExpense ? highestExpense.title : 'No records yet'}
          </p>
        </div>
      </div>
    </div>
  );
};
