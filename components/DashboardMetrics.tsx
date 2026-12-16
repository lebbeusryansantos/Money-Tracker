'use client';

import React, { useState, useEffect } from 'react';
import { MonthSummary, WeeklySubtotal } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';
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
  Wallet,
  Clock,
  BarChart3,
  Sparkles,
  Lock,
  Info,
  Sun,
  Sunset,
  Moon,
  Flame,
  Activity,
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

export default function DashboardMetrics({
  summary,
  selectedMonth,
  onSelectMonth,
  availableMonths,
  todayDate = '2026-12-03',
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
      // Strictly cap before January 2027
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
          label: 'Zero spend so far today ✨',
          classes: 'bg-teal-500/15 text-emerald-300 border-emerald-400/30',
        }
      : summary.todayTotal <= summary.dailyAverage
      ? {
          label: 'Under daily pace',
          classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        }
      : {
          label: 'Above daily pace',
          classes: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        };

  return (
    <section className="space-y-4">
      {/* Top Month Navigation Bar & Effective Date Notice */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900/80 backdrop-blur-md border border-white/[0.09] text-sm font-medium text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
              <Calendar className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{summary.label}</span>
            </div>

            {(isJan2027Locked || summary.isLocked || selectedMonth > currentMonthKey) && (
              <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 font-mono">
                <Lock className="w-3 h-3" />
                <span>{isJan2027Locked ? 'Read-Only / Locked' : 'Read-Only Period'}</span>
              </span>
            )}

            {!isCurrentMonth && (
              <button
                onClick={() => onSelectMonth(effectiveCurrentMonthKey)}
                className="text-xs px-2.5 py-1 rounded-md bg-zinc-800/80 hover:bg-zinc-700/80 border border-white/[0.08] text-zinc-200 transition-colors cursor-pointer"
              >
                Current Month
              </button>
            )}
          </div>

          {/* Month Selector Buttons - Strictly enforces Nov 2026 – Dec 2026 window */}
          <div className="flex items-center gap-1">
            <button
              onClick={goToPrevMonth}
              disabled={isAtStartMonth}
              title={isAtStartMonth ? 'Tracker starts strictly on November 1, 2026' : 'Previous month'}
              aria-label="Previous month"
              className="p-1.5 rounded-lg bg-zinc-900/80 border border-white/[0.08] text-zinc-400 hover:text-zinc-100 hover:border-white/[0.18] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={goToNextMonth}
              disabled={isAtMaxMonth || isJan2027Locked}
              title={isAtMaxMonth ? 'January 2027 onwards is strictly locked' : 'Next month'}
              aria-label="Next month"
              className="p-1.5 rounded-lg bg-zinc-900/80 border border-white/[0.08] text-zinc-400 hover:text-zinc-100 hover:border-white/[0.18] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Motivating Daily Pulse Banner */}
        <div
          className="glass-card bg-zinc-900/60 backdrop-blur-xl border border-white/10 relative overflow-hidden rounded-xl px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5"
          style={{
            backgroundImage:
              'linear-gradient(105deg, var(--accent-soft) 0%, rgba(24, 24, 27, 0.65) 52%, rgba(24, 24, 27, 0.65) 100%)',
          }}
        >
          {/* Time-Aware Personal Greeting */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent-primary)',
              }}
            >
              {isMounted ? (
                greeting.period === 'morning' ? (
                  <Sun className="w-3.5 h-3.5" />
                ) : greeting.period === 'afternoon' ? (
                  <Sunset className="w-3.5 h-3.5" />
                ) : (
                  <Moon className="w-3.5 h-3.5" />
                )
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
            </div>
            <p className="text-xs sm:text-sm font-medium text-zinc-100 tracking-tight truncate">
              {isMounted ? greeting.text : 'Daily pulse — tracking your spending momentum'}
            </p>
          </div>

          {/* Dynamic Pace & Consistency Pills */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full border ${paceState.classes}`}
            >
              <Activity className="w-3 h-3 shrink-0" />
              <span>{paceState.label}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-full bg-zinc-950/60 border border-white/[0.08] text-zinc-300">
              <Flame className="w-3 h-3 shrink-0" style={{ color: 'var(--accent-primary)' }} />
              <span>
                {summary.activeDaysCount} active {summary.activeDaysCount === 1 ? 'day' : 'days'} logged
              </span>
            </span>
          </div>
        </div>

        {/* Subtle Informational Subheader Notice: Effective November 1, 2026 */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900/45 border border-white/[0.06] text-[11px] text-zinc-400">
          <Info className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
          <span>Effective November 1, 2026 — Expense logging and schedule tracking start from Nov 1, 2026 onward.</span>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. Monthly Total Spent — Hero Gradient Metric */}
        <div className="glass-card bg-zinc-900/60 backdrop-blur-xl border border-white/10 relative overflow-hidden rounded-xl p-4">
          <div
            className="absolute -top-6 -right-6 w-32 h-32 rounded-full blur-2xl pointer-events-none opacity-85"
            style={{ backgroundColor: 'var(--accent-soft)' }}
          />
          <div className="flex items-center justify-between text-zinc-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Monthly Total
            </span>
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent-primary)',
              }}
            >
              <Wallet className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-mono font-semibold tracking-tight tabular-nums hero-gradient-text">
            {formatCurrency(summary.total)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-zinc-400">
            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-zinc-800/80 border border-white/[0.06] text-zinc-200 font-mono">
              {summary.expenseCount} {summary.expenseCount === 1 ? 'item' : 'items'}
            </span>
            <span>logged this month</span>
          </div>
        </div>

        {/* 2. Today's Spend — Hero Gradient Metric */}
        <div className="glass-card bg-zinc-900/60 backdrop-blur-xl border border-white/10 relative overflow-hidden rounded-xl p-4">
          <div
            className="absolute -top-6 -right-6 w-32 h-32 rounded-full blur-2xl pointer-events-none opacity-80"
            style={{ backgroundColor: 'var(--accent-soft)' }}
          />
          <div className="flex items-center justify-between text-zinc-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Today&apos;s Spend
            </span>
            <div className="w-7 h-7 rounded-lg bg-fuchsia-500/10 border border-fuchsia-500/25 flex items-center justify-center text-fuchsia-400">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-mono font-semibold tracking-tight tabular-nums hero-gradient-text">
            {formatCurrency(summary.todayTotal)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-zinc-400">
            <span
              className="w-1.5 h-1.5 rounded-full animate-pulse"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            />
            <span>Active day real-time glance</span>
          </div>
        </div>

        {/* 3. Average Daily Spend */}
        <div className="glass-card bg-zinc-900/60 backdrop-blur-xl border border-white/10 relative overflow-hidden rounded-xl p-4">
          <div className="absolute -top-6 -right-6 w-28 h-28 bg-sky-500/15 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between text-zinc-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Avg Daily Spend
            </span>
            <div className="w-7 h-7 rounded-lg bg-sky-500/10 border border-sky-500/25 flex items-center justify-center text-sky-400">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-mono font-semibold tracking-tight text-zinc-100 tabular-nums">
            {formatCurrency(summary.dailyAverage)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-zinc-400">
            <span className="font-mono text-zinc-300">
              {summary.activeDaysCount} {summary.activeDaysCount === 1 ? 'active day' : 'active days'}
            </span>
            <span>· {summary.daysElapsed} days elapsed</span>
          </div>
        </div>

        {/* 4. Active Month Velocity */}
        <div className="glass-card bg-zinc-900/60 backdrop-blur-xl border border-white/10 relative overflow-hidden rounded-xl p-4">
          <div className="absolute -top-6 -right-6 w-28 h-28 bg-amber-500/15 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between text-zinc-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Month Progress
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-mono font-semibold tracking-tight text-zinc-100 tabular-nums">
            {Math.round((summary.daysElapsed / summary.totalDaysInMonth) * 100)}%
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-zinc-400">
            <span className="font-mono text-zinc-300">Day {summary.daysElapsed}</span>
            <span>of {summary.totalDaysInMonth} days in {summary.label.split(' ')[0]}</span>
          </div>
        </div>
      </div>

      {/* Weekly Subtotals Visual Breakdown Bar */}
      <div className="glass-card bg-zinc-900/60 backdrop-blur-xl border border-white/10 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
              Calendar Weekly Subtotals
            </h3>
          </div>
          <span className="text-xs text-zinc-400">{weeklySubtitle}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {summary.weeklySubtotals.map((week: WeeklySubtotal) => {
            const barPercent =
              maxWeeklyTotal > 0
                ? Math.min(100, Math.round((week.total / maxWeeklyTotal) * 100))
                : 0;

            const isNonZero = week.total > 0;

            return (
              <div
                key={week.weekIndex}
                className={`p-2.5 rounded-lg border transition-all duration-150 ${
                  isNonZero
                    ? 'bg-zinc-950/70 border-white/[0.08] hover:border-white/[0.16]'
                    : 'bg-zinc-950/30 border-white/[0.04] opacity-55'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-zinc-200 truncate pr-1">{week.label}</span>
                  <span className="text-[11px] text-zinc-500 font-mono shrink-0">
                    {week.count} {week.count === 1 ? 'tx' : 'txs'}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400 mb-1.5 truncate">
                  {week.dateRange}
                </div>
                <div className="font-mono font-semibold text-sm text-zinc-100 tabular-nums">
                  {formatCurrency(week.total)}
                </div>

                {/* Mood-Accent Progress bar */}
                <div className="w-full bg-zinc-800/70 h-1.5 rounded-full overflow-hidden mt-2">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${barPercent}%`,
                      backgroundImage: 'var(--cta-gradient)',
                      boxShadow: isNonZero ? '0 0 8px var(--accent-glow)' : 'none',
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
