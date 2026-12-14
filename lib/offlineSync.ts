import { Expense, generateUUID } from './types';
import { STORAGE_KEY } from './utils';

export const EXPENSES_CACHE_KEY = 'money_tracker_expenses_cache';
export const SYNC_QUEUE_KEY = 'money_tracker_sync_queue';

export type MutationType = 'CREATE' | 'UPDATE' | 'DELETE';

export interface QueuedMutation {
  queueId: string;
  type: MutationType;
  targetId: string;
  payload?: Expense;
  timestamp: number;
  retryCount: number;
}

/**
 * Determines whether a thrown error or Supabase error resulted from a network drop
 * (e.g., TypeError: Failed to fetch, offline state, DNS/connection timeout)
 * as opposed to a Postgres/database constraint violation.
 */
export function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return true;
  }

  if (!error) return false;

  // Check if error carries a Postgres SQLSTATE / PostgREST error code (non-network DB error)
  const maybeCode =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  if (maybeCode && (/^[0-9A-Z]{5}$/.test(maybeCode) || maybeCode.startsWith('PGRST'))) {
    return false;
  }

  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: unknown }).message || '')
      : String(error);

  const lower = message.toLowerCase();
  const networkPatterns = [
    'failed to fetch',
    'load failed',
    'networkerror',
    'network request failed',
    'network error',
    'fetch failed',
    'err_internet_disconnected',
    'err_name_not_resolved',
    'err_connection',
    'err_network',
    'the internet connection appears to be offline',
    'timed out',
    'timeout',
    'aborterror',
    'signal is aborted',
  ];

  return networkPatterns.some((pattern) => lower.includes(pattern));
}

/**
 * Loads the cached expenses array from localStorage.
 * Returns null if no cache exists yet.
 */
export function loadCachedExpenses(): Expense[] | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = localStorage.getItem(EXPENSES_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as Expense[];
      }
    }

    // Migrate seamlessly from legacy localStorage key if present
    const legacyRaw = localStorage.getItem(STORAGE_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      if (Array.isArray(parsed)) {
        localStorage.setItem(EXPENSES_CACHE_KEY, legacyRaw);
        return parsed as Expense[];
      }
    }
  } catch (err) {
    console.error('Failed to read expenses cache:', err);
  }

  return null;
}

/**
 * Saves the latest expenses array to localStorage cache.
 */
export function saveCachedExpenses(expenses: Expense[]): void {
  if (typeof window === 'undefined') return;

  try {
    const serialized = JSON.stringify(expenses);
    localStorage.setItem(EXPENSES_CACHE_KEY, serialized);
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch (err) {
    console.error('Failed to save expenses cache:', err);
  }
}

/**
 * Loads the persistent FIFO offline mutation queue from localStorage.
 */
export function loadSyncQueue(): QueuedMutation[] {
  if (typeof window === 'undefined') return [];

  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as QueuedMutation[];
    }
  } catch (err) {
    console.error('Failed to read sync queue:', err);
  }

  return [];
}

/**
 * Persists the FIFO mutation queue to localStorage.
 */
export function saveSyncQueue(queue: QueuedMutation[]): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
  } catch (err) {
    console.error('Failed to save sync queue:', err);
  }
}

/**
 * Checks whether targetId corresponds to an unsynced offline CREATE (tempId).
 */
export function hasPendingCreate(targetId: string): boolean {
  const queue = loadSyncQueue();
  return queue.some((item) => item.type === 'CREATE' && item.targetId === targetId);
}

/**
 * Enqueues a CREATE mutation for an offline-created expense (with temporary client UUID).
 */
export function enqueueCreate(expense: Expense): QueuedMutation[] {
  const queue = loadSyncQueue();
  const entry: QueuedMutation = {
    queueId: generateUUID(),
    type: 'CREATE',
    targetId: expense.id,
    payload: expense,
    timestamp: Date.now(),
    retryCount: 0,
  };
  const next = [...queue, entry];
  saveSyncQueue(next);
  return next;
}

/**
 * Enqueues an UPDATE mutation.
 * - If targetId is a pending offline CREATE (tempId), updates that CREATE payload directly in-place.
 * - If targetId already has a pending UPDATE, replaces its payload to avoid redundant network writes.
 * - Otherwise appends a new UPDATE entry to the FIFO queue.
 */
export function enqueueUpdate(expense: Expense): QueuedMutation[] {
  const queue = loadSyncQueue();
  const createIdx = queue.findIndex(
    (item) => item.type === 'CREATE' && item.targetId === expense.id
  );

  if (createIdx !== -1) {
    const next = queue.map((item, idx) =>
      idx === createIdx
        ? { ...item, payload: expense, timestamp: Date.now() }
        : item
    );
    saveSyncQueue(next);
    return next;
  }

  const updateIdx = queue.findIndex(
    (item) => item.type === 'UPDATE' && item.targetId === expense.id
  );

  if (updateIdx !== -1) {
    const next = queue.map((item, idx) =>
      idx === updateIdx
        ? { ...item, payload: expense, timestamp: Date.now() }
        : item
    );
    saveSyncQueue(next);
    return next;
  }

  const entry: QueuedMutation = {
    queueId: generateUUID(),
    type: 'UPDATE',
    targetId: expense.id,
    payload: expense,
    timestamp: Date.now(),
    retryCount: 0,
  };
  const next = [...queue, entry];
  saveSyncQueue(next);
  return next;
}

/**
 * Enqueues a DELETE mutation.
 * - If targetId is a pending offline CREATE (tempId), removes the pending CREATE directly
 *   from the queue rather than sending an orphaned DELETE to Supabase.
 * - Otherwise removes any pending UPDATEs for targetId and appends a DELETE entry.
 */
export function enqueueDelete(targetId: string): {
  queue: QueuedMutation[];
  removedLocalCreate: boolean;
} {
  const queue = loadSyncQueue();
  const hadPendingCreate = queue.some(
    (item) => item.type === 'CREATE' && item.targetId === targetId
  );

  if (hadPendingCreate) {
    const next = queue.filter((item) => item.targetId !== targetId);
    saveSyncQueue(next);
    return { queue: next, removedLocalCreate: true };
  }

  const withoutUpdates = queue.filter(
    (item) => !(item.type === 'UPDATE' && item.targetId === targetId)
  );
  const alreadyQueuedDelete = withoutUpdates.some(
    (item) => item.type === 'DELETE' && item.targetId === targetId
  );

  if (alreadyQueuedDelete) {
    saveSyncQueue(withoutUpdates);
    return { queue: withoutUpdates, removedLocalCreate: false };
  }

  const entry: QueuedMutation = {
    queueId: generateUUID(),
    type: 'DELETE',
    targetId,
    timestamp: Date.now(),
    retryCount: 0,
  };
  const next = [...withoutUpdates, entry];
  saveSyncQueue(next);
  return { queue: next, removedLocalCreate: false };
}

/**
 * Removes a single completed (or permanently invalid) mutation from the queue by queueId.
 * Optionally rewrites any remaining queued references from tempId -> serverId.
 */
export function removeQueuedMutation(
  queueId: string,
  idReplacement?: { tempId: string; serverId: string }
): QueuedMutation[] {
  const queue = loadSyncQueue();
  const next = queue
    .filter((item) => item.queueId !== queueId)
    .map((item) => {
      if (idReplacement && item.targetId === idReplacement.tempId) {
        return {
          ...item,
          targetId: idReplacement.serverId,
          payload: item.payload
            ? { ...item.payload, id: idReplacement.serverId }
            : undefined,
        };
      }
      return item;
    });

  saveSyncQueue(next);
  return next;
}

/**
 * Increments the retry counter on a queued mutation after a failed network attempt.
 */
export function incrementMutationRetry(queueId: string): QueuedMutation[] {
  const queue = loadSyncQueue();
  const next = queue.map((item) =>
    item.queueId === queueId
      ? { ...item, retryCount: item.retryCount + 1 }
      : item
  );
  saveSyncQueue(next);
  return next;
}

/**
 * Clears all items from the sync queue (e.g., after full cloud replace/wipe).
 */
export function clearSyncQueue(): void {
  saveSyncQueue([]);
}

/**
 * Overlays pending offline mutations on top of a server-fetched expenses list
 * so unsynced local creations, edits, and deletions are never overwritten by background reads.
 */
export function applyQueueToExpenses(
  serverExpenses: Expense[],
  queue: QueuedMutation[]
): Expense[] {
  if (queue.length === 0) return serverExpenses;

  let merged = [...serverExpenses];

  for (const item of queue) {
    if (item.type === 'CREATE' && item.payload) {
      if (!merged.some((e) => e.id === item.targetId)) {
        merged = [item.payload, ...merged];
      }
    } else if (item.type === 'UPDATE' && item.payload) {
      merged = merged.map((e) => (e.id === item.targetId ? item.payload! : e));
    } else if (item.type === 'DELETE') {
      merged = merged.filter((e) => e.id !== item.targetId);
    }
  }

  return merged;
}
