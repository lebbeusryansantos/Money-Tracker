export type UpdateTag = 'Feature' | 'Design' | 'Engine' | 'Sync';

export interface BuildUpdate {
  version: string;
  date: string;
  title: string;
  summary: string;
  tag: UpdateTag;
  highlights: string[];
}

export const BUILD_CHANGELOG: BuildUpdate[] = [
  {
    version: 'v2.5',
    date: 'Dec 17, 2026',
    title: 'Statistics Hub, PDF/Excel Reports & Build Log',
    summary:
      'Added dedicated /stats rankings, multi-sheet .xlsx & PDF statements with Daily/Weekly totals since Day 1, and live build history.',
    tag: 'Feature',
    highlights: [
      'Introduced 3-tab shared app navigation (Tracker, Statistics, Updates) backed by a unified client provider.',
      'Upgraded exports with multi-sheet Excel (.xlsx) workbooks and formatted PDF statements containing Daily & Weekly Totals since Nov 1, 2026.',
      'Launched /stats with All-Time & monthly scope toggles, top spending records, #1 most expensive by category, and ranked Most-to-Least expense explorer.',
      'Added full reverse-chronological /updates build timeline plus a home sidebar micro-widget.',
    ],
  },
  {
    version: 'v2.4',
    date: 'Dec 16, 2026',
    title: 'iOS Glass & Theme Studio',
    summary:
      'Launched 5 customizable frosted-glass themes (iOS Sky Glass, Warm Matcha, Sunset Blush, Midnight OLED, Cyber Emerald) and refined Apple-inspired typography.',
    tag: 'Design',
    highlights: [
      'Switched globally to Inter & native SF Pro sans-serif with tabular numerals across all Peso figures.',
      'Built the Theme Studio popover & mobile bottom sheet with layered atmospheric mesh wallpapers and frosted translucent cards.',
      'Redesigned the top metrics into an Apple Wallet-inspired summary banner and streamlined mobile Log & History vs. Insights & Weeks tabs.',
    ],
  },
  {
    version: 'v2.3',
    date: 'Dec 14, 2026',
    title: 'Smarter Form & Offline-First Sync',
    summary:
      'Added persistent localStorage cache/mutation queue for seamless offline logging and smart auto-categorization.',
    tag: 'Sync',
    highlights: [
      'Built FIFO offline mutation queue (CREATE, UPDATE, DELETE) with tempId coalescing and automatic flush on reconnection or tab focus.',
      'Upgraded header status indicator to Cloud Synced, Syncing…, and clickable Offline · Pending states.',
      'Added keyword-based smart auto-category suggestion and keyboard Enter-to-Amount rapid entry flow.',
    ],
  },
  {
    version: 'v2.2',
    date: 'Dec 3, 2026',
    title: 'Real-Time Clock & College Term Weeks',
    summary:
      'Added live header clock, unlocked December 2026, locked Jan 2027+, and mapped cross-month College Term weekly subtotals (Nov 30–Dec 5 Week 6/11 onward).',
    tag: 'Engine',
    highlights: [
      'Built hydration-safe real-time local date, day, and ticking clock badge in the header.',
      'Mapped custom November weeks (Week 1–5) and College Term weeks (Week 6/11 through Week 10) across month boundaries.',
      'Unlocked December 2026 while strictly locking January 2027 onward and any future date beyond today.',
    ],
  },
  {
    version: 'v2.1',
    date: 'Nov 12, 2026',
    title: 'Backdated Time & Mobile UX Polish',
    summary:
      'Enabled custom timestamps for past entries, enforced strict Nov 1, 2026 start date, and streamlined mobile submit controls.',
    tag: 'Design',
    highlights: [
      'Enabled full 00:00–23:59 custom time selection for backdated entries while capping today at current local time.',
      'Enforced strict Nov 1, 2026 effective start date across date pickers, validation, and month navigation.',
      'Moved primary Log Expense CTA inside the form and auto-hid the mobile Quick Log bar whenever inputs are focused.',
    ],
  },
  {
    version: 'v1.0',
    date: 'Nov 1, 2026',
    title: 'Day 1 Launch',
    summary:
      'Migrated personal expense tracking from spreadsheets to a cloud-synced Next.js + Supabase web app on Vercel.',
    tag: 'Engine',
    highlights: [
      'Imported initial November 2026 Google Sheets expense ledger with chronological ordering.',
      'Connected directly to Supabase Postgres (public.expenses) for instant phone & laptop syncing.',
      'Implemented strict form validation, XSS sanitization, inline editing, and continuous Vercel deployments.',
    ],
  },
];

export const TECH_STACK = [
  { name: 'Next.js 16', role: 'App Router & Turbopack' },
  { name: 'React 19', role: 'Client State & Context' },
  { name: 'TypeScript', role: 'End-to-End Type Safety' },
  { name: 'Tailwind CSS 4', role: 'Frosted Glass Design System' },
  { name: 'Supabase', role: 'Postgres & Realtime Sync' },
  { name: 'jsPDF + SheetJS', role: 'PDF & Multi-Sheet Excel' },
  { name: 'Vercel', role: 'Edge Deployment' },
];
