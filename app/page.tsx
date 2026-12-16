'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense, useCallback } from 'react';
import { Expense } from '@/lib/types';
import {
  INITIAL_MOCK_DATA,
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
import {
  loadCachedExpenses,
  saveCachedExpenses,
  loadSyncQueue,
  enqueueCreate,
  enqueueUpdate,
  enqueueDelete,
  hasPendingCreate,
  removeQueuedMutation,
  incrementMutationRetry,
  clearSyncQueue,
  applyQueueToExpenses,
  isNetworkError,
} from '@/lib/offlineSync';
import { generateUUID } from '@/lib/types';
import DashboardMetrics from '@/components/DashboardMetrics';
import ExpenseForm from '@/components/ExpenseForm';
import ExpenseList from '@/components/ExpenseList';
import CategoryBreakdown from '@/components/CategoryBreakdown';
import DataExportImport from '@/components/DataExportImport';
import AuthBar from '@/components/AuthBar';
import LiveClockBadge from '@/components/LiveClockBadge';
import MoodSwitcher from '@/components/MoodSwitcher';
import {
  WalletCards,
  Plus,
  Command,
  CheckCircle2,
  AlertCircle,
  CloudOff,
  Loader2,
} from 'lucide-react';

type ToastVariant = 'success' | 'warning' | 'error';

function ExpenseTrackerApp() {
  // Hydrate immediately from offline-first localStorage cache if available
  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const cached = loadCachedExpenses();
    return cached ?? [];
  });
  const [isLoadingExpenses, setIsLoadingExpenses] = useState<boolean>(() => {
    const cached = loadCachedExpenses();
    return cached === null;
  });
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [pendingCount, setPendingCount] = useState<number>(() => loadSyncQueue().length);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [todayDate, setTodayDate] = useState<string>(() => getClientTodayDateISO());
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const m = getClientTodayDateISO().slice(0, 7);
    if (m < APP_START_MONTH) return APP_START_MONTH;
    if (m > MAX_ALLOWED_MONTH) return MAX_ALLOWED_MONTH;
    return m;
  });
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    variant: ToastVariant;
  } | null>(null);
  const [isFormOpen, setIsFormOpen] = useState<boolean>(true);
  const [isInputFocused, setIsInputFocused] = useState<boolean>(false);

  const formRef = useRef<HTMLDivElement>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isSyncingRef = useRef<boolean>(false);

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
  const showToast = useCallback((text: string, variant: ToastVariant = 'success') => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMessage({ text, variant });
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  const scrollToForm = useCallback(() => {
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

  // Fetch expenses from Supabase cloud in the background, preserving cached & queued state on network failure
  const loadCloudExpenses = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      const cached = loadCachedExpenses() ?? INITIAL_MOCK_DATA;
      setExpenses(cached);
      saveCachedExpenses(cached);
      setIsLoadingExpenses(false);
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      const cached = loadCachedExpenses();
      if (cached) {
        setExpenses(cached);
      } else {
        setExpenses(INITIAL_MOCK_DATA);
        saveCachedExpenses(INITIAL_MOCK_DATA);
      }
      setIsLoadingExpenses(false);
      return;
    }

    try {
      const { data, error } = await fetchCloudExpenses();

      if (error) {
        if (isNetworkError(error)) {
          setIsOnline(false);
          // Keep displaying cached expenses without clearing the screen
          const cached = loadCachedExpenses();
          if (cached) {
            setExpenses(cached);
          } else {
            setExpenses(INITIAL_MOCK_DATA);
            saveCachedExpenses(INITIAL_MOCK_DATA);
          }
        } else {
          showToast(`Cloud fetch: ${error.message}`, 'error');
        }
      } else if (data) {
        setIsOnline(true);
        const currentQueue = loadSyncQueue();
        if (data.length > 0 || currentQueue.length > 0) {
          const merged = applyQueueToExpenses(data, currentQueue);
          setExpenses(merged);
          saveCachedExpenses(merged);
          setPendingCount(currentQueue.length);
        } else {
          // Cloud table is empty and no pending mutations: seed or migrate local cache seamlessly
          const cached = loadCachedExpenses();
          const seedData = cached && cached.length > 0 ? cached : INITIAL_MOCK_DATA;
          if (seedData.length > 0) {
            setIsSyncing(true);
            const { data: migrated, error: migError } = await bulkInsertExpensesInCloud(seedData);
            if (!migError && migrated && migrated.length > 0) {
              setExpenses(migrated);
              saveCachedExpenses(migrated);
              showToast(`Synchronized ${migrated.length} transactions with Supabase!`, 'success');
            } else {
              setExpenses(seedData);
              saveCachedExpenses(seedData);
            }
            setIsSyncing(false);
          }
        }
      }
    } catch (err: unknown) {
      if (isNetworkError(err)) {
        setIsOnline(false);
        const cached = loadCachedExpenses();
        if (cached) {
          setExpenses(cached);
        }
      } else {
        showToast(
          err instanceof Error ? err.message : 'Failed to connect to Supabase database.',
          'error'
        );
      }
    } finally {
      setIsLoadingExpenses(false);
    }
  }, [showToast]);

  // Flush queued offline mutations sequentially in FIFO order with concurrency lock
  const flushSyncQueue = useCallback(
    async (manual = false) => {
      if (isSyncingRef.current) return;
      if (!isSupabaseConfigured()) return;

      const currentlyOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
      if (!currentlyOnline) {
        setIsOnline(false);
        if (manual) {
          showToast('Still offline — will auto-sync when online', 'warning');
        }
        return;
      }

      const initialQueue = loadSyncQueue();
      if (initialQueue.length === 0) {
        setPendingCount(0);
        if (manual) {
          setIsSyncing(true);
          await loadCloudExpenses();
          setIsSyncing(false);
        }
        return;
      }

      isSyncingRef.current = true;
      setIsSyncing(true);
      let syncedCount = 0;

      try {
        while (true) {
          const queue = loadSyncQueue();
          if (queue.length === 0) break;

          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            setIsOnline(false);
            break;
          }

          const item = queue[0];

          if (item.type === 'CREATE' && item.payload) {
            const { data: saved, error } = await createExpenseInCloud(item.payload);
            if (error) {
              if (isNetworkError(error)) {
                incrementMutationRetry(item.queueId);
                setIsOnline(false);
                break;
              }
              // Non-network DB constraint violation: drop invalid mutation & roll back temp item
              removeQueuedMutation(item.queueId);
              setExpenses((prev) => {
                const next = prev.filter((e) => e.id !== item.targetId);
                saveCachedExpenses(next);
                return next;
              });
              showToast(`Database rejected "${item.payload.description}": ${error.message}`, 'error');
              continue;
            }

            const serverExpense = saved || item.payload;
            removeQueuedMutation(
              item.queueId,
              serverExpense.id !== item.targetId
                ? { tempId: item.targetId, serverId: serverExpense.id }
                : undefined
            );

            // Replace tempId with returned Postgres id in React state & localStorage cache
            setExpenses((prev) => {
              const exists = prev.some((e) => e.id === item.targetId);
              const next = exists
                ? prev.map((e) => (e.id === item.targetId ? serverExpense : e))
                : [serverExpense, ...prev];
              saveCachedExpenses(next);
              return next;
            });
            syncedCount++;
          } else if (item.type === 'UPDATE' && item.payload) {
            const { data: saved, error } = await updateExpenseInCloud(item.payload);
            if (error) {
              if (isNetworkError(error)) {
                incrementMutationRetry(item.queueId);
                setIsOnline(false);
                break;
              }
              removeQueuedMutation(item.queueId);
              showToast(`Update rejected by database: ${error.message}`, 'error');
              continue;
            }

            removeQueuedMutation(item.queueId);
            if (saved) {
              setExpenses((prev) => {
                const next = prev.map((e) => (e.id === item.targetId ? saved : e));
                saveCachedExpenses(next);
                return next;
              });
            }
            syncedCount++;
          } else if (item.type === 'DELETE') {
            const { error } = await deleteExpenseFromCloud(item.targetId);
            if (error) {
              if (isNetworkError(error)) {
                incrementMutationRetry(item.queueId);
                setIsOnline(false);
                break;
              }
              removeQueuedMutation(item.queueId);
              showToast(`Delete rejected by database: ${error.message}`, 'error');
              continue;
            }

            removeQueuedMutation(item.queueId);
            syncedCount++;
          } else {
            removeQueuedMutation(item.queueId);
          }

          setPendingCount(loadSyncQueue().length);
        }

        const remaining = loadSyncQueue();
        setPendingCount(remaining.length);

        if (remaining.length === 0 && syncedCount > 0) {
          setIsOnline(true);
          // Fetch latest sorted rows from public.expenses to confirm full consistency
          const { data: freshRows, error: fetchErr } = await fetchCloudExpenses();
          if (!fetchErr && freshRows) {
            const finalQueue = loadSyncQueue();
            const merged = applyQueueToExpenses(freshRows, finalQueue);
            setExpenses(merged);
            saveCachedExpenses(merged);
            setPendingCount(finalQueue.length);
          }
          showToast('All offline entries synced', 'success');
        } else if (manual && remaining.length > 0) {
          showToast(
            `Still unable to reach cloud (${remaining.length} pending)`,
            'warning'
          );
        }
      } finally {
        isSyncingRef.current = false;
        setIsSyncing(false);
        setPendingCount(loadSyncQueue().length);
      }
    },
    [showToast, loadCloudExpenses]
  );

  // Initial load, mount flush, real-time Postgres subscription, and reconnection listeners
  useEffect(() => {
    let active = true;

    async function initCloud() {
      if (!active) return;
      const queued = loadSyncQueue();
      if (queued.length > 0 && typeof navigator !== 'undefined' && navigator.onLine) {
        await flushSyncQueue(false);
      }
      if (active) {
        await loadCloudExpenses();
      }
    }

    initCloud();

    const handleOnline = () => {
      setIsOnline(true);
      const q = loadSyncQueue();
      if (q.length > 0) {
        flushSyncQueue(false);
      } else {
        loadCloudExpenses();
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        typeof navigator !== 'undefined' &&
        navigator.onLine
      ) {
        setIsOnline(true);
        if (loadSyncQueue().length > 0) {
          flushSyncQueue(false);
        } else {
          loadCloudExpenses();
        }
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Subscribe to Postgres changes on public.expenses for real-time sync across devices
    const channel = supabase
      .channel('public:expenses:realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'expenses' },
        () => {
          if (!isSyncingRef.current) {
            loadCloudExpenses();
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      supabase.removeChannel(channel);
    };
  }, [loadCloudExpenses, flushSyncQueue]);

  // Lightweight background retry interval (every 15 seconds while queue has items and browser is online)
  useEffect(() => {
    if (pendingCount === 0) return;

    const intervalId = setInterval(() => {
      if (
        typeof navigator !== 'undefined' &&
        navigator.onLine &&
        loadSyncQueue().length > 0
      ) {
        flushSyncQueue(false);
      }
    }, 15000);

    return () => clearInterval(intervalId);
  }, [pendingCount, flushSyncQueue]);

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

  // Add new expense (Optimistic UI + Offline Queue Fallback)
  const handleAddExpense = async (newExpData: Omit<Expense, 'id' | 'createdAt'>) => {
    // Strictly block pre-November 1, 2026
    if (newExpData.date < APP_START_DATE) {
      showToast(
        'Effective November 1, 2026 — Expense logging starts from Nov 1, 2026 onward.',
        'error'
      );
      return;
    }

    // Strictly block January 2027 onwards
    if (isJanuary2027Onwards(newExpData.date)) {
      showToast(
        'January 2027 onwards is strictly locked (Read-Only). No logging permitted.',
        'error'
      );
      return;
    }

    // Guard against future dates
    if (isFutureDate(newExpData.date, todayDate)) {
      showToast('Rejected: Cannot log expenses for future dates.', 'error');
      return;
    }

    const tempId = generateUUID();
    const newExpense: Expense = {
      ...newExpData,
      id: tempId,
      createdAt: Date.now(),
    };

    // Optimistic UI update + local cache write
    const previous = [...expenses];
    const nextList = [newExpense, ...expenses];
    setExpenses(nextList);
    saveCachedExpenses(nextList);

    const expMonth = getMonthKey(newExpense.date);
    if (expMonth !== selectedMonth) {
      setSelectedMonth(expMonth);
    }

    // Offline immediate fallback
    if (!isSupabaseConfigured() || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setIsOnline(false);
      const updatedQueue = enqueueCreate(newExpense);
      setPendingCount(updatedQueue.length);
      showToast('Saved offline — will auto-sync when online', 'warning');
      return;
    }

    setIsSyncing(true);
    const { data: saved, error } = await createExpenseInCloud(newExpense);
    setIsSyncing(false);

    if (error) {
      if (isNetworkError(error)) {
        // Keep optimistic state & cache; push to persistent offline queue
        setIsOnline(false);
        const updatedQueue = enqueueCreate(newExpense);
        setPendingCount(updatedQueue.length);
        showToast('Saved offline — will auto-sync when online', 'warning');
      } else {
        // Database constraint error: roll back optimistic state
        setExpenses(previous);
        saveCachedExpenses(previous);
        showToast(`Database Error: ${error.message}`, 'error');
      }
    } else if (saved) {
      setIsOnline(true);
      setExpenses((prev) => {
        const confirmed = prev.map((e) => (e.id === tempId ? saved : e));
        saveCachedExpenses(confirmed);
        return confirmed;
      });
      showToast(`Expense logged (${formatCurrency(newExpense.amount)})`, 'success');
    }
  };

  // Update existing expense (Optimistic UI + Offline Queue & tempId Coalescing)
  const handleUpdateExpense = async (updated: Expense) => {
    if (updated.date < APP_START_DATE) {
      showToast(
        'Effective November 1, 2026 — Expense logging starts from Nov 1, 2026 onward.',
        'error'
      );
      return;
    }

    if (isJanuary2027Onwards(updated.date)) {
      showToast(
        'January 2027 onwards is strictly locked (Read-Only). Editing disabled.',
        'error'
      );
      return;
    }

    if (isFutureDate(updated.date, todayDate)) {
      showToast('Rejected: Cannot move expenses to future dates.', 'error');
      return;
    }

    const perm = checkExpensePermission(updated, 'edit');
    if (!perm.allowed) {
      showToast(perm.reason || 'Unauthorized to update this expense.', 'error');
      return;
    }

    // Optimistic UI update + local cache write
    const previous = [...expenses];
    const nextList = expenses.map((e) => (e.id === updated.id ? updated : e));
    setExpenses(nextList);
    saveCachedExpenses(nextList);

    // If editing a tempId item still pending in the offline CREATE queue, update it directly in-place
    if (hasPendingCreate(updated.id)) {
      const updatedQueue = enqueueUpdate(updated);
      setPendingCount(updatedQueue.length);
      showToast('Saved offline — will auto-sync when online', 'warning');
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        flushSyncQueue(false);
      }
      return;
    }

    // Offline immediate fallback
    if (!isSupabaseConfigured() || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setIsOnline(false);
      const updatedQueue = enqueueUpdate(updated);
      setPendingCount(updatedQueue.length);
      showToast('Saved offline — will auto-sync when online', 'warning');
      return;
    }

    setIsSyncing(true);
    const { data: saved, error } = await updateExpenseInCloud(updated);
    setIsSyncing(false);

    if (error) {
      if (isNetworkError(error)) {
        setIsOnline(false);
        const updatedQueue = enqueueUpdate(updated);
        setPendingCount(updatedQueue.length);
        showToast('Saved offline — will auto-sync when online', 'warning');
      } else {
        // Database constraint error: roll back optimistic state
        setExpenses(previous);
        saveCachedExpenses(previous);
        showToast(`Update Failed: ${error.message}`, 'error');
      }
    } else {
      setIsOnline(true);
      if (saved) {
        setExpenses((prev) => {
          const confirmed = prev.map((e) => (e.id === updated.id ? saved : e));
          saveCachedExpenses(confirmed);
          return confirmed;
        });
      }
      showToast(`Changes saved for "${updated.description}"`, 'success');
    }
  };

  // Delete expense (Optimistic UI + Offline Queue & tempId Cancellation)
  const handleDeleteExpense = async (id: string) => {
    const target = expenses.find((e) => e.id === id);
    if (!target) return;

    if (isJanuary2027Onwards(target.date)) {
      showToast(
        'January 2027 onwards is strictly locked (Read-Only). Deletion disabled.',
        'error'
      );
      return;
    }

    const perm = checkExpensePermission(target, 'delete');
    if (!perm.allowed) {
      showToast(perm.reason || 'Unauthorized to delete this expense.', 'error');
      return;
    }

    // Optimistic UI update + local cache write
    const previous = [...expenses];
    const nextList = expenses.filter((e) => e.id !== id);
    setExpenses(nextList);
    saveCachedExpenses(nextList);

    // If deleting a tempId item still pending in the offline CREATE queue, cancel it locally without touching Supabase
    if (hasPendingCreate(id)) {
      const { queue: updatedQueue } = enqueueDelete(id);
      setPendingCount(updatedQueue.length);
      showToast(`Removed pending offline entry "${target.description}"`, 'success');
      return;
    }

    // Offline immediate fallback
    if (!isSupabaseConfigured() || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setIsOnline(false);
      const { queue: updatedQueue } = enqueueDelete(id);
      setPendingCount(updatedQueue.length);
      showToast('Saved offline — will auto-sync when online', 'warning');
      return;
    }

    setIsSyncing(true);
    const { error } = await deleteExpenseFromCloud(id);
    setIsSyncing(false);

    if (error) {
      if (isNetworkError(error)) {
        setIsOnline(false);
        const { queue: updatedQueue } = enqueueDelete(id);
        setPendingCount(updatedQueue.length);
        showToast('Saved offline — will auto-sync when online', 'warning');
      } else {
        // Database constraint error: roll back optimistic state
        setExpenses(previous);
        saveCachedExpenses(previous);
        showToast(`Delete Failed: ${error.message}`, 'error');
      }
    } else {
      setIsOnline(true);
      showToast(`Deleted "${target.description}"`, 'success');
    }
  };

  // Import expenses (CSV or JSON) to Supabase Cloud
  const handleImportExpenses = async (imported: Expense[], mode: 'merge' | 'replace') => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showToast('Cannot bulk import while offline. Reconnect and try again.', 'warning');
      return;
    }

    setIsSyncing(true);
    setIsLoadingExpenses(true);

    try {
      if (mode === 'replace') {
        await clearAllExpensesInCloud();
        clearSyncQueue();
        setPendingCount(0);
      }

      const prepared = imported.map((item) => ({
        ...item,
        id: item.id && item.id.length === 36 ? item.id : generateUUID(),
      }));

      const { data: inserted, error } = await bulkInsertExpensesInCloud(prepared);
      if (error) {
        showToast(`Import Error: ${error.message}`, 'error');
      } else {
        const { data: freshList } = await fetchCloudExpenses();
        if (freshList) {
          const merged = applyQueueToExpenses(freshList, loadSyncQueue());
          setExpenses(merged);
          saveCachedExpenses(merged);
          if (merged.length > 0) {
            const latest = [...merged].sort((a, b) => b.date.localeCompare(a.date))[0];
            setSelectedMonth(latest.date.slice(0, 7));
          }
        }
        showToast(
          `Successfully imported ${inserted?.length || prepared.length} expenses to cloud!`,
          'success'
        );
      }
    } finally {
      setIsSyncing(false);
      setIsLoadingExpenses(false);
    }
  };

  // Reset to initial mock data (November 2026 Google Sheet) in Supabase Cloud
  const handleResetToDemo = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showToast('Cannot reset cloud ledger while offline.', 'warning');
      return;
    }

    setIsSyncing(true);
    setIsLoadingExpenses(true);
    try {
      await clearAllExpensesInCloud();
      clearSyncQueue();
      setPendingCount(0);
      const { data, error } = await bulkInsertExpensesInCloud(INITIAL_MOCK_DATA);
      if (error) {
        showToast(`Reset failed: ${error.message}`, 'error');
      } else {
        const finalData = data || INITIAL_MOCK_DATA;
        setExpenses(finalData);
        saveCachedExpenses(finalData);
        setSelectedMonth('2026-11');
        showToast('Restored official Google Sheet ledger to cloud!', 'success');
      }
    } finally {
      setIsSyncing(false);
      setIsLoadingExpenses(false);
    }
  };

  // Clear all data from Supabase Cloud
  const handleClearAll = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showToast('Cannot wipe cloud database while offline.', 'warning');
      return;
    }

    setIsSyncing(true);
    try {
      const { error } = await clearAllExpensesInCloud();
      if (error) {
        showToast(`Clear failed: ${error.message}`, 'error');
      } else {
        clearSyncQueue();
        setPendingCount(0);
        setExpenses([]);
        saveCachedExpenses([]);
        showToast('All cloud expense records wiped.', 'success');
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
    <div className="relative min-h-screen bg-transparent isolate overflow-x-hidden text-zinc-100 pb-20 sm:pb-12">
      {/* Luminous Ambient Aurora Mesh Glow (z-0 above #09090b body, behind z-10 content) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="absolute -top-36 -left-24 w-[680px] h-[560px] rounded-full blur-3xl transition-all duration-700"
          style={{
            background: 'radial-gradient(circle, var(--aurora-1) 0%, transparent 68%)',
          }}
        />
        <div
          className="absolute -top-28 -right-24 w-[640px] h-[540px] rounded-full blur-3xl transition-all duration-700"
          style={{
            background: 'radial-gradient(circle, var(--aurora-2) 0%, transparent 68%)',
          }}
        />
        <div
          className="absolute top-28 left-1/2 -translate-x-1/2 w-[720px] h-[360px] rounded-full blur-3xl transition-all duration-700"
          style={{
            background: 'radial-gradient(circle, var(--aurora-3) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* Foreground Content Layer (z-10 above ambient aurora glow) */}
      <div className="relative z-10">
      {/* Transient Toast Notification Banner */}
      {toastMessage && (
        <div
          role="status"
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2.5 rounded-lg border text-xs shadow-2xl backdrop-blur-md animate-fade-slide-in ${
            toastMessage.variant === 'error'
              ? 'bg-rose-950/90 border-rose-700/80 text-rose-200'
              : toastMessage.variant === 'warning'
              ? 'bg-amber-950/90 border-amber-700/80 text-amber-200'
              : 'bg-zinc-900/90 border-white/[0.12] text-zinc-100'
          }`}
        >
          {toastMessage.variant === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : toastMessage.variant === 'warning' ? (
            <CloudOff className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
          )}
          <span className="font-medium">{toastMessage.text}</span>
        </div>
      )}

      {/* Top Navigation Bar with Live Real-Time Clock, Mood Switcher & Cloud Sync Status */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-zinc-950/75 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-3">
          {/* Logo & Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="w-8 h-8 rounded-lg bg-zinc-900/90 border flex items-center justify-center font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              style={{
                borderColor: 'var(--accent-border)',
                color: 'var(--accent-primary)',
                boxShadow: '0 0 16px -4px var(--accent-glow)',
              }}
            >
              <WalletCards className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-sm tracking-tight text-white">
                  TRACKER
                </span>
                <span
                  className="text-[10px] font-mono uppercase px-1.5 py-0.2 rounded border"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-primary)',
                    borderColor: 'var(--accent-border)',
                  }}
                >
                  PHP
                </span>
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
                <span className="text-zinc-100 font-medium tabular-nums">
                  {formatCurrency(monthSummary.todayTotal)}
                </span>
              </div>
              <span className="text-zinc-700">·</span>
              <div>
                Month:{' '}
                <span className="text-zinc-100 font-medium tabular-nums">
                  {formatCurrency(monthSummary.total)}
                </span>
              </div>
            </div>
          </div>

          {/* Right: 3-Mood Accent Switcher & Cloud Sync Status Indicator */}
          <div className="flex items-center gap-2 shrink-0">
            <MoodSwitcher />
            <AuthBar
              isOnline={isOnline}
              isSyncing={isSyncing}
              pendingCount={pendingCount}
              onManualSync={() => flushSyncQueue(true)}
            />
          </div>
        </div>

        {/* Mobile Live Clock Sub-strip (visible below md breakpoint) */}
        <div className="md:hidden border-t border-white/[0.06] bg-zinc-950/60 px-4 py-1.5 flex items-center justify-center">
          <LiveClockBadge />
        </div>
      </header>

      {/* Main Content Area: Renders Dashboard Directly Without Any Gate */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Loading Indicator (only shown when no local cache is available yet) */}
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
              <div className="lg:col-span-8 space-y-7">
                {/* Primary Workspace: Log New Expense */}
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

                {/* Secondary Workspace: Transaction History */}
                <ExpenseList
                  expenses={expenses}
                  onUpdateExpense={handleUpdateExpense}
                  onDeleteExpense={handleDeleteExpense}
                  selectedMonth={selectedMonth}
                  onToast={(msg) => showToast(msg, 'error')}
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
                  onToast={(msg) => showToast(msg, 'success')}
                />

                {/* Micro Quick Reference / Tips */}
                <div className="glass-card rounded-xl p-4 space-y-2 text-xs text-zinc-400">
                  <div className="flex items-center gap-1.5 text-zinc-200 font-medium">
                    <Command className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                    <span>Offline-First Cloud Sync &amp; Rules</span>
                  </div>
                  <ul className="space-y-1 text-[11px] text-zinc-400/90 list-disc list-inside">
                    <li>Connected to Supabase PostgreSQL table <span className="font-mono text-zinc-300">public.expenses</span>.</li>
                    <li>Offline-first local cache auto-queues and syncs changes when back online.</li>
                    <li>Press <span className="font-mono text-zinc-300">N</span> or <span className="font-mono text-zinc-300">/</span> anywhere to focus the expense logger.</li>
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
        <div className="sm:hidden fixed bottom-3 left-4 right-4 z-40 flex items-center justify-between p-2 rounded-xl bg-zinc-900/90 border border-white/[0.10] backdrop-blur-xl shadow-2xl animate-fade-slide-in">
          <div className="flex flex-col pl-2">
            <span className="text-[10px] text-zinc-400 uppercase font-mono">Today&apos;s Spend</span>
            <span className="text-xs font-mono font-bold hero-gradient-text tabular-nums">
              {formatCurrency(monthSummary.todayTotal)}
            </span>
          </div>

          <button
            onClick={scrollToForm}
            className="cta-accent-btn flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-zinc-950 font-semibold text-xs active:scale-[0.98] transition-all duration-150 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-zinc-950 stroke-[3]" />
            <span>Quick Log</span>
          </button>
        </div>
      )}
      </div>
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
