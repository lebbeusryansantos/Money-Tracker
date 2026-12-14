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
      <div className="flex items-center gap-2">
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-emerald-500/30 text-xs text-zinc-200 font-mono shadow-sm"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
          </span>
          <RefreshCw className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
          <span className="text-[11px] font-medium text-emerald-300 whitespace-nowrap">
            Syncing...
          </span>
        </div>
      </div>
    );
  }

  // State 2: Offline or pending writes waiting in queue (clickable to manually trigger flush)
  if (!isOnline || pendingCount > 0) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onManualSync}
          title={
            pendingCount > 0
              ? `Tap to manually sync ${pendingCount} pending offline ${pendingCount === 1 ? 'change' : 'changes'}`
              : 'Currently offline — tap to retry connection'
          }
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 hover:border-amber-400/50 text-xs text-amber-200 font-mono shadow-sm transition-all active:scale-95 cursor-pointer"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-400"></span>
          </span>
          <CloudOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-[11px] font-medium text-amber-200 whitespace-nowrap">
            Offline · {pendingCount} Pending
          </span>
        </button>
      </div>
    );
  }

  // State 3: Online and zero pending items in queue
  return (
    <div className="flex items-center gap-2">
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 font-mono shadow-sm">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
        </span>
        <Cloud className="w-3.5 h-3.5 text-emerald-400" />
        <span className="text-[11px] font-medium text-zinc-200 whitespace-nowrap">
          Cloud Synced
        </span>
      </div>
    </div>
  );
}
