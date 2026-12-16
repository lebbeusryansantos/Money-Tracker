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
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900/80 border border-zinc-800/80 text-[11px] font-mono text-zinc-500 h-7 w-44 sm:w-64 animate-pulse"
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
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900/80 border border-white/[0.08] text-[11px] font-mono text-zinc-300 tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
      title={`${fullDate} • ${fullDay} • ${timeStr}`}
    >
      <Clock className="w-3 h-3 shrink-0" style={{ color: 'var(--accent-primary)' }} />
      {/* Compact on small screens */}
      <span className="sm:hidden whitespace-nowrap">
        {shortDate} <span className="text-zinc-600">•</span> {shortDay}{' '}
        <span className="text-zinc-600">•</span>{' '}
        <span className="text-zinc-100 font-medium">{timeStr}</span>
      </span>
      {/* Full format on sm and above */}
      <span className="hidden sm:inline whitespace-nowrap">
        {fullDate} <span className="text-zinc-600">•</span> {fullDay}{' '}
        <span className="text-zinc-600">•</span>{' '}
        <span className="text-zinc-100 font-medium">{timeStr}</span>
      </span>
    </div>
  );
}
