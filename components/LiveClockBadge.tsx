'use client';

import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';

/**
 * Real-time local date, day of week, and ticking clock badge.
 * Uses useSyncExternalStore for hydration safety so SSR and client HTML never mismatch.
 */
export default function LiveClockBadge() {
  const isMounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  if (!isMounted) {
    return (
      <div
        aria-hidden="true"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-zinc-900/80 border border-slate-200/80 dark:border-white/10 text-[11px] font-mono h-7 w-44 sm:w-64 animate-pulse"
      />
    );
  }

  const fullDate = now.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const shortDate = now.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const fullDay = now.toLocaleDateString('en-US', { weekday: 'long' });
  const shortDay = now.toLocaleDateString('en-US', { weekday: 'short' });
  const timeStr = now.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  return (
    <div
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100/90 dark:bg-zinc-900/80 border border-slate-200/80 dark:border-white/10 text-[11px] font-mono text-slate-600 dark:text-zinc-300 tabular-nums"
      title={`${fullDate} • ${fullDay} • ${timeStr}`}
    >
      <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
      {/* Compact on small screens */}
      <span className="lg:hidden whitespace-nowrap">
        {shortDate} <span className="text-slate-300 dark:text-zinc-600">•</span> {shortDay}{' '}
        <span className="text-slate-300 dark:text-zinc-600">•</span>{' '}
        <span className="text-slate-900 dark:text-zinc-100 font-semibold">{timeStr}</span>
      </span>
      {/* Full format on lg and above */}
      <span className="hidden lg:inline whitespace-nowrap">
        {fullDate} <span className="text-slate-300 dark:text-zinc-600">•</span> {fullDay}{' '}
        <span className="text-slate-300 dark:text-zinc-600">•</span>{' '}
        <span className="text-slate-900 dark:text-zinc-100 font-semibold">{timeStr}</span>
      </span>
    </div>
  );
}
