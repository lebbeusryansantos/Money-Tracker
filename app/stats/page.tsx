'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useExpenses } from '@/components/ExpensesProvider';
import { Category, Expense } from '@/lib/types';
import {
  CATEGORIES,
  CATEGORY_CONFIG,
  formatCurrency,
  formatDate,
  formatMonthKey,
  formatShortMonthKey,
  getCustomWeekForDate,
  getDaysInMonth,
  roundCurrency,
} from '@/lib/utils';
import {
  APP_START_DATE,
  countDaysInclusive,
  formatTimeDisplay,
  shiftDateISO,
} from '@/lib/dateUtils';
import { DailyStatusRecord, fetchLatestDailyStatus } from '@/lib/expenseService';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  Trophy,
  Flame,
  Repeat,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Search,
  X,
  Clock,
  Calendar,
  UtensilsCrossed,
  Car,
  ShoppingBag,
  Film,
  Zap,
  MoreHorizontal,
  BarChart3,
  Loader2,
  Award,
  Leaf,
  Activity,
} from 'lucide-react';

type StatsScope = 'all' | string;

function formatHeartbeatDate(isoString: string): string {
  const parsed = new Date(isoString);
  if (isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getCategoryIcon(cat: Category, sizeClass = 'w-4 h-4') {
  switch (cat) {
    case 'Food':
      return <UtensilsCrossed className={sizeClass} />;
    case 'Transportation':
      return <Car className={sizeClass} />;
    case 'Shopping':
      return <ShoppingBag className={sizeClass} />;
    case 'Entertainment':
      return <Film className={sizeClass} />;
    case 'Utilities':
      return <Zap className={sizeClass} />;
    default:
      return <MoreHorizontal className={sizeClass} />;
  }
}

function getExpenseTimeLabel(exp: Expense): string {
  if (exp.time) return formatTimeDisplay(exp.time);
  if (exp.date >= '2026-11-12' && exp.createdAt) {
    return formatTimeDisplay(undefined, exp.createdAt);
  }
  return '';
}

function formatDateAndTime(exp: Expense): string {
  const datePart = formatDate(exp.date);
  const timePart = getExpenseTimeLabel(exp);
  return timePart ? `${datePart} · ${timePart}` : datePart;
}

export default function StatisticsPage() {
  const { expenses, isLoadingExpenses, availableMonths, todayDate } = useExpenses();

  const [scope, setScope] = useState<StatsScope>('all');
  const [sortDirection, setSortDirection] = useState<'desc' | 'asc'>('desc');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [dailyStatus, setDailyStatus] = useState<DailyStatusRecord | null>(null);
  const [statusLoaded, setStatusLoaded] = useState(() => !isSupabaseConfigured());

  // Fetch latest daily keep-alive heartbeat from public.daily_status
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      return;
    }

    let active = true;
    fetchLatestDailyStatus()
      .then(({ data }) => {
        if (active) {
          setDailyStatus(data);
          setStatusLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setStatusLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Dynamic month scope options (All Time + every month from Nov 2026 through current month)
  const scopeOptions = useMemo(() => {
    return [
      { id: 'all', label: 'All Time' },
      ...availableMonths.map((monthKey) => ({
        id: monthKey,
        label: formatShortMonthKey(monthKey),
      })),
    ];
  }, [availableMonths]);

  // Filtered expenses by active scope (2026-11-01 <= date <= todayDate)
  const scopedExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (e.date < APP_START_DATE || e.date > todayDate) return false;
      if (scope === 'all') return true;
      return e.date.startsWith(scope);
    });
  }, [expenses, scope, todayDate]);

  // Dynamic No-Spend Days calculation (completed elapsed days from 2026-11-01 up to yesterday)
  const noSpendStats = useMemo(() => {
    const yesterdayISO = shiftDateISO(todayDate, -1);
    let windowStart = APP_START_DATE;
    let windowEnd = yesterdayISO;

    if (scope !== 'all') {
      const monthStart = `${scope}-01`;
      const monthEnd = `${scope}-${String(getDaysInMonth(scope)).padStart(2, '0')}`;
      windowStart = monthStart < APP_START_DATE ? APP_START_DATE : monthStart;
      windowEnd = monthEnd < yesterdayISO ? monthEnd : yesterdayISO;
    }

    const elapsedDays = countDaysInclusive(windowStart, windowEnd);
    if (elapsedDays <= 0) {
      return {
        noSpendDays: 0,
        elapsedDays: 0,
        spentDays: 0,
        percentage: 0,
      };
    }

    const spentDates = new Set<string>();
    for (const exp of scopedExpenses) {
      if (exp.amount > 0 && exp.date >= windowStart && exp.date <= windowEnd) {
        spentDates.add(exp.date);
      }
    }

    const spentDays = spentDates.size;
    const noSpendDays = Math.max(0, elapsedDays - spentDays);
    const percentage = Math.round((noSpendDays / elapsedDays) * 100);

    return {
      noSpendDays,
      elapsedDays,
      spentDays,
      percentage,
    };
  }, [scopedExpenses, scope, todayDate]);

  const totalSpend = useMemo(
    () => roundCurrency(scopedExpenses.reduce((sum, e) => sum + e.amount, 0)),
    [scopedExpenses]
  );

  // Record 1: Most Expensive Single Expense
  const mostExpensive = useMemo(() => {
    if (scopedExpenses.length === 0) return null;
    return scopedExpenses.reduce((best, curr) => {
      if (curr.amount > best.amount) return curr;
      if (curr.amount === best.amount && curr.date > best.date) return curr;
      return best;
    }, scopedExpenses[0]);
  }, [scopedExpenses]);

  // Record 2: Highest Spending Day
  const highestSpendingDay = useMemo(() => {
    if (scopedExpenses.length === 0) return null;
    const dayMap = new Map<string, { date: string; total: number; count: number }>();
    for (const exp of scopedExpenses) {
      const existing = dayMap.get(exp.date);
      if (existing) {
        existing.total = roundCurrency(existing.total + exp.amount);
        existing.count += 1;
      } else {
        dayMap.set(exp.date, { date: exp.date, total: roundCurrency(exp.amount), count: 1 });
      }
    }
    let best: { date: string; total: number; count: number } | null = null;
    for (const entry of dayMap.values()) {
      if (!best || entry.total > best.total || (entry.total === best.total && entry.date > best.date)) {
        best = entry;
      }
    }
    return best;
  }, [scopedExpenses]);

  // Record 3: Most Frequent Purchase (case-insensitive normalized description)
  const mostFrequentPurchase = useMemo(() => {
    if (scopedExpenses.length === 0) return null;
    const freqMap = new Map<
      string,
      { displayLabel: string; count: number; totalSpend: number; category: Category }
    >();
    for (const exp of scopedExpenses) {
      const key = exp.description.trim().toLowerCase();
      if (!key) continue;
      const existing = freqMap.get(key);
      if (existing) {
        existing.count += 1;
        existing.totalSpend = roundCurrency(existing.totalSpend + exp.amount);
      } else {
        freqMap.set(key, {
          displayLabel: exp.description.trim(),
          count: 1,
          totalSpend: roundCurrency(exp.amount),
          category: exp.category,
        });
      }
    }
    let best: { displayLabel: string; count: number; totalSpend: number; category: Category } | null =
      null;
    for (const entry of freqMap.values()) {
      if (
        !best ||
        entry.count > best.count ||
        (entry.count === best.count && entry.totalSpend > best.totalSpend)
      ) {
        best = entry;
      }
    }
    return best;
  }, [scopedExpenses]);

  // Most Expensive #1 Entry by Category + Total & Average
  const categoryRecords = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const items = scopedExpenses.filter((e) => e.category === cat);
      if (items.length === 0) return null;
      const total = roundCurrency(items.reduce((s, i) => s + i.amount, 0));
      const average = roundCurrency(total / items.length);
      const topEntry = items.reduce(
        (best, curr) => (curr.amount > best.amount ? curr : best),
        items[0]
      );
      return {
        category: cat,
        count: items.length,
        total,
        average,
        percentage: totalSpend > 0 ? roundCurrency((total / totalSpend) * 100) : 0,
        topEntry,
      };
    })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.topEntry.amount - a.topEntry.amount);
  }, [scopedExpenses, totalSpend]);

  // Ranked Expenses Explorer (Strictly sorted by Amount)
  const rankedExpenses = useMemo(() => {
    const filtered = scopedExpenses.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesDesc = item.description.toLowerCase().includes(q);
        const matchesCat = item.category.toLowerCase().includes(q);
        const matchesAmt = item.amount.toString().includes(q);
        if (!matchesDesc && !matchesCat && !matchesAmt) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const amtDiff = sortDirection === 'desc' ? b.amount - a.amount : a.amount - b.amount;
      if (amtDiff !== 0) return amtDiff;
      return b.date.localeCompare(a.date);
    });
  }, [scopedExpenses, selectedCategory, searchQuery, sortDirection]);

  const rankedTotal = useMemo(
    () => roundCurrency(rankedExpenses.reduce((s, e) => s + e.amount, 0)),
    [rankedExpenses]
  );

  const scopeTitle =
    scope === 'all' ? 'All Time (Since Nov 1, 2026)' : formatMonthKey(scope);

  const heartbeatLabel = dailyStatus?.pinged_at
    ? `Auto Daily Check: Active · Last checked ${formatHeartbeatDate(dailyStatus.pinged_at)}`
    : statusLoaded
    ? 'Auto Daily Check: Active · Runs daily at 12:30 AM PH'
    : 'Auto Daily Check: Checking status…';

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Page Hero Header & Dynamic Scope Switcher */}
      <section className="ios-wallet-card rounded-[24px] ring-1 ring-inset ring-white/25 p-5 sm:p-6 text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-14 w-56 h-56 rounded-full bg-white/[0.14] blur-3xl"
        />

        <div className="relative z-10 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-white/85">
                <BarChart3 className="w-4 h-4" />
                <span>Spending Analytics &amp; Rankings</span>
              </div>
              <h1 className="text-[24px] sm:text-[30px] font-bold tracking-[-0.03em] leading-tight">
                Statistics
              </h1>
              <p className="text-[13px] font-medium text-white/85 tabular-nums">
                {scopeTitle} · {scopedExpenses.length}{' '}
                {scopedExpenses.length === 1 ? 'transaction' : 'transactions'} ·{' '}
                <span className="font-bold text-white">{formatCurrency(totalSpend)}</span>
              </p>
            </div>

            {/* Dynamic Scrollable Scope Switcher (All Time + Nov 2026 through Current Month) */}
            <div
              role="tablist"
              aria-label="Statistics time scope"
              className="flex items-center gap-1 p-1 rounded-[14px] bg-white/[0.18] backdrop-blur-md ring-1 ring-inset ring-white/20 overflow-x-auto no-scrollbar max-w-full"
            >
              {scopeOptions.map((opt) => {
                const active = scope === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setScope(opt.id)}
                    className={`px-3 py-1.5 rounded-[10px] text-[12px] font-semibold whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer ${
                      active
                        ? 'bg-white text-[#1D1D1F] shadow-sm'
                        : 'text-white/85 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subtle Live Keep-Alive Heartbeat Status & No-Spend Pill */}
          <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-medium text-white/85">
            <div className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#30D158] shadow-[0_0_8px_rgba(48,209,88,0.85)] shrink-0" />
              <Activity className="w-3.5 h-3.5 opacity-85 shrink-0" />
              <span className="tabular-nums">{heartbeatLabel}</span>
            </div>

            {noSpendStats.elapsedDays > 0 && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.16] ring-1 ring-inset ring-white/20 text-white tabular-nums">
                <Leaf className="w-3 h-3 text-[#30D158] shrink-0" />
                <span>
                  {noSpendStats.noSpendDays} No-Spend{' '}
                  {noSpendStats.noSpendDays === 1 ? 'Day' : 'Days'} ({noSpendStats.percentage}%)
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {isLoadingExpenses ? (
        <div className="ios-card rounded-[24px] p-10 flex items-center justify-center gap-2.5 text-[13px] font-medium text-[#6E7685] dark:text-[#98989D]">
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--ios-accent)' }} />
          <span>Calculating spending statistics…</span>
        </div>
      ) : scopedExpenses.length === 0 ? (
        <div className="ios-card rounded-[24px] p-10 text-center space-y-3">
          <div className="ios-subtle w-12 h-12 rounded-[16px] flex items-center justify-center mx-auto text-[#6E7685]">
            <BarChart3 className="w-5 h-5" />
          </div>
          <h2 className="text-[16px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            No expenses in {scopeTitle}
          </h2>
          <p className="text-[13px] text-[#6E7685] dark:text-[#98989D]">
            {noSpendStats.elapsedDays > 0
              ? `${noSpendStats.noSpendDays} of ${noSpendStats.elapsedDays} completed ${
                  noSpendStats.elapsedDays === 1 ? 'day' : 'days'
                } (${noSpendStats.percentage}%) recorded as No-Spend.`
              : 'Log transactions in the Tracker tab or switch time scopes above.'}
          </p>
        </div>
      ) : (
        <>
          {/* Section 1: Top Spending Records + No-Spend Days (4 Bento Highlight Cards) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {/* Card 1: Most Expensive Expense */}
            <div className="ios-card rounded-[24px] p-5 sm:p-6 flex flex-col justify-between gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#6E7685] dark:text-[#98989D]">
                  Most Expensive Expense
                </span>
                <div className="w-9 h-9 rounded-[11px] bg-[#FF9500]/14 text-[#FF9500] flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4" />
                </div>
              </div>

              {mostExpensive && (
                <div className="space-y-2">
                  <div className="text-[26px] sm:text-[28px] font-bold tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums leading-none">
                    {formatCurrency(mostExpensive.amount)}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[14px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate max-w-full">
                      {mostExpensive.description}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${CATEGORY_CONFIG[mostExpensive.category].color}`}
                    >
                      {mostExpensive.category}
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6E7685] dark:text-[#98989D] tabular-nums">
                    <Clock className="w-3.5 h-3.5 opacity-75 shrink-0" />
                    <span>{formatDateAndTime(mostExpensive)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Card 2: Highest Spending Day */}
            <div className="ios-card rounded-[24px] p-5 sm:p-6 flex flex-col justify-between gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#6E7685] dark:text-[#98989D]">
                  Highest Spending Day
                </span>
                <div className="w-9 h-9 rounded-[11px] bg-[#FF2D55]/14 text-[#FF2D55] flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4" />
                </div>
              </div>

              {highestSpendingDay && (
                <div className="space-y-2">
                  <div className="text-[26px] sm:text-[28px] font-bold tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums leading-none">
                    {formatCurrency(highestSpendingDay.total)}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[14px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
                      {formatDate(highestSpendingDay.date)}
                    </span>
                    {getCustomWeekForDate(highestSpendingDay.date) && (
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-primary)',
                        }}
                      >
                        {getCustomWeekForDate(highestSpendingDay.date)?.label}
                      </span>
                    )}
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6E7685] dark:text-[#98989D] tabular-nums">
                    <Calendar className="w-3.5 h-3.5 opacity-75 shrink-0" />
                    <span>
                      {highestSpendingDay.count}{' '}
                      {highestSpendingDay.count === 1 ? 'item logged' : 'items logged'} that day
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Card 3: Most Frequent Purchase */}
            <div className="ios-card rounded-[24px] p-5 sm:p-6 flex flex-col justify-between gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#6E7685] dark:text-[#98989D]">
                  Most Frequent Purchase
                </span>
                <div className="w-9 h-9 rounded-[11px] bg-[#007AFF]/14 text-[#007AFF] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
                  <Repeat className="w-4 h-4" />
                </div>
              </div>

              {mostFrequentPurchase && (
                <div className="space-y-2">
                  <div className="text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7] truncate leading-tight">
                    {mostFrequentPurchase.displayLabel}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="text-[12px] font-semibold px-2.5 py-0.5 rounded-full tabular-nums"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      {mostFrequentPurchase.count}× logged
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${CATEGORY_CONFIG[mostFrequentPurchase.category].color}`}
                    >
                      {mostFrequentPurchase.category}
                    </span>
                  </div>
                  <div className="text-[12px] font-medium text-[#6E7685] dark:text-[#98989D] tabular-nums">
                    Combined spend:{' '}
                    <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {formatCurrency(mostFrequentPurchase.totalSpend)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Card 4: No-Spend Days */}
            <div className="ios-card rounded-[24px] p-5 sm:p-6 flex flex-col justify-between gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#6E7685] dark:text-[#98989D]">
                  No-Spend Days
                </span>
                <div className="w-9 h-9 rounded-[11px] bg-[#34C759]/14 text-[#1B873A] dark:text-[#30D158] flex items-center justify-center shrink-0">
                  <Leaf className="w-4 h-4" />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-baseline gap-2">
                  <span className="text-[26px] sm:text-[28px] font-bold tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums leading-none">
                    {noSpendStats.noSpendDays}
                  </span>
                  <span className="text-[13px] font-semibold text-[#6E7685] dark:text-[#98989D]">
                    {noSpendStats.noSpendDays === 1 ? 'day' : 'days'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-[#34C759]/14 text-[#1B873A] dark:text-[#30D158] tabular-nums">
                    {noSpendStats.percentage}% of elapsed
                  </span>
                </div>

                <div className="text-[12px] font-medium text-[#6E7685] dark:text-[#98989D] tabular-nums">
                  {noSpendStats.elapsedDays > 0
                    ? `Out of ${noSpendStats.elapsedDays} completed ${
                        noSpendStats.elapsedDays === 1 ? 'day' : 'days'
                      }`
                    : 'Starts after first completed day'}
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Most Expensive by Category */}
          <section className="ios-card rounded-[24px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4" style={{ color: 'var(--ios-accent)' }} />
                <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Most Expensive by Category
                </h2>
              </div>
              <span className="text-[12px] font-medium text-[#6E7685] dark:text-[#98989D] tabular-nums">
                #1 peak purchase across {categoryRecords.length} active{' '}
                {categoryRecords.length === 1 ? 'category' : 'categories'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {categoryRecords.map((rec) => {
                const config = CATEGORY_CONFIG[rec.category];
                return (
                  <div
                    key={rec.category}
                    className="ios-subtle rounded-[18px] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${config.badgeBg} ${config.textColor}`}
                        >
                          {getCategoryIcon(rec.category)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                            {rec.category}
                          </div>
                          <div className="text-[11px] font-medium text-[#6E7685] dark:text-[#98989D] tabular-nums">
                            {rec.count} {rec.count === 1 ? 'item' : 'items'} · {rec.percentage}%
                          </div>
                        </div>
                      </div>

                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/80 dark:bg-[#1C1C1E]/80 text-[#6E7685] dark:text-[#98989D] shrink-0">
                        #1 Peak
                      </span>
                    </div>

                    {/* #1 Entry Details */}
                    <div className="rounded-[14px] bg-white/75 dark:bg-[#1C1C1E]/75 p-3 space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[14px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                          {rec.topEntry.description}
                        </span>
                        <span className="text-[15px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums shrink-0">
                          {formatCurrency(rec.topEntry.amount)}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-[#6E7685] dark:text-[#98989D] tabular-nums">
                        {formatDateAndTime(rec.topEntry)}
                      </div>
                    </div>

                    {/* Category Total & Average */}
                    <div className="flex items-center justify-between text-[12px] pt-1 border-t border-black/[0.05] dark:border-white/[0.07] tabular-nums">
                      <span className="text-[#6E7685] dark:text-[#98989D]">
                        Total{' '}
                        <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {formatCurrency(rec.total)}
                        </span>
                      </span>
                      <span className="text-[#6E7685] dark:text-[#98989D]">
                        Avg{' '}
                        <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {formatCurrency(rec.average)}
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 3: Ranked Expenses Explorer (Most → Least Expensive) */}
          <section className="ios-card rounded-[24px] overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Ranked Expenses Explorer
                </h2>
                <p className="text-[12px] font-medium text-[#6E7685] dark:text-[#98989D] tabular-nums">
                  {rankedExpenses.length} {rankedExpenses.length === 1 ? 'entry' : 'entries'} ·{' '}
                  {formatCurrency(rankedTotal)}
                </p>
              </div>

              {/* One-Tap Sort Toggle */}
              <button
                type="button"
                onClick={() => setSortDirection((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                className="ios-subtle-interactive inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] active:scale-95 cursor-pointer"
              >
                {sortDirection === 'desc' ? (
                  <>
                    <ArrowDownWideNarrow
                      className="w-3.5 h-3.5"
                      style={{ color: 'var(--ios-accent)' }}
                    />
                    <span>Most → Least Expensive</span>
                  </>
                ) : (
                  <>
                    <ArrowUpNarrowWide
                      className="w-3.5 h-3.5"
                      style={{ color: 'var(--ios-accent)' }}
                    />
                    <span>Least → Most Expensive</span>
                  </>
                )}
              </button>
            </div>

            {/* Search & Horizontal Scrollable Category Filter Bar */}
            <div className="border-y border-black/[0.06] dark:border-white/[0.08] px-5 sm:px-6 py-3.5 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#6E7685] dark:text-[#98989D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ranked expenses…"
                  aria-label="Search ranked expenses"
                  className="ios-field w-full h-10 rounded-[12px] pl-9 pr-8 text-[13px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#6E7685] dark:placeholder:text-[#98989D] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E7685] hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  style={
                    selectedCategory === 'All'
                      ? { backgroundColor: 'var(--ios-accent)' }
                      : undefined
                  }
                  className={`text-[12px] px-3.5 py-1.5 rounded-full whitespace-nowrap shrink-0 transition-all cursor-pointer font-semibold ${
                    selectedCategory === 'All'
                      ? 'text-white shadow-xs'
                      : 'ios-subtle-interactive text-[#6E7685] dark:text-[#98989D]'
                  }`}
                >
                  All
                </button>
                {CATEGORIES.map((cat) => {
                  const isSelected = selectedCategory === cat;
                  const config = CATEGORY_CONFIG[cat];
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      style={
                        isSelected
                          ? {
                              backgroundColor: config.accentHex,
                              boxShadow: `0 4px 12px -4px ${config.glowHex}`,
                            }
                          : undefined
                      }
                      className={`inline-flex items-center gap-1.5 text-[12px] px-3.5 py-1.5 rounded-full whitespace-nowrap shrink-0 transition-all cursor-pointer font-semibold ${
                        isSelected
                          ? 'text-white'
                          : 'ios-subtle-interactive text-[#1D1D1F]/80 dark:text-[#F5F5F7]/80'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: isSelected ? '#FFFFFF' : config.accentHex }}
                      />
                      <span>{cat}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ranked List */}
            <div className="p-5 sm:p-6">
              {rankedExpenses.length === 0 ? (
                <div className="ios-subtle rounded-[18px] p-8 text-center text-[13px] text-[#6E7685] dark:text-[#98989D]">
                  No expenses match your filter criteria.
                </div>
              ) : (
                <div className="ios-subtle rounded-[18px] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
                  {rankedExpenses.map((item, idx) => {
                    const rank = idx + 1;
                    const config = CATEGORY_CONFIG[item.category];
                    const customWeek = getCustomWeekForDate(item.date);

                    const rankBadgeClass =
                      rank === 1 && sortDirection === 'desc'
                        ? 'bg-[#FF9500]/20 text-[#B86800] dark:text-[#FF9F0A]'
                        : rank === 2 && sortDirection === 'desc'
                        ? 'bg-slate-400/20 text-slate-700 dark:text-zinc-200'
                        : rank === 3 && sortDirection === 'desc'
                        ? 'bg-amber-700/18 text-amber-800 dark:text-amber-300'
                        : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E7685] dark:text-[#98989D]';

                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-3.5 px-4 hover:bg-black/[0.025] dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Rank Badge (#1, #2, #3...) */}
                          <span
                            className={`min-w-[34px] h-7 px-2 rounded-full inline-flex items-center justify-center text-[12px] font-bold tabular-nums shrink-0 ${rankBadgeClass}`}
                          >
                            #{rank}
                          </span>

                          {/* Squircle Icon */}
                          <div
                            className={`hidden sm:flex w-9 h-9 rounded-[10px] items-center justify-center shrink-0 ${config.badgeBg} ${config.textColor}`}
                          >
                            {getCategoryIcon(item.category)}
                          </div>

                          <div className="min-w-0">
                            <div className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                              {item.description}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#6E7685] dark:text-[#98989D] mt-0.5">
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.2 rounded-full ${config.color}`}
                              >
                                {item.category}
                              </span>
                              <span className="tabular-nums">{formatDateAndTime(item)}</span>
                              {customWeek && (
                                <span
                                  className="text-[11px] font-semibold px-2 py-0.2 rounded-full"
                                  style={{
                                    backgroundColor: 'var(--accent-soft)',
                                    color: 'var(--accent-primary)',
                                  }}
                                >
                                  {customWeek.label}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Bold Right-Aligned Peso Amount */}
                        <div className="text-[15px] sm:text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums shrink-0">
                          {formatCurrency(item.amount)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
