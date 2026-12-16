'use client';

import React from 'react';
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
  Lock,
  Info,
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

function getShortWeekLabel(label: string): string {
  return label
    .replace(/\s*\(College\)/i, '')
    .replace(/\s*\/\s*/g, '/')
    .trim();
}

/**
 * Compact, Always-Visible Gradient Summary Banner (~155–185px on mobile)
 */
export default function DashboardMetrics({
  summary,
  selectedMonth,
  onSelectMonth,
  availableMonths,
  todayDate = '2026-12-16',
}: DashboardMetricsProps) {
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

  // Active / Current Week for the compact 3rd stat pill
  const activeWeek =
    summary.weeklySubtotals.find((w) => todayDate >= w.startDate && todayDate <= w.endDate) ||
    [...summary.weeklySubtotals].reverse().find((w) => w.total > 0) ||
    summary.weeklySubtotals[0] ||
    null;

  // Compact Pace / Streak Pill
  const paceLabel =
    summary.todayTotal === 0
      ? 'Zero spend today ✨'
      : summary.todayTotal <= summary.dailyAverage
      ? 'Under daily pace'
      : 'Above daily pace';

  return (
    <section
      aria-label="Monthly Summary Banner"
      className="hero-bento-card rounded-3xl px-4 py-3.5 sm:px-6 sm:py-4 text-white relative overflow-hidden"
    >
      {/* Soft internal ambient sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-12 w-48 h-48 rounded-full bg-white/15 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-12 w-44 h-44 rounded-full bg-black/10 blur-2xl"
      />

      <div className="relative z-10 space-y-2.5 sm:space-y-3">
        {/* Top Row: Month Switcher Pill (left) + Pace/Status Pill (right) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="inline-flex items-center gap-0.5 bg-white/20 backdrop-blur-md border border-white/25 rounded-full p-0.5">
              <button
                type="button"
                onClick={goToPrevMonth}
                disabled={isAtStartMonth}
                title={isAtStartMonth ? 'Tracker starts strictly on November 1, 2026' : 'Previous month'}
                aria-label="Previous month"
                className="p-1 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center gap-1 px-1.5 sm:px-2 text-xs sm:text-sm font-bold tracking-tight whitespace-nowrap">
                <Calendar className="w-3 h-3 text-white/90 hidden xs:inline sm:inline" />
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
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!isCurrentMonth && (
              <button
                type="button"
                onClick={() => onSelectMonth(effectiveCurrentMonthKey)}
                className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/20 hover:bg-white/30 border border-white/25 text-white transition-colors cursor-pointer shrink-0"
              >
                Today
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(isJan2027Locked || summary.isLocked || selectedMonth > currentMonthKey) ? (
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-black/25 border border-white/20 text-white">
                <Lock className="w-3 h-3" />
                <span>Read-Only</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm border border-white/25 text-white whitespace-nowrap">
                <Activity className="w-3 h-3 shrink-0" />
                <span>{paceLabel}</span>
              </span>
            )}
          </div>
        </div>

        {/* Main Stat Row: Primary Monthly Total (left) + 3 Compact Secondary Stat Pills (right) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-4">
          {/* Primary Left: Monthly Total + item count */}
          <div className="flex items-baseline justify-between md:justify-start md:flex-col gap-2 min-w-0">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-2xl sm:text-3xl lg:text-4xl font-extrabold font-mono tracking-tight tabular-nums text-white drop-shadow-xs leading-none">
                {formatCurrency(summary.total)}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/20 border border-white/20 text-[11px] font-semibold text-white whitespace-nowrap">
                {summary.expenseCount} {summary.expenseCount === 1 ? 'item' : 'items'}
              </span>
            </div>
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-white/75 hidden md:inline">
              Monthly Total · {summary.activeDaysCount} active {summary.activeDaysCount === 1 ? 'day' : 'days'}
            </span>
          </div>

          {/* Secondary Right: Compact 3-Column Translucent Sub-Pills */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 md:min-w-[380px] lg:min-w-[420px]">
            {/* Today */}
            <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 px-2.5 py-1.5 sm:px-3 sm:py-2 min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-white/75 truncate">
                Today
              </div>
              <div className="font-mono font-extrabold text-xs sm:text-sm text-white tabular-nums truncate mt-0.5">
                {formatCurrency(summary.todayTotal)}
              </div>
            </div>

            {/* Daily Avg */}
            <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 px-2.5 py-1.5 sm:px-3 sm:py-2 min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-white/75 truncate">
                Daily Avg
              </div>
              <div className="font-mono font-extrabold text-xs sm:text-sm text-white tabular-nums truncate mt-0.5">
                {formatCurrency(summary.dailyAverage)}
              </div>
            </div>

            {/* Current Week */}
            <div className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 px-2.5 py-1.5 sm:px-3 sm:py-2 min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-white/75 truncate">
                {activeWeek ? getShortWeekLabel(activeWeek.label) : 'This Week'}
              </div>
              <div className="font-mono font-extrabold text-xs sm:text-sm text-white tabular-nums truncate mt-0.5">
                {formatCurrency(activeWeek ? activeWeek.total : 0)}
              </div>
            </div>
          </div>
        </div>

        {/* Thin Bottom Bar: Slim Month Progress + Effective Date Notice */}
        <div className="pt-2 border-t border-white/20 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-white/90">
            <span className="font-mono font-semibold tabular-nums">
              Day {summary.daysElapsed}/{summary.totalDaysInMonth} · {monthProgressPct}%
            </span>
            <span className="inline-flex items-center gap-1 text-white/85">
              <Info className="w-3 h-3 shrink-0" />
              <span>Effective Nov 1, 2026</span>
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-white transition-all duration-500 shadow-[0_0_10px_rgba(255,255,255,0.6)]"
              style={{ width: `${monthProgressPct}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Compact 2-Column Bento Grid for College Term Weekly Subtotals
 * Used in Mobile "Insights & Weeks" tab and Desktop Right Sticky Sidebar
 */
export function WeeklySubtotalsCard({
  summary,
  selectedMonth,
  todayDate = '2026-12-16',
}: {
  summary: MonthSummary;
  selectedMonth: string;
  todayDate?: string;
}) {
  const maxWeeklyTotal = Math.max(...summary.weeklySubtotals.map((w) => w.total), 1);

  const weeklySubtitle =
    selectedMonth === '2026-12'
      ? 'Nov 30 – Dec 31 (College)'
      : selectedMonth === '2026-11'
      ? 'Nov 1 – Nov 29 (Mon – Sun)'
      : 'Weekly Intervals';

  return (
    <div className="bento-card rounded-3xl p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BarChart3 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-zinc-200 truncate">
            Weekly Subtotals
          </h3>
        </div>
        <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 truncate">
          {weeklySubtitle}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {summary.weeklySubtotals.map((week: WeeklySubtotal, idx: number) => {
          const barPercent =
            maxWeeklyTotal > 0
              ? Math.min(100, Math.round((week.total / maxWeeklyTotal) * 100))
              : 0;
          const isNonZero = week.total > 0;
          const isActiveWeek = todayDate >= week.startDate && todayDate <= week.endDate;
          const isLastOdd =
            summary.weeklySubtotals.length % 2 === 1 && idx === summary.weeklySubtotals.length - 1;

          return (
            <div
              key={week.weekIndex}
              style={
                isActiveWeek
                  ? {
                      borderColor: 'var(--accent-mid)',
                      boxShadow: '0 0 0 2px var(--accent-soft)',
                    }
                  : undefined
              }
              className={`rounded-2xl p-3 border transition-all duration-200 ${
                isLastOdd ? 'col-span-2' : ''
              } ${
                isActiveWeek
                  ? 'bg-white dark:bg-zinc-900'
                  : isNonZero
                  ? 'bg-slate-50/75 dark:bg-zinc-950/60 border-slate-200/80 dark:border-white/10'
                  : 'bg-slate-50/40 dark:bg-zinc-950/30 border-slate-200/60 dark:border-white/5 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-0.5">
                <span className="text-xs font-bold text-slate-800 dark:text-zinc-100 truncate">
                  {week.label}
                </span>
                {isActiveWeek ? (
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded-full text-white shrink-0"
                    style={{ backgroundImage: 'var(--cta-gradient)' }}
                  >
                    Now
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono shrink-0">
                    {week.count} tx
                  </span>
                )}
              </div>

              <div className="text-[10px] font-medium text-slate-500 dark:text-zinc-400 mb-1.5 truncate">
                {week.dateRange}
              </div>

              <div className="font-mono font-extrabold text-sm sm:text-base text-slate-900 dark:text-zinc-100 tabular-nums">
                {formatCurrency(week.total)}
              </div>

              <div className="w-full bg-slate-200/70 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden mt-2">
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
  );
}

/**
 * Top Category Highlight Bento Card
 * Used in Mobile "Insights & Weeks" tab and Desktop Right Sticky Sidebar
 */
export function TopCategoryCard({ summary }: { summary: MonthSummary }) {
  const topCategory = summary.categoryBreakdown.find((c) => c.total > 0) || null;
  const topCatConfig = topCategory ? CATEGORY_CONFIG[topCategory.category] : null;

  return (
    <div className="bento-card rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        {topCategory && topCatConfig ? (
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${topCatConfig.badgeBg} ${topCatConfig.border} ${topCatConfig.textColor}`}
          >
            {getCategoryIcon(topCategory.category)}
          </div>
        ) : (
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-white/10 text-slate-400">
            <Award className="w-4 h-4" />
          </div>
        )}

        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Top Category
          </div>
          {topCategory && topCatConfig ? (
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
              <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-zinc-50 truncate">
                {topCategory.category}
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${topCatConfig.color}`}
              >
                {topCategory.percentage}%
              </span>
            </div>
          ) : (
            <div className="text-xs font-medium text-slate-500 dark:text-zinc-400 mt-0.5">
              No spend yet this month
            </div>
          )}
        </div>
      </div>

      <div className="text-right shrink-0">
        {topCategory ? (
          <>
            <div className="text-base sm:text-lg font-extrabold font-mono tracking-tight text-slate-900 dark:text-zinc-50 tabular-nums">
              {formatCurrency(topCategory.total)}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-zinc-400 font-mono">
              {topCategory.count} {topCategory.count === 1 ? 'item' : 'items'}
            </div>
          </>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-slate-500 dark:text-zinc-400">
            <Flame className="w-3 h-3" style={{ color: 'var(--accent-primary)' }} />
            <span>{summary.activeDaysCount}d</span>
          </span>
        )}
      </div>
    </div>
  );
}
