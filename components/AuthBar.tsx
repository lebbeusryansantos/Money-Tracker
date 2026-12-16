'use client';

import React from 'react';
import { Cloud, CloudOff, RefreshCw } from 'lucide-react';

interface AuthBarProps {
  isOnline?: boolean;
  isSyncing?: boolean;
  pendingCount?: number;
  onManualSync?: () => void;
}

export default function AuthBar({
  isOnline = true,
  isSyncing = false,
  pendingCount = 0,
  onManualSync,
}: AuthBarProps) {
  // State 1: Actively flushing queued mutations / syncing with Supabase
  if (isSyncing) {
    return (
      <div className="flex items-center">
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-zinc-900 border border-emerald-200 dark:border-emerald-500/30 text-xs font-mono shadow-xs"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <RefreshCw className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-spin" />
          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
            Syncing...
          </span>
        </div>
      </div>
    );
  }

  // State 2: Offline or pending writes waiting in queue (clickable to manually trigger flush)
  if (!isOnline || pendingCount > 0) {
    return (
      <div className="flex items-center">
        <button
          type="button"
          onClick={onManualSync}
          title={
            pendingCount > 0
              ? `Tap to manually sync ${pendingCount} pending offline ${pendingCount === 1 ? 'change' : 'changes'}`
              : 'Currently offline — tap to retry connection'
          }
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 border border-amber-200 dark:border-amber-500/30 text-xs font-mono shadow-xs transition-all active:scale-95 cursor-pointer"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
          </span>
          <CloudOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-200 whitespace-nowrap">
            Offline · {pendingCount} Pending
          </span>
        </button>
      </div>
    );
  }

  // State 3: Online and zero pending items in queue
  return (
    <div className="flex items-center">
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50/90 dark:bg-zinc-900 border border-emerald-200/80 dark:border-white/10 text-xs font-mono shadow-xs">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
        </span>
        <Cloud className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span className="text-[11px] font-semibold text-emerald-800 dark:text-zinc-200 whitespace-nowrap hidden sm:inline">
          Cloud Synced
        </span>
        <span className="text-[11px] font-semibold text-emerald-800 dark:text-zinc-200 whitespace-nowrap sm:hidden">
          Synced
        </span>
      </div>
    </div>
  );
}
