'use client';

import React, { useState, useEffect } from 'react';
import { Category, MonthSummary, WeeklySubtotal } from '@/lib/types';
import { CATEGORY_CONFIG, formatCurrency } from '@/lib/utils';
import {
  isJanuary2027Onwards,
  APP_START_MONTH,
  MAX_ALLOWED_MONTH,
} from '@/lib/dateUtils';
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  TrendingUp,
  Sparkles,
  Lock,
  Info,
  Sun,
  Sunset,
  Moon,
  Flame,
  Activity,
  BarChart3,
  Award,
  UtensilsCrossed,
  Car,
  ShoppingBag,
  Film,
  Zap,
  MoreHorizontal,
} from 'lucide-react';

interface DashboardMetricsProps {
  summary: MonthSummary;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  availableMonths: string[];
  todayDate?: string;
}

function getTimeGreeting(hour: number): {
  text: string;
  period: 'morning' | 'afternoon' | 'evening';
} {
  if (hour >= 5 && hour < 12) {
    return { text: 'Good morning — fresh day, clean slate', period: 'morning' };
  }
  if (hour >= 12 && hour < 18) {
    return { text: 'Afternoon check-in — keep your pace steady', period: 'afternoon' };
  }
  return { text: "Evening wrap-up — log today's wins", period: 'evening' };
}

function getCategoryIcon(cat: Category) {
  switch (cat) {
    case 'Food':
      return <UtensilsCrossed className="w-4 h-4" />;
    case 'Transportation':
      return <Car className="w-4 h-4" />;
    case 'Shopping':
      return <ShoppingBag className="w-4 h-4" />;
    case 'Entertainment':
      return <Film className="w-4 h-4" />;
    case 'Utilities':
      return <Zap className="w-4 h-4" />;
    default:
      return <MoreHorizontal className="w-4 h-4" />;
  }
}

export default function DashboardMetrics({
  summary,
  selectedMonth,
  onSelectMonth,
  availableMonths,
  todayDate = '2026-12-16',
}: DashboardMetricsProps) {
  const isMounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const [currentHour, setCurrentHour] = useState<number>(() => new Date().getHours());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentHour(new Date().getHours());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Navigation
  const currentIndex = availableMonths.indexOf(selectedMonth);
  const hasPrevious = currentIndex >= 0 && currentIndex < availableMonths.length - 1;
  const hasNext = currentIndex > 0;

  const isAtStartMonth = selectedMonth <= APP_START_MONTH;
  const isAtMaxMonth = selectedMonth >= MAX_ALLOWED_MONTH;

  const goToPrevMonth = () => {
    if (selectedMonth <= APP_START_MONTH) return;
    if (hasPrevious) {
      const prevCandidate = availableMonths[currentIndex + 1];
      if (prevCandidate < APP_START_MONTH) return;
      onSelectMonth(prevCandidate);
    } else {
      const [y, m] = selectedMonth.split('-').map(Number);
      const prevDate = new Date(y, m - 2, 1);
      const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
      if (prevKey < APP_START_MONTH) return;
      onSelectMonth(prevKey);
    }
  };

  const goToNextMonth = () => {
    if (selectedMonth >= MAX_ALLOWED_MONTH) return;
    if (hasNext) {
      const nextCandidate = availableMonths[currentIndex - 1];
      if (isJanuary2027Onwards(nextCandidate)) return;
      onSelectMonth(nextCandidate);
    } else {
      const [y, m] = selectedMonth.split('-').map(Number);
      const nextDate = new Date(y, m, 1);
      const nextKey = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`;
      if (isJanuary2027Onwards(nextKey)) return;
      onSelectMonth(nextKey);
    }
  };

  const currentMonthKey = todayDate.slice(0, 7);
  const effectiveCurrentMonthKey =
    currentMonthKey > MAX_ALLOWED_MONTH
      ? MAX_ALLOWED_MONTH
      : currentMonthKey < APP_START_MONTH
      ? APP_START_MONTH
      : currentMonthKey;
  const isCurrentMonth = selectedMonth === effectiveCurrentMonthKey;
  const isJan2027Locked = isJanuary2027Onwards(selectedMonth);

  const monthProgressPct = Math.round(
    (summary.daysElapsed / Math.max(1, summary.totalDaysInMonth)) * 100
  );

  // Maximum weekly total for relative bar scaling
  const maxWeeklyTotal = Math.max(
    ...summary.weeklySubtotals.map((w) => w.total),
    1
  );

  const weeklySubtitle =
    selectedMonth === '2026-12'
      ? 'College Term Weeks (Nov 30 – Dec 31)'
      : selectedMonth === '2026-11'
      ? 'Nov 1 – Nov 29 (Mon – Sun)'
      : 'Weekly Intervals';

  // Daily Pulse calculations
  const greeting = getTimeGreeting(currentHour);
  const paceState =
    summary.todayTotal === 0
      ? {
          label: 'Zero spend today ✨',
          classes:
            'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
        }
      : summary.todayTotal <= summary.dailyAverage
      ? {
          label: 'Under daily pace',
          classes:
            'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30',
        }
      : {
          label: 'Above pace',
          classes:
            'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
        };

  // Top category this month
  const topCategory = summary.categoryBreakdown.find((c) => c.total > 0) || null;
  const topCatConfig = topCategory ? CATEGORY_CONFIG[topCategory.category] : null;

  return (
    <section className="space-y-5">
      {/* SECTION 1 — Asymmetric Hero Bento Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Featured Gradient Hero Card (6 cols) */}
        <div className="lg:col-span-6 hero-bento-card rounded-3xl p-6 sm:p-7 text-white relative overflow-hidden flex flex-col justify-between min-h-[256px]">
          {/* Soft internal decorative light orbs */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full bg-white/15 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -left-16 w-56 h-56 rounded-full bg-black/10 blur-2xl"
          />

          {/* Top Row: Month Selector Glass Pill + Daily Pulse Greeting */}
          <div className="relative z-10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Translucent Month Selector Pill */}
              <div className="inline-flex items-center gap-1 bg-white/20 backdrop-blur-md border border-white/25 rounded-full p-1">
                <button
                  type="button"
                  onClick={goToPrevMonth}
                  disabled={isAtStartMonth}
                  title={isAtStartMonth ? 'Tracker starts strictly on November 1, 2026' : 'Previous month'}
                  aria-label="Previous month"
                  className="p-1 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-1.5 px-2.5 text-xs sm:text-sm font-bold tracking-tight">
                  <Calendar className="w-3.5 h-3.5 text-white/90" />
                  <span>{summary.label}</span>
                </div>
                <button
                  type="button"
                  onClick={goToNextMonth}
                  disabled={isAtMaxMonth || isJan2027Locked}
                  title={isAtMaxMonth ? 'January 2027 onwards is strictly locked' : 'Next month'}
                  aria-label="Next month"
                  className="p-1 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {(isJan2027Locked || summary.isLocked || selectedMonth > currentMonthKey) && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-black/25 border border-white/20 text-white">
                    <Lock className="w-3 h-3" />
                    <span>Read-Only</span>
                  </span>
                )}
                {!isCurrentMonth && (
                  <button
                    type="button"
                    onClick={() => onSelectMonth(effectiveCurrentMonthKey)}
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/20 hover:bg-white/30 border border-white/25 text-white transition-colors cursor-pointer"
                  >
                    Today
                  </button>
                )}
              </div>
            </div>

            {/* Daily Pulse Time-Aware Greeting */}
            <div className="inline-flex items-center gap-2 text-xs sm:text-[13px] font-medium text-white/90">
              {isMounted ? (
                greeting.period === 'morning' ? (
                  <Sun className="w-4 h-4 text-amber-200 shrink-0" />
                ) : greeting.period === 'afternoon' ? (
                  <Sunset className="w-4 h-4 text-amber-100 shrink-0" />
                ) : (
                  <Moon className="w-4 h-4 text-white/90 shrink-0" />
                )
              ) : (
                <Sparkles className="w-4 h-4 text-white/90 shrink-0" />
              )}
              <span>{isMounted ? greeting.text : 'Daily pulse — tracking your spending momentum'}</span>
            </div>
          </div>

          {/* Center: Bold Monthly Total Display Numerals */}
          <div className="relative z-10 my-5">
            <div className="text-[11px] font-semibold uppercase tracking-widest text-white/75 mb-1">
              Monthly Total
            </div>
            <div className="flex flex-wrap items-baseline gap-3">
              <div className="text-4xl sm:text-5xl font-extrabold font-mono tracking-tight tabular-nums text-white drop-shadow-xs">
                {formatCurrency(summary.total)}
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/20 text-xs font-semibold text-white">
                {summary.expenseCount} {summary.expenseCount === 1 ? 'item' : 'items'} logged
              </span>
            </div>
          </div>

          {/* Bottom: Translucent Month Progress Bar & Effective Date Badge */}
          <div className="relative z-10 space-y-2 pt-3 border-t border-white/20">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/90">
              <span className="font-mono font-semibold tabular-nums">
                Day {summary.daysElapsed} of {summary.totalDaysInMonth} • {monthProgressPct}%
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-white/85 bg-white/15 px-2.5 py-0.5 rounded-full">
                <Info className="w-3 h-3 shrink-0" />
                <span>Effective Nov 1, 2026</span>
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-white transition-all duration-500 shadow-[0_0_12px_rgba(255,255,255,0.6)]"
                style={{ width: `${monthProgressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Supporting Bento Stat Grid (6 cols: 2 top cards + 1 wide bottom Top Category card) */}
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Card 1: Today's Spend */}
          <div className="bento-card rounded-3xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Today&apos;s Spend
              </span>
              <div className="w-9 h-9 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <Sparkles className="w-4 h-4" />
              </div>
            </div>

            <div>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-slate-900 dark:text-zinc-50 tabular-nums">
                {formatCurrency(summary.todayTotal)}
              </div>
              <div className="mt-3">
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${paceState.classes}`}
                >
                  <Activity className="w-3 h-3 shrink-0" />
                  <span>{paceState.label}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Card 2: Average Daily Spend */}
          <div className="bento-card rounded-3xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Avg Daily Spend
              </span>
              <div className="w-9 h-9 rounded-2xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-500/25 flex items-center justify-center text-sky-600 dark:text-sky-400">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>

            <div>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-slate-900 dark:text-zinc-50 tabular-nums">
                {formatCurrency(summary.dailyAverage)}
              </div>
              <div className="mt-3">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold font-mono px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800/90 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-zinc-300">
                  <Flame className="w-3 h-3 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                  <span>
                    {summary.activeDaysCount} active {summary.activeDaysCount === 1 ? 'day' : 'days'} logged
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Card 3: Top Category This Month (Full Width Bottom Bento Tile) */}
          <div className="sm:col-span-2 bento-card rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {topCategory && topCatConfig ? (
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${topCatConfig.badgeBg} ${topCatConfig.border} ${topCatConfig.textColor}`}
                >
                  {getCategoryIcon(topCategory.category)}
                </div>
              ) : (
                <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-white/10 text-slate-400">
                  <Award className="w-5 h-5" />
                </div>
              )}

              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Top Category This Month
                </div>
                {topCategory && topCatConfig ? (
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <span className="text-lg font-bold text-slate-900 dark:text-zinc-50 truncate">
                      {topCategory.category}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${topCatConfig.color}`}
                    >
                      {topCategory.percentage}% of spend
                    </span>
                  </div>
                ) : (
                  <div className="text-sm font-medium text-slate-500 dark:text-zinc-400 mt-0.5">
                    No expenses logged yet this month
                  </div>
                )}
              </div>
            </div>

            {topCategory && (
              <div className="sm:text-right shrink-0">
                <div className="text-xl sm:text-2xl font-extrabold font-mono tracking-tight text-slate-900 dark:text-zinc-50 tabular-nums">
                  {formatCurrency(topCategory.total)}
                </div>
                <div className="text-xs text-slate-500 dark:text-zinc-400 font-mono">
                  {topCategory.count} {topCategory.count === 1 ? 'transaction' : 'transactions'}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 2 — College Term Weekly Ribbon */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
              Weekly Spending Ribbon
            </h3>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            {weeklySubtitle}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {summary.weeklySubtotals.map((week: WeeklySubtotal) => {
            const barPercent =
              maxWeeklyTotal > 0
                ? Math.min(100, Math.round((week.total / maxWeeklyTotal) * 100))
                : 0;
            const isNonZero = week.total > 0;
            const isActiveWeek = todayDate >= week.startDate && todayDate <= week.endDate;

            return (
              <div
                key={week.weekIndex}
                style={
                  isActiveWeek
                    ? {
                        borderColor: 'var(--accent-mid)',
                        boxShadow: '0 0 0 3px var(--accent-soft), 0 6px 20px -6px var(--accent-glow)',
                      }
                    : undefined
                }
                className={`bento-card rounded-2xl p-3.5 transition-all duration-200 ${
                  !isNonZero && !isActiveWeek ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-xs font-bold text-slate-800 dark:text-zinc-100 truncate">
                    {week.label}
                  </span>
                  {isActiveWeek ? (
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shrink-0"
                      style={{ backgroundImage: 'var(--cta-gradient)' }}
                    >
                      Now
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400 dark:text-zinc-500 font-mono shrink-0">
                      {week.count} tx
                    </span>
                  )}
                </div>

                <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-2 truncate">
                  {week.dateRange}
                </div>

                <div className="font-mono font-extrabold text-base text-slate-900 dark:text-zinc-100 tabular-nums">
                  {formatCurrency(week.total)}
                </div>

                {/* Colorful Mood Pill Progress Bar */}
                <div className="w-full bg-slate-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden mt-2.5">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${barPercent}%`,
                      backgroundImage: 'var(--cta-gradient)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
