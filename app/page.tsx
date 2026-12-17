'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useExpenses } from '@/components/ExpensesProvider';
import { formatCurrency } from '@/lib/utils';
import { BUILD_CHANGELOG } from '@/lib/changelog';
import DashboardMetrics, {
  WeeklySubtotalsCard,
  TopCategoryCard,
} from '@/components/DashboardMetrics';
import ExpenseForm from '@/components/ExpenseForm';
import ExpenseList from '@/components/ExpenseList';
import CategoryBreakdown from '@/components/CategoryBreakdown';
import DataExportImport from '@/components/DataExportImport';
import {
  Plus,
  Command,
  Loader2,
  ReceiptText,
  BarChart3,
  Sparkles,
  ArrowRight,
} from 'lucide-react';

function LatestBuildWidget() {
  const latest = BUILD_CHANGELOG[0];
  return (
    <div className="ios-card rounded-[24px] p-5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--ios-accent)' }} />
          <span className="text-[13px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            Latest Build Update
          </span>
        </div>
        <span
          className="text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums shrink-0"
          style={{
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent-primary)',
          }}
        >
          {latest.version} · {latest.date}
        </span>
      </div>

      <p className="text-[12px] text-[#6E7685] dark:text-[#98989D] leading-relaxed line-clamp-2">
        <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{latest.title}:</span>{' '}
        {latest.summary}
      </p>

      <Link
        href="/updates"
        className="inline-flex items-center gap-1 text-[12px] font-semibold hover:underline transition-opacity"
        style={{ color: 'var(--ios-accent)' }}
      >
        <span>View full timeline</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}

export default function HomePage() {
  const {
    expenses,
    isLoadingExpenses,
    todayDate,
    selectedMonth,
    setSelectedMonth,
    availableMonths,
    monthSummary,
    showToast,
    handleAddExpense,
    handleUpdateExpense,
    handleDeleteExpense,
    handleImportExpenses,
    handleResetToDemo,
    handleClearAll,
  } = useExpenses();

  const [isFormOpen, setIsFormOpen] = useState<boolean>(true);
  const [isInputFocused, setIsInputFocused] = useState<boolean>(false);
  const [activeMobileTab, setActiveMobileTab] = useState<'log' | 'insights'>('log');

  const formRef = useRef<HTMLDivElement>(null);

  // Detect mobile keyboard / input focus globally to prevent overlapping sticky bar
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        setIsInputFocused(true);
      }
    };
    const handleFocusOut = () => {
      setTimeout(() => {
        const active = document.activeElement?.tagName?.toLowerCase();
        if (active !== 'input' && active !== 'textarea' && active !== 'select') {
          setIsInputFocused(false);
        }
      }, 80);
    };

    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);
    return () => {
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  const scrollToForm = useCallback(() => {
    setActiveMobileTab('log');
    setIsFormOpen(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const descInput =
        formRef.current?.querySelector<HTMLInputElement>(
          'input[data-expense-description="true"]'
        ) || formRef.current?.querySelector('input');
      descInput?.focus();
    }, 60);
  }, []);

  // Global keyboard shortcuts (N or / to log new expense)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') {
        return;
      }
      if (e.key === 'n' || e.key === 'N' || e.key === '/') {
        e.preventDefault();
        scrollToForm();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [scrollToForm]);

  return (
    <>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        {isLoadingExpenses ? (
          <div className="ios-card rounded-[24px] p-8 flex items-center justify-center gap-2.5 text-[13px] font-medium text-[#6E7685] dark:text-[#98989D]">
            <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--ios-accent)' }} />
            <span>Syncing your transactions…</span>
          </div>
        ) : (
          <>
            {/* Compact Always-Visible Apple Wallet Summary Banner */}
            <DashboardMetrics
              summary={monthSummary}
              selectedMonth={selectedMonth}
              onSelectMonth={setSelectedMonth}
              availableMonths={availableMonths}
              todayDate={todayDate}
            />

            {/* Genuine iOS Segmented Control (< lg screens only) */}
            <div
              role="tablist"
              aria-label="Dashboard sections"
              className="lg:hidden sticky top-[138px] md:top-[102px] z-30"
            >
              <div className="ios-segment-track relative grid grid-cols-2 p-[3px] rounded-[14px] ring-1 ring-black/[0.04] dark:ring-white/[0.08] shadow-xs">
                {/* Sliding Elevated Pill Thumb */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] rounded-[11px] bg-white dark:bg-[#636366] shadow-[0_2px_8px_rgba(0,0,0,0.08),0_0_0_0.5px_rgba(0,0,0,0.04)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    activeMobileTab === 'insights' ? 'translate-x-full' : 'translate-x-0'
                  }`}
                />

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMobileTab === 'log'}
                  onClick={() => setActiveMobileTab('log')}
                  className={`relative z-10 flex items-center justify-center gap-1.5 py-2 px-3 rounded-[11px] text-[13px] font-semibold transition-colors duration-200 cursor-pointer ${
                    activeMobileTab === 'log'
                      ? 'text-[#1D1D1F] dark:text-white'
                      : 'text-[#6E7685] dark:text-[#98989D]'
                  }`}
                >
                  <ReceiptText className="w-3.5 h-3.5 shrink-0" />
                  <span>Log &amp; History</span>
                  <span
                    className={`text-[11px] font-semibold tabular-nums px-1.5 py-0.2 rounded-full ${
                      activeMobileTab === 'log'
                        ? 'bg-black/[0.06] dark:bg-white/20 text-[#1D1D1F] dark:text-white'
                        : 'bg-black/[0.05] dark:bg-white/10 text-[#6E7685] dark:text-[#98989D]'
                    }`}
                  >
                    {monthSummary.expenseCount}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMobileTab === 'insights'}
                  onClick={() => setActiveMobileTab('insights')}
                  className={`relative z-10 flex items-center justify-center gap-1.5 py-2 px-3 rounded-[11px] text-[13px] font-semibold transition-colors duration-200 cursor-pointer ${
                    activeMobileTab === 'insights'
                      ? 'text-[#1D1D1F] dark:text-white'
                      : 'text-[#6E7685] dark:text-[#98989D]'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                  <span>Insights &amp; Weeks</span>
                </button>
              </div>
            </div>

            {/* Balanced Two-Column Main Workspace (Action-First on Mobile & Desktop) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
              {/* Left / Main Column (7 cols on Desktop; active on Mobile "Log & History" tab) */}
              <div
                className={`${
                  activeMobileTab === 'log' ? 'block' : 'hidden'
                } lg:block lg:col-span-7 space-y-5`}
              >
                {/* 1. Compact Collapsible Log New Expense Card */}
                <div ref={formRef}>
                  <ExpenseForm
                    onAddExpense={handleAddExpense}
                    onInstantToast={(msg) => showToast(msg, 'error')}
                    currentDateISO={todayDate}
                    selectedMonth={selectedMonth}
                    isOpen={isFormOpen}
                    onToggleOpen={() => setIsFormOpen((p) => !p)}
                  />
                </div>

                {/* 2. Transaction History Feed Directly Below */}
                <ExpenseList
                  expenses={expenses}
                  onUpdateExpense={handleUpdateExpense}
                  onDeleteExpense={handleDeleteExpense}
                  selectedMonth={selectedMonth}
                  onToast={(msg) => showToast(msg, 'error')}
                  currentDateISO={todayDate}
                />

                {/* Mobile Bottom Latest Build Update Micro-Widget */}
                <div className="lg:hidden">
                  <LatestBuildWidget />
                </div>
              </div>

              {/* Right Sticky Sidebar (5 cols on Desktop; active on Mobile "Insights & Weeks" tab) */}
              <aside
                className={`${
                  activeMobileTab === 'insights' ? 'block' : 'hidden'
                } lg:block lg:col-span-5 lg:sticky lg:top-20 space-y-5`}
              >
                {/* 1. College Term Weekly Subtotals */}
                <WeeklySubtotalsCard
                  summary={monthSummary}
                  selectedMonth={selectedMonth}
                  todayDate={todayDate}
                />

                {/* 2. Top Category Highlight Card */}
                <TopCategoryCard summary={monthSummary} />

                {/* 3. Interactive Category Breakdown Card */}
                <CategoryBreakdown
                  categories={monthSummary.categoryBreakdown}
                  totalMonthlySpent={monthSummary.total}
                />

                {/* 4. Reports (PDF / Excel / JSON) & Portability Card */}
                <DataExportImport
                  expenses={expenses}
                  selectedMonth={selectedMonth}
                  onImportExpenses={handleImportExpenses}
                  onResetToDemo={handleResetToDemo}
                  onClearAll={handleClearAll}
                  onToast={(msg) => showToast(msg, 'success')}
                />

                {/* 5. Latest Build Update Micro-Widget (Desktop Sidebar + Mobile Insights) */}
                <LatestBuildWidget />

                {/* Desktop-Only Keyboard & Sync Hints */}
                <div className="hidden md:flex flex-wrap items-center gap-x-4 gap-y-1 px-2 text-[12px] text-[#6E7685] dark:text-[#98989D]">
                  <span className="inline-flex items-center gap-1">
                    <Command className="w-3 h-3" />
                    <span>
                      Press <kbd className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">N</kbd> or{' '}
                      <kbd className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">/</kbd> to quick log
                    </span>
                  </span>
                  <span>· Offline-first cloud sync</span>
                </div>
              </aside>
            </div>
          </>
        )}
      </main>

      {/* Mobile Sticky Quick Action Bar — Hidden whenever the form is open or any input is focused */}
      {(!isFormOpen || activeMobileTab === 'insights') && !isInputFocused && (
        <div className="lg:hidden fixed bottom-3 left-4 right-4 z-40 ios-card flex items-center justify-between p-2.5 pl-4 rounded-[20px] shadow-[0_12px_36px_rgba(15,23,42,0.16)] animate-fade-slide-in">
          <div className="flex flex-col">
            <span className="text-[11px] font-medium text-[#6E7685] dark:text-[#98989D]">
              Today&apos;s Spend
            </span>
            <span className="text-[15px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
              {formatCurrency(monthSummary.todayTotal)}
            </span>
          </div>

          <button
            type="button"
            onClick={scrollToForm}
            className="ios-cta-btn flex items-center gap-1.5 px-4 py-2.5 rounded-[14px] text-white font-semibold text-[13px] active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Quick Log</span>
          </button>
        </div>
      )}
    </>
  );
}
