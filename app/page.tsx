'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense, useCallback } from 'react';
import { Expense } from '@/lib/types';
import {
  INITIAL_MOCK_DATA,
  loadStoredExpenses,
  saveStoredExpenses,
  calculateMonthSummary,
  getMonthKey,
  formatCurrency,
} from '@/lib/utils';
import {
  getClientTodayDateISO,
  getMillisecondsUntilMidnight,
  isFutureDate,
  isJanuary2027Onwards,
  APP_START_DATE,
  APP_START_MONTH,
  MAX_ALLOWED_MONTH,
} from '@/lib/dateUtils';
import { checkExpensePermission } from '@/lib/auth';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchCloudExpenses,
  createExpenseInCloud,
  updateExpenseInCloud,
  deleteExpenseFromCloud,
  bulkInsertExpensesInCloud,
  clearAllExpensesInCloud,
} from '@/lib/expenseService';
import { generateUUID } from '@/lib/types';
import DashboardMetrics from '@/components/DashboardMetrics';
import ExpenseForm from '@/components/ExpenseForm';
import ExpenseList from '@/components/ExpenseList';
import CategoryBreakdown from '@/components/CategoryBreakdown';
import DataExportImport from '@/components/DataExportImport';
import AuthBar from '@/components/AuthBar';
import LiveClockBadge from '@/components/LiveClockBadge';
import {
  WalletCards,
  Plus,
  Command,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';

function ExpenseTrackerApp() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isLoadingExpenses, setIsLoadingExpenses] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [todayDate, setTodayDate] = useState<string>(() => getClientTodayDateISO());
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const m = getClientTodayDateISO().slice(0, 7);
    if (m < APP_START_MONTH) return APP_START_MONTH;
    if (m > MAX_ALLOWED_MONTH) return MAX_ALLOWED_MONTH;
    return m;
  });
  const [toastMessage, setToastMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [isFormOpen, setIsFormOpen] = useState<boolean>(true);
  const [isInputFocused, setIsInputFocused] = useState<boolean>(false);

  const formRef = useRef<HTMLDivElement>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const isMounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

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

  // Toast notification helper (auto-dismisses after 3 seconds)
  const showToast = useCallback((text: string, isError = false) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMessage({ text, isError });
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  const scrollToForm = useCallback(() => {
    setIsFormOpen(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const input = formRef.current?.querySelector('input');
      input?.focus();
    }, 60);
  }, []);

  // Fetch expenses from Supabase cloud
  const loadCloudExpenses = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      const local = loadStoredExpenses();
      setExpenses(local);
      setIsLoadingExpenses(false);
      return;
    }

    try {
      const { data, error } = await fetchCloudExpenses();

      if (error) {
        showToast(`Cloud fetch: ${error.message}`, true);
        const local = loadStoredExpenses();
        if (local && local.length > 0) {
          setExpenses(local);
        }
      } else if (data && data.length > 0) {
        setExpenses(data);
        saveStoredExpenses(data);
      } else {
        // Cloud table is empty: seed or migrate local data seamlessly
        const localData = loadStoredExpenses();
        if (localData && localData.length > 0) {
          setIsSyncing(true);
          const { data: migrated, error: migError } = await bulkInsertExpensesInCloud(localData);
          if (!migError && migrated && migrated.length > 0) {
            setExpenses(migrated);
            saveStoredExpenses(migrated);
            showToast(`Synchronized ${migrated.length} transactions with Supabase!`);
          }
          setIsSyncing(false);
        }
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to connect to Supabase database.', true);
      const local = loadStoredExpenses();
      if (local && local.length > 0) {
        setExpenses(local);
      }
    } finally {
      setIsLoadingExpenses(false);
    }
  }, [showToast]);

  // Initial load + Real-time Postgres changes subscription across phone and laptop
  useEffect(() => {
    let active = true;

    async function initCloud() {
      if (active) {
        await loadCloudExpenses();
      }
    }

    initCloud();

    // Subscribe to Postgres changes on public.expenses for real-time sync across devices
    const channel = supabase
      .channel('public:expenses:realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'expenses' },
        () => {
          loadCloudExpenses();
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [loadCloudExpenses]);

  // Midnight automatic date rollover without manual page refresh
  useEffect(() => {
    let timerId: NodeJS.Timeout;
    const scheduleMidnight = () => {
      const ms = getMillisecondsUntilMidnight();
      timerId = setTimeout(() => {
        const nextDay = getClientTodayDateISO();
        setTodayDate(nextDay);
        scheduleMidnight();
      }, ms);
    };

    scheduleMidnight();
    return () => clearTimeout(timerId);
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

  // Add new expense to Supabase Cloud
  const handleAddExpense = async (newExpData: Omit<Expense, 'id' | 'createdAt'>) => {
    // Strictly block pre-November 1, 2026
    if (newExpData.date < APP_START_DATE) {
      showToast('Effective November 1, 2026 — Expense logging starts from Nov 1, 2026 onward.', true);
      return;
    }

    // Strictly block January 2027 onwards
    if (isJanuary2027Onwards(newExpData.date)) {
      showToast('January 2027 onwards is strictly locked (Read-Only). No logging permitted.', true);
      return;
    }

    // Guard against future dates
    if (isFutureDate(newExpData.date, todayDate)) {
      showToast('Rejected: Cannot log expenses for future dates.', true);
      return;
    }

    const newExpense: Expense = {
      ...newExpData,
      id: generateUUID(),
      createdAt: Date.now(),
    };

    // Optimistic UI update
    const previous = [...expenses];
    const nextList = [newExpense, ...expenses];
    setExpenses(nextList);
    saveStoredExpenses(nextList);

    const expMonth = getMonthKey(newExpense.date);
    if (expMonth !== selectedMonth) {
      setSelectedMonth(expMonth);
    }

    setIsSyncing(true);
    const { data: saved, error } = await createExpenseInCloud(newExpense);
    setIsSyncing(false);

    if (error) {
      setExpenses(previous);
      saveStoredExpenses(previous);
      showToast(`Cloud Sync Error: ${error.message}`, true);
    } else if (saved) {
      const confirmed = nextList.map((e) => (e.id === newExpense.id ? saved : e));
      setExpenses(confirmed);
      saveStoredExpenses(confirmed);
      showToast(`Expense logged (${formatCurrency(newExpense.amount)})`);
    }
  };

  // Update existing expense in Supabase Cloud
  const handleUpdateExpense = async (updated: Expense) => {
    if (updated.date < APP_START_DATE) {
      showToast('Effective November 1, 2026 — Expense logging starts from Nov 1, 2026 onward.', true);
      return;
    }

    if (isJanuary2027Onwards(updated.date)) {
      showToast('January 2027 onwards is strictly locked (Read-Only). Editing disabled.', true);
      return;
    }

    if (isFutureDate(updated.date, todayDate)) {
      showToast('Rejected: Cannot move expenses to future dates.', true);
      return;
    }

    const perm = checkExpensePermission(updated, 'edit');
    if (!perm.allowed) {
      showToast(perm.reason || 'Unauthorized to update this expense.', true);
      return;
    }

    // Optimistic UI update
    const previous = [...expenses];
    const nextList = expenses.map((e) => (e.id === updated.id ? updated : e));
    setExpenses(nextList);
    saveStoredExpenses(nextList);

    setIsSyncing(true);
    const { error } = await updateExpenseInCloud(updated);
    setIsSyncing(false);

    if (error) {
      setExpenses(previous);
      saveStoredExpenses(previous);
      showToast(`Update Failed: ${error.message}`, true);
    } else {
      showToast(`Changes saved for "${updated.description}"`);
    }
  };

  // Delete expense from Supabase Cloud
  const handleDeleteExpense = async (id: string) => {
    const target = expenses.find((e) => e.id === id);
    if (!target) return;

    if (isJanuary2027Onwards(target.date)) {
      showToast('January 2027 onwards is strictly locked (Read-Only). Deletion disabled.', true);
      return;
    }

    const perm = checkExpensePermission(target, 'delete');
    if (!perm.allowed) {
      showToast(perm.reason || 'Unauthorized to delete this expense.', true);
      return;
    }

    // Optimistic UI update
    const previous = [...expenses];
    const nextList = expenses.filter((e) => e.id !== id);
    setExpenses(nextList);
    saveStoredExpenses(nextList);

    setIsSyncing(true);
    const { error } = await deleteExpenseFromCloud(id);
    setIsSyncing(false);

    if (error) {
      setExpenses(previous);
      saveStoredExpenses(previous);
      showToast(`Delete Failed: ${error.message}`, true);
    } else {
      showToast(`Deleted "${target.description}"`);
    }
  };

  // Import expenses (CSV or JSON) to Supabase Cloud
  const handleImportExpenses = async (imported: Expense[], mode: 'merge' | 'replace') => {
    setIsSyncing(true);
    setIsLoadingExpenses(true);

    try {
      if (mode === 'replace') {
        await clearAllExpensesInCloud();
      }

      const prepared = imported.map((item) => ({
        ...item,
        id: item.id && item.id.length === 36 ? item.id : generateUUID(),
      }));

      const { data: inserted, error } = await bulkInsertExpensesInCloud(prepared);
      if (error) {
        showToast(`Import Error: ${error.message}`, true);
      } else {
        const { data: freshList } = await fetchCloudExpenses();
        if (freshList) {
          setExpenses(freshList);
          if (freshList.length > 0) {
            const latest = [...freshList].sort((a, b) => b.date.localeCompare(a.date))[0];
            setSelectedMonth(latest.date.slice(0, 7));
          }
        }
        showToast(`Successfully imported ${inserted?.length || prepared.length} expenses to cloud!`);
      }
    } finally {
      setIsSyncing(false);
      setIsLoadingExpenses(false);
    }
  };

  // Reset to initial mock data (November 2026 Google Sheet) in Supabase Cloud
  const handleResetToDemo = async () => {
    setIsSyncing(true);
    setIsLoadingExpenses(true);
    try {
      await clearAllExpensesInCloud();
      const { data, error } = await bulkInsertExpensesInCloud(INITIAL_MOCK_DATA);
      if (error) {
        showToast(`Reset failed: ${error.message}`, true);
      } else {
        setExpenses(data || INITIAL_MOCK_DATA);
        setSelectedMonth('2026-11');
        showToast('Restored official Google Sheet ledger to cloud!');
      }
    } finally {
      setIsSyncing(false);
      setIsLoadingExpenses(false);
    }
  };

  // Clear all data from Supabase Cloud
  const handleClearAll = async () => {
    setIsSyncing(true);
    try {
      const { error } = await clearAllExpensesInCloud();
      if (error) {
        showToast(`Clear failed: ${error.message}`, true);
      } else {
        setExpenses([]);
        showToast('All cloud expense records wiped.');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  // Calculate unique months available (Strictly starts Nov 1, 2026, strictly capped at Dec 2026)
  const availableMonths = useMemo(() => {
    const monthSet = new Set<string>([APP_START_MONTH, MAX_ALLOWED_MONTH]);
    for (const exp of expenses) {
      if (exp.date >= APP_START_DATE && !isJanuary2027Onwards(exp.date)) {
        monthSet.add(exp.date.slice(0, 7));
      }
    }
    return Array.from(monthSet)
      .filter((m) => m >= APP_START_MONTH && m <= MAX_ALLOWED_MONTH)
      .sort()
      .reverse();
  }, [expenses]);

  // Aggregate summary for selected month
  const monthSummary = useMemo(() => {
    return calculateMonthSummary(expenses, selectedMonth, todayDate);
  }, [expenses, selectedMonth, todayDate]);

  // Prevent SSR flash / hydration discrepancy
  if (!isMounted) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center space-y-3">
        <div className="flex items-center gap-2.5 text-zinc-400 font-mono text-xs">
          <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
          <span>CONNECTING TO SUPABASE CLOUD...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-20 sm:pb-12">
      {/* Transient Toast Notification Banner */}
      {toastMessage && (
        <div
          role="status"
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2.5 rounded-lg border text-xs shadow-2xl backdrop-blur-md animate-in slide-in-from-top-2 duration-200 ${
            toastMessage.isError
              ? 'bg-rose-950/90 border-rose-700/80 text-rose-200'
              : 'bg-zinc-900/90 border-zinc-700/80 text-zinc-100'
          }`}
        >
          {toastMessage.isError ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="font-medium">{toastMessage.text}</span>
        </div>
      )}

      {/* Top Navigation Bar with Live Real-Time Clock & Supabase Cloud Status */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          {/* Logo & Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-700/80 flex items-center justify-center text-zinc-100 font-bold shadow-inner">
              <WalletCards className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-sm tracking-tight text-white">
                  TRACKER
                </span>
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  PHP
                </span>
                {isSyncing && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-zinc-500 font-mono">
                    <RefreshCw className="w-2.5 h-2.5 animate-spin text-emerald-400" />
                    <span className="hidden sm:inline">Syncing</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Center: Live Real-Time Date, Day & Clock (Desktop / Tablet) */}
          <div className="hidden md:flex items-center gap-3">
            <LiveClockBadge />
            <div className="hidden xl:flex items-center gap-3 text-xs text-zinc-400 font-mono">
              <span className="text-zinc-800">|</span>
              <div>
                Today:{' '}
                <span className="text-zinc-200 font-medium">
                  {formatCurrency(monthSummary.todayTotal)}
                </span>
              </div>
              <span className="text-zinc-700">·</span>
              <div>
                Month:{' '}
                <span className="text-zinc-200 font-medium">
                  {formatCurrency(monthSummary.total)}
                </span>
              </div>
            </div>
          </div>

          {/* Cloud Sync Status Indicator */}
          <div className="flex items-center gap-2.5 shrink-0">
            <AuthBar />
          </div>
        </div>

        {/* Mobile Live Clock Sub-strip (visible below md breakpoint) */}
        <div className="md:hidden border-t border-zinc-800/60 bg-zinc-950/70 px-4 py-1.5 flex items-center justify-center">
          <LiveClockBadge />
        </div>
      </header>

      {/* Main Content Area: Renders Dashboard Directly Without Any Gate */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Loading Indicator */}
        {isLoadingExpenses ? (
          <div className="rounded-xl bg-zinc-900/40 border border-zinc-800/60 p-6 flex items-center justify-center gap-2 text-xs font-mono text-zinc-400">
            <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
            <span>Fetching your cloud transactions from Supabase...</span>
          </div>
        ) : (
          <>
            {/* Real-time Dashboard KPI Cards */}
            <DashboardMetrics
              summary={monthSummary}
              selectedMonth={selectedMonth}
              onSelectMonth={setSelectedMonth}
              availableMonths={availableMonths}
              todayDate={todayDate}
            />

            {/* 2-Column Responsive Layout: Left Stream & Right Sidebar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Main Stream (Col 8 on Desktop) */}
              <div className="lg:col-span-8 space-y-6">
                {/* Frictionless Quick-Add Bar with Strict Field Validation */}
                <div ref={formRef}>
                  <ExpenseForm
                    onAddExpense={handleAddExpense}
                    onInstantToast={(msg) => showToast(msg)}
                    currentDateISO={todayDate}
                    selectedMonth={selectedMonth}
                    isOpen={isFormOpen}
                    onToggleOpen={() => setIsFormOpen((p) => !p)}
                  />
                </div>

                {/* Itemized Ledger with Inline Edit, Date Grouping & Date Locks */}
                <ExpenseList
                  expenses={expenses}
                  onUpdateExpense={handleUpdateExpense}
                  onDeleteExpense={handleDeleteExpense}
                  selectedMonth={selectedMonth}
                  onToast={(msg) => showToast(msg)}
                  currentDateISO={todayDate}
                />
              </div>

              {/* Sidebar (Col 4 on Desktop) */}
              <div className="lg:col-span-4 space-y-6">
                {/* Category Breakdown & Progress Bars */}
                <CategoryBreakdown
                  categories={monthSummary.categoryBreakdown}
                  totalMonthlySpent={monthSummary.total}
                />

                {/* Data Management: Export CSV/JSON, Import, Reset */}
                <DataExportImport
                  expenses={expenses}
                  onImportExpenses={handleImportExpenses}
                  onResetToDemo={handleResetToDemo}
                  onClearAll={handleClearAll}
                  onToast={(msg) => showToast(msg)}
                />

                {/* Micro Quick Reference / Tips */}
                <div className="rounded-xl bg-zinc-900/40 border border-zinc-800/60 p-4 space-y-2 text-xs text-zinc-400">
                  <div className="flex items-center gap-1.5 text-zinc-300 font-medium">
                    <Command className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Real-time Cloud Sync &amp; Rules</span>
                  </div>
                  <ul className="space-y-1 text-[11px] text-zinc-500 list-disc list-inside">
                    <li>Connected to Supabase PostgreSQL table <span className="font-mono text-zinc-400">public.expenses</span>.</li>
                    <li>Changes automatically sync across your phone and laptop in real-time.</li>
                    <li>Press <span className="font-mono text-zinc-400">N</span> or <span className="font-mono text-zinc-400">/</span> anywhere to focus the expense logger.</li>
                    <li>Future dates locked (`max={todayDate}`) with automatic midnight rollover.</li>
                    <li>January 2027 onwards is strictly read-only and locked.</li>
                  </ul>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Mobile Sticky Quick Action Bar - Only displayed when form is collapsed & user is scrolling list */}
      {!isFormOpen && !isInputFocused && (
        <div className="sm:hidden fixed bottom-3 left-4 right-4 z-40 flex items-center justify-between p-2 rounded-xl bg-zinc-900/90 border border-zinc-800 backdrop-blur-lg shadow-2xl animate-in slide-in-from-bottom-2 duration-200">
          <div className="flex flex-col pl-2">
            <span className="text-[10px] text-zinc-500 uppercase font-mono">Today&apos;s Spend</span>
            <span className="text-xs font-mono font-bold text-zinc-200 tabular-nums">
              {formatCurrency(monthSummary.todayTotal)}
            </span>
          </div>

          <button
            onClick={scrollToForm}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs shadow-md active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 text-zinc-950 stroke-[3]" />
            <span>Quick Log</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
          <div className="flex items-center gap-2 text-zinc-500 font-mono text-xs">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span>INITIALIZING TRACKER...</span>
          </div>
        </div>
      }
    >
      <ExpenseTrackerApp />
    </Suspense>
  );
}
