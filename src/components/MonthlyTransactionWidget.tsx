import React, { useState, useMemo, useEffect } from 'react';
import { ExpenseItem } from '../types';
import { formatINR } from '../utils/currency';
import { extractYearMonth } from '../utils/date';
import { CategoryBadge } from './CategoryBadge';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Receipt,
  PieChart,
  BarChart3,
  CalendarDays,
  IndianRupee,
  Layers,
} from 'lucide-react';

interface MonthlyTransactionWidgetProps {
  expenses: ExpenseItem[];
  onSelectMonthFilter?: (yearMonth: string) => void;
  onAddTransaction?: () => void;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MonthlyTransactionWidget: React.FC<MonthlyTransactionWidgetProps> = ({
  expenses,
  onSelectMonthFilter,
  onAddTransaction,
}) => {
  const [hasManuallyNavigated, setHasManuallyNavigated] = useState<boolean>(false);

  // Current active date view (default to current calendar month or latest transaction month)
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    if (expenses.length > 0) {
      const sorted = [...expenses]
        .filter((e) => Boolean(e.date))
        .sort((a, b) => b.date.localeCompare(a.date));
      if (sorted.length > 0) {
        const ym = extractYearMonth(sorted[0].date);
        if (ym) {
          return new Date(ym.year, ym.month, 1);
        }
      }
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // When expenses are loaded or updated, if user hasn't manually clicked, ensure widget points to the active/latest transactions month
  useEffect(() => {
    if (!hasManuallyNavigated && expenses.length > 0) {
      const now = new Date();
      const currYear = now.getFullYear();
      const currMonth = now.getMonth();

      const hasCurrentCalendarMonth = expenses.some((item) => {
        const ym = extractYearMonth(item.date);
        return ym && ym.year === currYear && ym.month === currMonth;
      });

      if (hasCurrentCalendarMonth) {
        setSelectedDate(new Date(currYear, currMonth, 1));
      } else {
        const sorted = [...expenses]
          .filter((e) => Boolean(e.date))
          .sort((a, b) => b.date.localeCompare(a.date));

        if (sorted.length > 0) {
          const ym = extractYearMonth(sorted[0].date);
          if (ym) {
            setSelectedDate(new Date(ym.year, ym.month, 1));
          }
        }
      }
    }
  }, [expenses, hasManuallyNavigated]);

  const [activeTab, setActiveTab] = useState<'daily' | 'categories'>('daily');
  const [hoveredDay, setHoveredDay] = useState<{ day: number; amount: number; count: number } | null>(null);

  const selectedYear = selectedDate.getFullYear();
  const selectedMonth = selectedDate.getMonth(); // 0-indexed

  // Navigation handlers
  const handlePrevMonth = () => {
    setHasManuallyNavigated(true);
    setSelectedDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setHasManuallyNavigated(true);
    setSelectedDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleCurrentMonth = () => {
    setHasManuallyNavigated(true);
    const now = new Date();
    setSelectedDate(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  // Filter transactions for this month and previous month
  const { currentMonthExpenses, prevMonthExpenses, daysInMonth } = useMemo(() => {
    const days = new Date(selectedYear, selectedMonth + 1, 0).getDate();

    const prevDate = new Date(selectedYear, selectedMonth - 1, 1);
    const prevYear = prevDate.getFullYear();
    const prevMonth = prevDate.getMonth();

    const currentList: ExpenseItem[] = [];
    const prevList: ExpenseItem[] = [];

    expenses.forEach((item) => {
      if (!item.date) return;
      const ym = extractYearMonth(item.date);
      if (ym) {
        if (ym.year === selectedYear && ym.month === selectedMonth) {
          currentList.push(item);
        } else if (ym.year === prevYear && ym.month === prevMonth) {
          prevList.push(item);
        }
      } else {
        const currMonthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
        const prevMonthKey = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}`;
        if (item.date.startsWith(currMonthKey)) {
          currentList.push(item);
        } else if (item.date.startsWith(prevMonthKey)) {
          prevList.push(item);
        }
      }
    });

    return {
      currentMonthExpenses: currentList,
      prevMonthExpenses: prevList,
      daysInMonth: days,
    };
  }, [expenses, selectedYear, selectedMonth]);

  // Aggregates
  const currentTotal = useMemo(
    () => currentMonthExpenses.reduce((sum, item) => sum + (item.amount || 0), 0),
    [currentMonthExpenses]
  );

  const prevTotal = useMemo(
    () => prevMonthExpenses.reduce((sum, item) => sum + (item.amount || 0), 0),
    [prevMonthExpenses]
  );

  // MoM % change
  const momChange = useMemo(() => {
    if (prevTotal === 0) return null;
    const diff = currentTotal - prevTotal;
    return (diff / prevTotal) * 100;
  }, [currentTotal, prevTotal]);

  // Daily expenditure distribution
  const dailySpending = useMemo(() => {
    const daysMap = new Array(daysInMonth).fill(0).map((_, i) => ({
      day: i + 1,
      amount: 0,
      count: 0,
    }));

    currentMonthExpenses.forEach((item) => {
      const parts = item.date.split('-');
      if (parts.length >= 3) {
        const d = parseInt(parts[2], 10);
        if (d >= 1 && d <= daysInMonth) {
          daysMap[d - 1].amount += item.amount || 0;
          daysMap[d - 1].count += 1;
        }
      }
    });

    return daysMap;
  }, [currentMonthExpenses, daysInMonth]);

  const maxDailySpend = useMemo(() => {
    const max = Math.max(...dailySpending.map((d) => d.amount), 0);
    return max > 0 ? max : 1000;
  }, [dailySpending]);

  // Category breakdown
  const categoryBreakdown = useMemo(() => {
    const catMap: Record<string, { total: number; count: number }> = {};
    currentMonthExpenses.forEach((item) => {
      const cat = item.category || 'Others';
      if (!catMap[cat]) {
        catMap[cat] = { total: 0, count: 0 };
      }
      catMap[cat].total += item.amount || 0;
      catMap[cat].count += 1;
    });

    return Object.entries(catMap)
      .map(([category, stats]) => ({
        category,
        total: stats.total,
        count: stats.count,
        percentage: currentTotal > 0 ? (stats.total / currentTotal) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [currentMonthExpenses, currentTotal]);

  // Top transaction of the month
  const highestExpense = useMemo(() => {
    if (currentMonthExpenses.length === 0) return null;
    return [...currentMonthExpenses].sort((a, b) => b.amount - a.amount)[0];
  }, [currentMonthExpenses]);

  // Average per active transaction
  const averagePerTransaction =
    currentMonthExpenses.length > 0 ? currentTotal / currentMonthExpenses.length : 0;

  // Is viewing current calendar month
  const isCurrentCalendarMonth = (() => {
    const now = new Date();
    return now.getFullYear() === selectedYear && now.getMonth() === selectedMonth;
  })();

  const monthYearString = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;
  const monthFilterKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;

  return (
    <div
      id="monthly-transaction-widget"
      className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden transition-all"
    >
      {/* Widget Header & Navigation Strip */}
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200/70 text-indigo-700 flex items-center justify-center">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                Monthly Transaction Overview
              </h2>
              {isCurrentCalendarMonth && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Current Month
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Aggregated expenditures and velocity for {monthYearString}
            </p>
          </div>
        </div>

        {/* Month Navigation Controls */}
        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
          <button
            id="monthly-prev-btn"
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous Month"
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            title="Previous Month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span
            id="monthly-active-label"
            className="px-3 py-1 font-semibold text-xs text-slate-800 font-mono tracking-tight select-none min-w-[120px] text-center"
          >
            {monthYearString}
          </span>

          <button
            id="monthly-next-btn"
            type="button"
            onClick={handleNextMonth}
            aria-label="Next Month"
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            title="Next Month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {!isCurrentCalendarMonth && (
            <button
              id="monthly-today-jump-btn"
              type="button"
              onClick={handleCurrentMonth}
              className="ml-1 px-2.5 py-1 text-[11px] font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100/80 rounded-lg transition-colors border border-indigo-200/60"
            >
              Jump to This Month
            </button>
          )}
        </div>
      </div>

      {/* Main Widget Body */}
      <div className="p-5 sm:p-6 space-y-6">
        {/* Top 4 Monthly Metric Pillars */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {/* Metric 1: Monthly Total */}
          <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-4 transition-all">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Month's Total Spent</span>
              <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="mt-2 text-xl sm:text-2xl font-bold font-mono text-slate-900">
              {formatINR(currentTotal)}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs">
              {momChange !== null ? (
                momChange > 0 ? (
                  <span className="inline-flex items-center gap-0.5 font-medium text-rose-600 text-[11px]">
                    <TrendingUp className="w-3 h-3" />
                    +{momChange.toFixed(1)}% vs prev month
                  </span>
                ) : momChange < 0 ? (
                  <span className="inline-flex items-center gap-0.5 font-medium text-emerald-600 text-[11px]">
                    <TrendingDown className="w-3 h-3" />
                    {momChange.toFixed(1)}% vs prev month
                  </span>
                ) : (
                  <span className="text-slate-400 text-[11px]">Same as prev month</span>
                )
              ) : (
                <span className="text-slate-400 text-[11px]">No prior month data</span>
              )}
            </div>
          </div>

          {/* Metric 2: Transaction Count */}
          <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-4 transition-all">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Transactions</span>
              <Receipt className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <div className="mt-2 text-xl sm:text-2xl font-bold font-mono text-slate-900">
              {currentMonthExpenses.length}
            </div>
            <div className="mt-1 text-xs text-slate-500 text-[11px]">
              {currentMonthExpenses.length > 0
                ? `${(currentMonthExpenses.length / daysInMonth).toFixed(1)} transactions / day avg`
                : 'No transactions recorded'}
            </div>
          </div>

          {/* Metric 3: Avg Transaction */}
          <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-4 transition-all">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Average Ticket</span>
              <CalendarDays className="w-3.5 h-3.5 text-amber-600" />
            </div>
            <div className="mt-2 text-xl sm:text-2xl font-bold font-mono text-slate-900">
              {formatINR(averagePerTransaction)}
            </div>
            <div className="mt-1 text-xs text-slate-500 text-[11px]">
              Per transaction in {MONTH_NAMES[selectedMonth].slice(0, 3)}
            </div>
          </div>

          {/* Metric 4: Peak Transaction */}
          <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-4 transition-all">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Single Largest Spend</span>
              <Layers className="w-3.5 h-3.5 text-purple-600" />
            </div>
            <div className="mt-2 text-xl sm:text-2xl font-bold font-mono text-purple-700 truncate">
              {highestExpense ? formatINR(highestExpense.amount) : '₹0'}
            </div>
            <div className="mt-1 text-xs text-slate-500 text-[11px] truncate">
              {highestExpense ? highestExpense.title : 'None recorded'}
            </div>
          </div>
        </div>

        {/* View Switcher: Daily Timeline vs Category Distribution */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <div className="flex items-center gap-2">
            <button
              id="widget-tab-daily-btn"
              type="button"
              onClick={() => setActiveTab('daily')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'daily'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Daily Timeline (1–{daysInMonth})</span>
            </button>
            <button
              id="widget-tab-categories-btn"
              type="button"
              onClick={() => setActiveTab('categories')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'categories'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <PieChart className="w-3.5 h-3.5" />
              <span>Category Breakdown ({categoryBreakdown.length})</span>
            </button>
          </div>

          {onSelectMonthFilter && currentMonthExpenses.length > 0 && (
            <button
              id="filter-table-to-month-btn"
              type="button"
              onClick={() => onSelectMonthFilter(monthFilterKey)}
              className="hidden sm:inline-flex items-center text-xs font-medium text-indigo-700 hover:text-indigo-900 hover:underline underline-offset-2"
            >
              Filter table to this month &rarr;
            </button>
          )}
        </div>

        {/* Tab 1: Daily Histogram / Timeline */}
        {activeTab === 'daily' && (
          <div className="space-y-3">
            {currentMonthExpenses.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200 text-slate-500 text-xs">
                <p>No transactions recorded for {monthYearString}.</p>
                {onAddTransaction && (
                  <button
                    type="button"
                    onClick={onAddTransaction}
                    className="mt-2.5 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 transition-colors shadow-2xs"
                  >
                    + Add Transaction for {MONTH_NAMES[selectedMonth].slice(0, 3)}
                  </button>
                )}
              </div>
            ) : (
              <div>
                {/* Active Hover Indicator Bar */}
                <div className="h-6 flex items-center justify-between text-xs px-1">
                  {hoveredDay ? (
                    <div className="flex items-center gap-2 font-mono text-slate-800">
                      <span className="font-bold text-slate-900">
                        {MONTH_NAMES[selectedMonth]} {hoveredDay.day}, {selectedYear}:
                      </span>
                      <span className="font-semibold text-emerald-700">
                        {formatINR(hoveredDay.amount)}
                      </span>
                      <span className="text-slate-500 font-sans text-[11px]">
                        ({hoveredDay.count} {hoveredDay.count === 1 ? 'record' : 'records'})
                      </span>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      Hover over any day bar to inspect daily expenditure
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-slate-400">
                    Max daily: {formatINR(maxDailySpend)}
                  </span>
                </div>

                {/* SVG/CSS Bar Chart Grid */}
                <div
                  id="monthly-daily-bars-container"
                  className="h-36 pt-4 pb-1 flex items-end gap-1 sm:gap-1.5 overflow-x-auto border-b border-slate-200"
                >
                  {dailySpending.map((d) => {
                    const heightPercent =
                      maxDailySpend > 0 && d.amount > 0
                        ? Math.max(8, Math.round((d.amount / maxDailySpend) * 100))
                        : 0;

                    const hasSpend = d.amount > 0;

                    return (
                      <div
                        key={d.day}
                        onMouseEnter={() => setHoveredDay(d)}
                        onMouseLeave={() => setHoveredDay(null)}
                        className="flex-1 min-w-[10px] sm:min-w-[14px] flex flex-col items-center justify-end h-full group cursor-pointer"
                      >
                        {/* Bar */}
                        <div
                          style={{ height: `${heightPercent}%` }}
                          className={`w-full rounded-t-sm transition-all duration-200 ${
                            hasSpend
                              ? 'bg-indigo-500 group-hover:bg-emerald-500 shadow-2xs'
                              : 'bg-slate-100 group-hover:bg-slate-200 h-[2px] min-h-[2px]'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* X-axis Day labels */}
                <div className="flex justify-between text-[10px] text-slate-400 font-mono pt-1.5 px-0.5">
                  <span>Day 1</span>
                  <span>Day 5</span>
                  <span>Day 10</span>
                  <span>Day 15</span>
                  <span>Day 20</span>
                  <span>Day 25</span>
                  <span>Day {daysInMonth}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Category Breakdown */}
        {activeTab === 'categories' && (
          <div className="space-y-3">
            {categoryBreakdown.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200 text-slate-500 text-xs">
                No category data available for {monthYearString}.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {categoryBreakdown.map((cat) => (
                  <div
                    key={cat.category}
                    className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <CategoryBadge category={cat.category} />
                        <span className="text-[11px] text-slate-500 font-mono">
                          {cat.count} {cat.count === 1 ? 'item' : 'items'}
                        </span>
                      </div>
                      <div className="text-right shrink-0 font-mono">
                        <span className="font-bold text-xs text-slate-900">
                          {formatINR(cat.total)}
                        </span>
                        <span className="ml-1.5 text-[11px] font-semibold text-slate-500">
                          {cat.percentage.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    {/* Visual Progress Bar */}
                    <div className="mt-2 w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${cat.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
