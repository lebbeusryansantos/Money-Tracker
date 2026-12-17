'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from 'react';
import { Expense, MonthSummary } from '@/lib/types';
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

export type ToastVariant = 'success' | 'warning' | 'error';

interface ExpensesContextValue {
  expenses: Expense[];
  isLoadingExpenses: boolean;
  isSyncing: boolean;
  pendingCount: number;
  isOnline: boolean;
  todayDate: string;
  selectedMonth: string;
  setSelectedMonth: React.Dispatch<React.SetStateAction<string>>;
  availableMonths: string[];
  monthSummary: MonthSummary;
  toastMessage: { text: string; variant: ToastVariant } | null;
  showToast: (text: string, variant?: ToastVariant) => void;
  flushSyncQueue: (manual?: boolean) => Promise<void>;
  handleAddExpense: (newExpData: Omit<Expense, 'id' | 'createdAt'>) => Promise<void>;
  handleUpdateExpense: (updated: Expense) => Promise<void>;
  handleDeleteExpense: (id: string) => Promise<void>;
  handleImportExpenses: (imported: Expense[], mode: 'merge' | 'replace') => Promise<void>;
  handleResetToDemo: () => Promise<void>;
  handleClearAll: () => Promise<void>;
  isMounted: boolean;
}

const ExpensesContext = createContext<ExpensesContextValue | null>(null);

export function ExpensesProvider({ children }: { children: React.ReactNode }) {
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

  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isSyncingRef = useRef<boolean>(false);

  const isMounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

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

  // Lightweight background retry interval while queue has items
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

  // Add new expense (Optimistic UI + Offline Queue Fallback)
  const handleAddExpense = useCallback(
    async (newExpData: Omit<Expense, 'id' | 'createdAt'>) => {
      if (newExpData.date < APP_START_DATE) {
        showToast(
          'Effective November 1, 2026 — Expense logging starts from Nov 1, 2026 onward.',
          'error'
        );
        return;
      }

      if (isJanuary2027Onwards(newExpData.date)) {
        showToast(
          'January 2027 onwards is strictly locked (Read-Only). No logging permitted.',
          'error'
        );
        return;
      }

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

      let previousSnapshot: Expense[] = [];
      setExpenses((prev) => {
        previousSnapshot = prev;
        const nextList = [newExpense, ...prev];
        saveCachedExpenses(nextList);
        return nextList;
      });

      const expMonth = getMonthKey(newExpense.date);
      setSelectedMonth((curr) => (expMonth !== curr ? expMonth : curr));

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
          setIsOnline(false);
          const updatedQueue = enqueueCreate(newExpense);
          setPendingCount(updatedQueue.length);
          showToast('Saved offline — will auto-sync when online', 'warning');
        } else {
          setExpenses(previousSnapshot);
          saveCachedExpenses(previousSnapshot);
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
    },
    [todayDate, showToast]
  );

  // Update existing expense (Optimistic UI + Offline Queue & tempId Coalescing)
  const handleUpdateExpense = useCallback(
    async (updated: Expense) => {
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

      let previousSnapshot: Expense[] = [];
      setExpenses((prev) => {
        previousSnapshot = prev;
        const nextList = prev.map((e) => (e.id === updated.id ? updated : e));
        saveCachedExpenses(nextList);
        return nextList;
      });

      if (hasPendingCreate(updated.id)) {
        const updatedQueue = enqueueUpdate(updated);
        setPendingCount(updatedQueue.length);
        showToast('Saved offline — will auto-sync when online', 'warning');
        if (typeof navigator !== 'undefined' && navigator.onLine) {
          flushSyncQueue(false);
        }
        return;
      }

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
          setExpenses(previousSnapshot);
          saveCachedExpenses(previousSnapshot);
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
    },
    [todayDate, showToast, flushSyncQueue]
  );

  // Delete expense (Optimistic UI + Offline Queue & tempId Cancellation)
  const handleDeleteExpense = useCallback(
    async (id: string) => {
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

      const previous = [...expenses];
      const nextList = expenses.filter((e) => e.id !== id);
      setExpenses(nextList);
      saveCachedExpenses(nextList);

      if (hasPendingCreate(id)) {
        const { queue: updatedQueue } = enqueueDelete(id);
        setPendingCount(updatedQueue.length);
        showToast(`Removed pending offline entry "${target.description}"`, 'success');
        return;
      }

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
          setExpenses(previous);
          saveCachedExpenses(previous);
          showToast(`Delete Failed: ${error.message}`, 'error');
        }
      } else {
        setIsOnline(true);
        showToast(`Deleted "${target.description}"`, 'success');
      }
    },
    [expenses, showToast]
  );

  // Import expenses (CSV, JSON, or Excel) to Supabase Cloud
  const handleImportExpenses = useCallback(
    async (imported: Expense[], mode: 'merge' | 'replace') => {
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

        const prepared = imported
          .filter((item) => item.date >= APP_START_DATE && !isJanuary2027Onwards(item.date))
          .map((item) => ({
            ...item,
            id: item.id && item.id.length === 36 ? item.id : generateUUID(),
          }));

        if (prepared.length === 0) {
          showToast('No valid entries (effective Nov 1, 2026) found to import.', 'error');
          return;
        }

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
    },
    [showToast]
  );

  // Reset to initial mock data (November 2026 Google Sheet) in Supabase Cloud
  const handleResetToDemo = useCallback(async () => {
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
  }, [showToast]);

  // Clear all data from Supabase Cloud
  const handleClearAll = useCallback(async () => {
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
  }, [showToast]);

  // Unique available months (Strictly Nov 1, 2026 through Dec 2026)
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

  const monthSummary = useMemo(() => {
    return calculateMonthSummary(expenses, selectedMonth, todayDate);
  }, [expenses, selectedMonth, todayDate]);

  const value = useMemo<ExpensesContextValue>(
    () => ({
      expenses,
      isLoadingExpenses,
      isSyncing,
      pendingCount,
      isOnline,
      todayDate,
      selectedMonth,
      setSelectedMonth,
      availableMonths,
      monthSummary,
      toastMessage,
      showToast,
      flushSyncQueue,
      handleAddExpense,
      handleUpdateExpense,
      handleDeleteExpense,
      handleImportExpenses,
      handleResetToDemo,
      handleClearAll,
      isMounted,
    }),
    [
      expenses,
      isLoadingExpenses,
      isSyncing,
      pendingCount,
      isOnline,
      todayDate,
      selectedMonth,
      availableMonths,
      monthSummary,
      toastMessage,
      showToast,
      flushSyncQueue,
      handleAddExpense,
      handleUpdateExpense,
      handleDeleteExpense,
      handleImportExpenses,
      handleResetToDemo,
      handleClearAll,
      isMounted,
    ]
  );

  return <ExpensesContext.Provider value={value}>{children}</ExpensesContext.Provider>;
}

export function useExpenses() {
  const ctx = useContext(ExpensesContext);
  if (!ctx) {
    throw new Error('useExpenses must be used within an ExpensesProvider');
  }
  return ctx;
}
