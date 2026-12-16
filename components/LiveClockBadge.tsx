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
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/[0.045] dark:bg-[#2C2C2E] text-[12px] h-7 w-44 sm:w-64 animate-pulse"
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
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-[#2C2C2E] text-[12px] font-medium text-[#86868B] dark:text-[#98989D] tabular-nums tracking-[-0.01em]"
      title={`${fullDate} · ${fullDay} · ${timeStr}`}
    >
      <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ios-accent)' }} />
      {/* Compact on small screens */}
      <span className="lg:hidden whitespace-nowrap">
        {shortDate} <span className="opacity-45">·</span> {shortDay}{' '}
        <span className="opacity-45">·</span>{' '}
        <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">{timeStr}</span>
      </span>
      {/* Full format on lg and above */}
      <span className="hidden lg:inline whitespace-nowrap">
        {fullDate} <span className="opacity-45">·</span> {fullDay}{' '}
        <span className="opacity-45">·</span>{' '}
        <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">{timeStr}</span>
      </span>
    </div>
  );
}
