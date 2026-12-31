'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BUILD_CHANGELOG, TECH_STACK, UpdateTag } from '@/lib/changelog';
import { DailyStatusRecord, fetchLatestDailyStatus } from '@/lib/expenseService';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  History,
  Sparkles,
  Palette,
  Cpu,
  RefreshCw,
  CheckCircle2,
  Layers,
  ArrowLeft,
  Activity,
} from 'lucide-react';

function formatHeartbeatDate(isoString: string): string {
  const parsed = new Date(isoString);
  if (isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getTagStyle(tag: UpdateTag): { classes: string; icon: React.ReactNode } {
  switch (tag) {
    case 'Feature':
      return {
        classes: 'bg-[#007AFF]/12 text-[#0066D6] dark:bg-[#0A84FF]/18 dark:text-[#409CFF]',
        icon: <Sparkles className="w-3 h-3" />,
      };
    case 'Design':
      return {
        classes: 'bg-[#AF52DE]/12 text-[#8938B8] dark:bg-[#BF5AF2]/18 dark:text-[#DA8FFF]',
        icon: <Palette className="w-3 h-3" />,
      };
    case 'Sync':
      return {
        classes: 'bg-[#34C759]/14 text-[#1B873A] dark:bg-[#30D158]/18 dark:text-[#30D158]',
        icon: <RefreshCw className="w-3 h-3" />,
      };
    default:
      return {
        classes: 'bg-[#FF9500]/14 text-[#B86800] dark:bg-[#FF9F0A]/18 dark:text-[#FF9F0A]',
        icon: <Cpu className="w-3 h-3" />,
      };
  }
}

export default function UpdatesPage() {
  const latest = BUILD_CHANGELOG[0];
  const [dailyStatus, setDailyStatus] = useState<DailyStatusRecord | null>(null);
  const [statusLoaded, setStatusLoaded] = useState(() => !isSupabaseConfigured());

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      return;
    }

    let active = true;
    fetchLatestDailyStatus()
      .then(({ data }) => {
        if (active) {
          setDailyStatus(data);
          setStatusLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setStatusLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const heartbeatLabel = dailyStatus?.pinged_at
    ? `Auto Daily Check: Active · Last checked ${formatHeartbeatDate(dailyStatus.pinged_at)}`
    : statusLoaded
    ? 'Auto Daily Check: Active · Runs daily at 12:30 AM PH'
    : 'Auto Daily Check: Checking status…';

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Hero Banner */}
      <section className="ios-wallet-card rounded-[24px] ring-1 ring-inset ring-white/25 p-5 sm:p-6 text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-14 w-56 h-56 rounded-full bg-white/[0.14] blur-3xl"
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-white/85">
              <History className="w-4 h-4" />
              <span>Release Timeline · Effective Nov 1, 2026</span>
            </div>
            <h1 className="text-[24px] sm:text-[30px] font-bold tracking-[-0.03em] leading-tight">
              Build Log &amp; Updates
            </h1>
            <p className="text-[13px] font-medium text-white/85">
              Every milestone since Day 1 — currently on{' '}
              <span className="font-bold text-white">{latest.version}</span> ({latest.date}).
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.18] hover:bg-white/[0.28] ring-1 ring-inset ring-white/25 text-[12px] font-semibold text-white transition-all active:scale-95 shrink-0 self-start sm:self-center"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Tracker</span>
          </Link>
        </div>
      </section>

      {/* Reverse-Chronological Vertical Timeline */}
      <section className="ios-card rounded-[24px] p-5 sm:p-6">
        <div className="relative pl-6 sm:pl-8 space-y-6 before:content-[''] before:absolute before:left-[9px] sm:before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-black/[0.07] dark:before:bg-white/[0.10]">
          {BUILD_CHANGELOG.map((entry, idx) => {
            const isLatest = idx === 0;
            const tagInfo = getTagStyle(entry.tag);

            return (
              <article key={entry.version} className="relative animate-fade-slide-in">
                {/* Timeline Dot */}
                <span
                  aria-hidden="true"
                  style={
                    isLatest
                      ? {
                          backgroundColor: 'var(--ios-accent)',
                          boxShadow: '0 0 0 4px var(--accent-soft)',
                        }
                      : undefined
                  }
                  className={`absolute -left-[22px] sm:-left-[28px] top-1.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#1C1C1E] ${
                    isLatest ? '' : 'bg-[#86868B]/60 dark:bg-[#636366]'
                  }`}
                />

                <div className="ios-subtle rounded-[18px] p-4 sm:p-5 space-y-3">
                  {/* Meta Pills Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="text-[12px] font-bold px-2.5 py-0.5 rounded-full tabular-nums"
                        style={
                          isLatest
                            ? { backgroundColor: 'var(--ios-accent)', color: '#FFFFFF' }
                            : {
                                backgroundColor: 'var(--accent-soft)',
                                color: 'var(--accent-primary)',
                              }
                        }
                      >
                        {entry.version}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${tagInfo.classes}`}
                      >
                        {tagInfo.icon}
                        <span>{entry.tag}</span>
                      </span>

                      {isLatest && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#34C759]/14 text-[#1B873A] dark:text-[#30D158]">
                          Latest
                        </span>
                      )}
                    </div>

                    <time className="text-[12px] font-medium text-[#6E7685] dark:text-[#98989D] tabular-nums">
                      {entry.date}
                    </time>
                  </div>

                  {/* Title & Summary */}
                  <div className="space-y-1">
                    <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {entry.title}
                    </h2>
                    <p className="text-[13px] text-[#6E7685] dark:text-[#98989D] leading-relaxed">
                      {entry.summary}
                    </p>
                  </div>

                  {/* Highlights List */}
                  <ul className="space-y-1.5 pt-1 border-t border-black/[0.05] dark:border-white/[0.07]">
                    {entry.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-[13px] text-[#1D1D1F]/85 dark:text-[#F5F5F7]/85"
                      >
                        <CheckCircle2
                          className="w-3.5 h-3.5 mt-0.5 shrink-0"
                          style={{ color: 'var(--ios-accent)' }}
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Compact Built With & System Status Card */}
      <section className="ios-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4" style={{ color: 'var(--ios-accent)' }} />
            <h2 className="text-[15px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
              Built With &amp; System Health
            </h2>
          </div>

          <div className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold px-3 py-1 rounded-full bg-[#34C759]/12 text-[#1B873A] dark:bg-[#30D158]/16 dark:text-[#30D158] tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-[#34C759] dark:bg-[#30D158] shrink-0" />
            <Activity className="w-3 h-3 shrink-0" />
            <span>{heartbeatLabel}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {TECH_STACK.map((tech) => (
            <div key={tech.name} className="ios-subtle rounded-[14px] p-3">
              <div className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {tech.name}
              </div>
              <div className="text-[11px] font-medium text-[#6E7685] dark:text-[#98989D] mt-0.5">
                {tech.role}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
