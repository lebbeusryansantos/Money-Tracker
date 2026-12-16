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
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/18 text-[12px] font-semibold text-[#007AFF] dark:text-[#409CFF]"
        >
          <RefreshCw className="w-3 h-3 animate-spin" />
          <span className="whitespace-nowrap">Syncing…</span>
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
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FF9500]/14 hover:bg-[#FF9500]/22 dark:bg-[#FF9F0A]/18 dark:hover:bg-[#FF9F0A]/26 text-[12px] font-semibold text-[#B86800] dark:text-[#FF9F0A] tabular-nums transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 cursor-pointer"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF9500] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FF9500]"></span>
          </span>
          <CloudOff className="w-3 h-3 shrink-0" />
          <span className="whitespace-nowrap">Offline · {pendingCount}</span>
        </button>
      </div>
    );
  }

  // State 3: Online and zero pending items in queue
  return (
    <div className="flex items-center">
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#34C759]/14 dark:bg-[#30D158]/18 text-[12px] font-semibold text-[#1B873A] dark:text-[#30D158]">
        <span className="relative flex h-1.5 w-1.5">
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#34C759] dark:bg-[#30D158]"></span>
        </span>
        <Cloud className="w-3.5 h-3.5 shrink-0" />
        <span className="whitespace-nowrap hidden sm:inline">Synced</span>
      </div>
    </div>
  );
}
