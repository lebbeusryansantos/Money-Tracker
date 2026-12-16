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
 * Apple Wallet-inspired Compact Always-Visible Summary Banner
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

  // Active / Current Week for the compact 3rd stat chip
  const activeWeek =
    summary.weeklySubtotals.find((w) => todayDate >= w.startDate && todayDate <= w.endDate) ||
    [...summary.weeklySubtotals].reverse().find((w) => w.total > 0) ||
    summary.weeklySubtotals[0] ||
    null;

  // Compact Pace / Status Pill
  const paceLabel =
    summary.todayTotal === 0
      ? 'Zero spend today'
      : summary.todayTotal <= summary.dailyAverage
      ? 'Under daily pace'
      : 'Above daily pace';

  return (
    <section
      aria-label="Monthly Summary Banner"
      className="ios-wallet-card rounded-[24px] ring-1 ring-inset ring-white/25 px-4 py-3.5 sm:px-6 sm:py-4.5 text-white relative overflow-hidden"
    >
      {/* Subtle Apple Card specular light glaze */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-14 w-56 h-56 rounded-full bg-white/[0.14] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -left-12 w-48 h-48 rounded-full bg-black/[0.12] blur-3xl"
      />

      <div className="relative z-10 space-y-3">
        {/* Top Row: Month Switcher Pill (left) + Pace/Status Pill (right) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="inline-flex items-center gap-0.5 bg-white/[0.16] backdrop-blur-md ring-1 ring-inset ring-white/20 rounded-full p-0.5">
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
              <div className="flex items-center gap-1.5 px-2 text-[13px] font-semibold tracking-[-0.01em] whitespace-nowrap">
                <Calendar className="w-3.5 h-3.5 text-white/85 hidden sm:inline" />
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
                className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/[0.18] hover:bg-white/[0.28] ring-1 ring-inset ring-white/20 text-white transition-all active:scale-95 cursor-pointer shrink-0"
              >
                Today
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isJan2027Locked || summary.isLocked || selectedMonth > currentMonthKey ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-black/25 ring-1 ring-inset ring-white/20 text-white">
                <Lock className="w-3 h-3" />
                <span>Read-only</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/[0.16] backdrop-blur-md ring-1 ring-inset ring-white/20 text-white whitespace-nowrap">
                <Activity className="w-3 h-3 shrink-0 opacity-90" />
                <span>{paceLabel}</span>
              </span>
            )}
          </div>
        </div>

        {/* Main Stat Row: Primary Monthly Total (left) + 3 Translucent Frosted Stat Chips (right) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-4">
          {/* Primary Left: Monthly Total + item count */}
          <div className="flex items-baseline justify-between md:justify-start md:flex-col gap-2 min-w-0">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span className="text-[28px] sm:text-[34px] lg:text-[38px] font-bold tracking-[-0.03em] tabular-nums text-white leading-none">
                {formatCurrency(summary.total)}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/[0.18] ring-1 ring-inset ring-white/20 text-[12px] font-semibold text-white whitespace-nowrap tabular-nums">
                {summary.expenseCount} {summary.expenseCount === 1 ? 'item' : 'items'}
              </span>
            </div>
            <span className="text-[12px] font-medium text-white/80 hidden md:inline tabular-nums">
              Monthly total · {summary.activeDaysCount} active {summary.activeDaysCount === 1 ? 'day' : 'days'}
            </span>
          </div>

          {/* Secondary Right: Compact 3-Column Frosted Chips */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 md:min-w-[380px] lg:min-w-[420px]">
            {/* Today */}
            <div className="rounded-2xl bg-white/[0.16] backdrop-blur-md ring-1 ring-inset ring-white/15 px-2.5 py-2 sm:px-3 min-w-0">
              <div className="text-[11px] font-semibold tracking-wide text-white/80 truncate">
                Today
              </div>
              <div className="font-semibold text-[13px] sm:text-[15px] tracking-[-0.015em] text-white tabular-nums truncate mt-0.5">
                {formatCurrency(summary.todayTotal)}
              </div>
            </div>

            {/* Daily Avg */}
            <div className="rounded-2xl bg-white/[0.16] backdrop-blur-md ring-1 ring-inset ring-white/15 px-2.5 py-2 sm:px-3 min-w-0">
              <div className="text-[11px] font-semibold tracking-wide text-white/80 truncate">
                Daily avg
              </div>
              <div className="font-semibold text-[13px] sm:text-[15px] tracking-[-0.015em] text-white tabular-nums truncate mt-0.5">
                {formatCurrency(summary.dailyAverage)}
              </div>
            </div>

            {/* Current Week */}
            <div className="rounded-2xl bg-white/[0.16] backdrop-blur-md ring-1 ring-inset ring-white/15 px-2.5 py-2 sm:px-3 min-w-0">
              <div className="text-[11px] font-semibold tracking-wide text-white/80 truncate">
                {activeWeek ? getShortWeekLabel(activeWeek.label) : 'This week'}
              </div>
              <div className="font-semibold text-[13px] sm:text-[15px] tracking-[-0.015em] text-white tabular-nums truncate mt-0.5">
                {formatCurrency(activeWeek ? activeWeek.total : 0)}
              </div>
            </div>
          </div>
        </div>

        {/* Thin Bottom Bar: Clean White Progress Track + Effective Date Caption */}
        <div className="pt-2 border-t border-white/15 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-white/85 tabular-nums">
            <span>
              Day {summary.daysElapsed} of {summary.totalDaysInMonth} · {monthProgressPct}%
            </span>
            <span className="inline-flex items-center gap-1 text-white/80">
              <Info className="w-3 h-3 shrink-0" />
              <span>Effective Nov 1, 2026</span>
            </span>
          </div>
          <div className="w-full h-[5px] rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-white transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${monthProgressPct}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * iOS Inset Grouped Compact 2-Column Grid for College Term Weekly Subtotals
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
      ? 'Nov 1 – Nov 29'
      : 'Weekly intervals';

  return (
    <div className="ios-card rounded-[22px] p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BarChart3 className="w-4 h-4 shrink-0" style={{ color: 'var(--ios-accent)' }} />
          <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            Weekly Subtotals
          </h3>
        </div>
        <span className="text-[12px] font-medium text-[#86868B] dark:text-[#98989D] truncate">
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
                      backgroundColor: 'var(--accent-soft)',
                    }
                  : undefined
              }
              className={`rounded-[16px] p-3 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isLastOdd ? 'col-span-2' : ''
              } ${
                isActiveWeek
                  ? ''
                  : isNonZero
                  ? 'bg-[#F2F2F7]/80 dark:bg-[#2C2C2E]'
                  : 'bg-[#F2F2F7]/50 dark:bg-[#2C2C2E]/60 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-0.5">
                <span className="text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                  {week.label}
                </span>
                {isActiveWeek ? (
                  <span
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full text-white shrink-0"
                    style={{ backgroundColor: 'var(--ios-accent)' }}
                  >
                    Current
                  </span>
                ) : (
                  <span className="text-[11px] font-medium text-[#86868B] dark:text-[#98989D] tabular-nums shrink-0">
                    {week.count} {week.count === 1 ? 'tx' : 'tx'}
                  </span>
                )}
              </div>

              <div className="text-[11px] font-medium text-[#86868B] dark:text-[#98989D] mb-1.5 truncate">
                {week.dateRange}
              </div>

              <div className="font-bold text-[15px] tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
                {formatCurrency(week.total)}
              </div>

              <div className="w-full bg-black/[0.06] dark:bg-white/[0.09] h-1.5 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    width: `${barPercent}%`,
                    backgroundColor: 'var(--ios-accent)',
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
 * Top Category Highlight Card (iOS Apple Health / Wallet Card Style)
 */
export function TopCategoryCard({ summary }: { summary: MonthSummary }) {
  const topCategory = summary.categoryBreakdown.find((c) => c.total > 0) || null;
  const topCatConfig = topCategory ? CATEGORY_CONFIG[topCategory.category] : null;

  return (
    <div className="ios-card rounded-[22px] p-4 sm:p-5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        {topCategory && topCatConfig ? (
          <div
            className={`w-10 h-10 rounded-[11px] flex items-center justify-center shrink-0 ${topCatConfig.badgeBg} ${topCatConfig.textColor}`}
          >
            {getCategoryIcon(topCategory.category)}
          </div>
        ) : (
          <div className="w-10 h-10 rounded-[11px] flex items-center justify-center shrink-0 bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#86868B] dark:text-[#98989D]">
            <Award className="w-4 h-4" />
          </div>
        )}

        <div className="min-w-0">
          <div className="text-[12px] font-medium text-[#86868B] dark:text-[#98989D]">
            Top Category
          </div>
          {topCategory && topCatConfig ? (
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
              <span className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {topCategory.category}
              </span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${topCatConfig.color}`}
              >
                {topCategory.percentage}%
              </span>
            </div>
          ) : (
            <div className="text-[13px] font-medium text-[#86868B] dark:text-[#98989D] mt-0.5">
              No spend yet this month
            </div>
          )}
        </div>
      </div>

      <div className="text-right shrink-0">
        {topCategory ? (
          <>
            <div className="text-[17px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
              {formatCurrency(topCategory.total)}
            </div>
            <div className="text-[11px] font-medium text-[#86868B] dark:text-[#98989D] tabular-nums">
              {topCategory.count} {topCategory.count === 1 ? 'item' : 'items'}
            </div>
          </>
        ) : (
          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#86868B] dark:text-[#98989D] tabular-nums">
            <Flame className="w-3.5 h-3.5" style={{ color: 'var(--ios-accent)' }} />
            <span>{summary.activeDaysCount}d</span>
          </span>
        )}
      </div>
    </div>
  );
}
