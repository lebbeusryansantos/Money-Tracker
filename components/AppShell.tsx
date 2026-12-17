'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useExpenses } from '@/components/ExpensesProvider';
import AuthBar from '@/components/AuthBar';
import LiveClockBadge from '@/components/LiveClockBadge';
import ThemePicker from '@/components/ThemePicker';
import {
  WalletCards,
  BarChart3,
  History,
  CheckCircle2,
  AlertCircle,
  CloudOff,
  Loader2,
  LayoutDashboard,
} from 'lucide-react';

const NAV_TABS = [
  { href: '/', label: 'Tracker', icon: LayoutDashboard },
  { href: '/stats', label: 'Statistics', icon: BarChart3 },
  { href: '/updates', label: 'Updates', icon: History },
] as const;

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isOnline, isSyncing, pendingCount, flushSyncQueue, toastMessage, isMounted } =
    useExpenses();

  if (!isMounted) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center space-y-3">
        <div className="flex items-center gap-2.5 text-[#6E7685] dark:text-[#98989D] text-[13px] font-medium">
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--ios-accent)' }} />
          <span>Loading Tracker…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-transparent isolate overflow-x-hidden pb-24 sm:pb-14">
      {/* Layered Atmospheric Mesh Wallpaper Canvas (z-0 behind z-10 frosted glass) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="absolute -top-36 -left-24 w-[620px] h-[540px] rounded-full blur-3xl transition-all duration-700"
          style={{
            background: 'radial-gradient(circle, var(--mesh-1) 0%, transparent 70%)',
          }}
        />
        <div
          className="absolute -top-20 -right-28 w-[640px] h-[560px] rounded-full blur-3xl transition-all duration-700"
          style={{
            background: 'radial-gradient(circle, var(--mesh-2) 0%, transparent 70%)',
          }}
        />
        <div
          className="absolute top-[42%] left-[12%] w-[560px] h-[480px] rounded-full blur-3xl transition-all duration-700"
          style={{
            background: 'radial-gradient(circle, var(--mesh-3) 0%, transparent 72%)',
          }}
        />
        <div
          className="absolute -bottom-32 right-[8%] w-[600px] h-[500px] rounded-full blur-3xl transition-all duration-700"
          style={{
            background: 'radial-gradient(circle, var(--mesh-4) 0%, transparent 72%)',
          }}
        />
        {/* Subtle Fine-Grain Wallpaper Overlay */}
        <div className="absolute inset-0 mesh-grain opacity-[0.03] dark:opacity-[0.045]" />
      </div>

      {/* Foreground Content Layer (z-10) */}
      <div className="relative z-10">
        {/* Transient Toast Notification Banner */}
        {toastMessage && (
          <div
            role="status"
            className={`fixed top-16 right-4 sm:right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-full text-[13px] font-semibold shadow-[0_10px_32px_rgba(0,0,0,0.14)] backdrop-blur-2xl backdrop-saturate-150 animate-fade-slide-in ${
              toastMessage.variant === 'error'
                ? 'bg-[#FF3B30]/95 text-white'
                : toastMessage.variant === 'warning'
                ? 'bg-[#FF9500]/95 text-white'
                : 'bg-white/90 dark:bg-[#2C2C2E]/92 text-[#1D1D1F] dark:text-[#F5F5F7] ring-1 ring-black/[0.06] dark:ring-white/[0.12]'
            }`}
          >
            {toastMessage.variant === 'error' ? (
              <AlertCircle className="w-4 h-4 text-white shrink-0" />
            ) : toastMessage.variant === 'warning' ? (
              <CloudOff className="w-4 h-4 text-white shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#34C759]" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        )}

        {/* Shared Frosted Vibrancy Sticky Navigation Bar */}
        <header className="sticky top-0 z-40 ios-header">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            {/* Primary Top Row */}
            <div className="h-[54px] sm:h-[58px] flex items-center justify-between gap-2 sm:gap-3">
              {/* Left: Brand */}
              <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
                <div
                  className="w-8 h-8 rounded-[10px] flex items-center justify-center text-white shadow-xs transition-transform duration-200 group-hover:scale-105"
                  style={{
                    backgroundImage: 'var(--hero-gradient)',
                  }}
                >
                  <WalletCards className="w-4 h-4" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-[17px] tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Tracker
                  </span>
                  <span
                    className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    PHP
                  </span>
                </div>
              </Link>

              {/* Center: Desktop 3-Tab iOS Navigation Pill */}
              <nav
                aria-label="Main navigation"
                className="hidden md:flex items-center gap-1 p-1 rounded-full ios-segment-track ring-1 ring-black/[0.04] dark:ring-white/[0.08]"
              >
                {NAV_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive =
                    tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);

                  return (
                    <Link
                      key={tab.href}
                      href={tab.href}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isActive
                          ? 'bg-white dark:bg-[#636366] text-[#1D1D1F] dark:text-white shadow-[0_2px_8px_rgba(0,0,0,0.08),0_0_0_0.5px_rgba(0,0,0,0.04)]'
                          : 'text-[#6E7685] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                      }`}
                    >
                      <Icon
                        className="w-3.5 h-3.5 shrink-0"
                        style={isActive ? { color: 'var(--ios-accent)' } : undefined}
                      />
                      <span>{tab.label}</span>
                    </Link>
                  );
                })}
              </nav>

              {/* Right: LiveClock (xl+) + Theme Studio + Cloud Synced Pill */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="hidden xl:flex items-center">
                  <LiveClockBadge />
                </div>
                <ThemePicker />
                <AuthBar
                  isOnline={isOnline}
                  isSyncing={isSyncing}
                  pendingCount={pendingCount}
                  onManualSync={() => flushSyncQueue(true)}
                />
              </div>
            </div>

            {/* Mobile & Tablet Compact Sub-Bar: 3-Tab Nav Pill (< md) + LiveClock (< xl) */}
            <div className="xl:hidden border-t border-black/[0.05] dark:border-white/[0.07] py-1.5 flex flex-col sm:flex-row items-center justify-between gap-1.5">
              {/* Mobile 3-Tab Pill */}
              <nav
                aria-label="Mobile navigation"
                className="md:hidden w-full grid grid-cols-3 gap-1 p-[3px] rounded-full ios-segment-track ring-1 ring-black/[0.04] dark:ring-white/[0.08]"
              >
                {NAV_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive =
                    tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);

                  return (
                    <Link
                      key={tab.href}
                      href={tab.href}
                      className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-full text-[12px] font-semibold transition-all duration-200 ${
                        isActive
                          ? 'bg-white dark:bg-[#636366] text-[#1D1D1F] dark:text-white shadow-[0_1px_5px_rgba(0,0,0,0.08)]'
                          : 'text-[#6E7685] dark:text-[#98989D]'
                      }`}
                    >
                      <Icon
                        className="w-3.5 h-3.5 shrink-0"
                        style={isActive ? { color: 'var(--ios-accent)' } : undefined}
                      />
                      <span>{tab.label}</span>
                    </Link>
                  );
                })}
              </nav>

              {/* LiveClock centered on mobile/tablet */}
              <div className="w-full md:flex md:justify-center flex justify-center">
                <LiveClockBadge />
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        {children}
      </div>
    </div>
  );
}
