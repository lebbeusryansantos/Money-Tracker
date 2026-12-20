# 💸 Tracker — Offline-First Daily Expense Tracker

**Live Demo:** [money-tracker-pink-zeta.vercel.app](https://money-tracker-pink-zeta.vercel.app)

A full-stack, mobile-first personal finance web application engineered for frictionless daily expense logging in **Philippine Pesos (PHP)**. Built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Supabase**, Tracker combines the speed of a local-first mobile app with real-time cloud synchronization, an iOS-inspired frosted-glass Theme Studio, ranked spending analytics, and multi-sheet financial reporting.

![Live](https://img.shields.io/badge/Live-Vercel-000000?style=flat-square&logo=vercel)
![Next.js](https://img.shields.io/badge/Next.js-App%20Router-000000?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)

---

## 🎯 What Is Tracker?

Tracker is a personal financial command center designed around one core workflow: **logging everyday micro-expenses in under five seconds**—whether you are paying a ₱40 tricycle fare, grabbing an ₱80 lunch, or reviewing monthly totals on your laptop.

Rather than bloating the experience with bank-linking paywalls or cluttered forms, the app organizes your finances into three focused views:
1. **Tracker (`/`)** — An action-first daily workspace with a compact Apple Wallet-style summary banner, one-tap quick presets, smart auto-categorization, and a searchable transaction ledger.
2. **Statistics (`/stats`)** — A dedicated analytics hub surfacing your highest single purchase, peak spending day, most frequent buy, category record-holders, and a ranked **Most → Least Expensive** explorer with full timestamps.
3. **Build Log (`/updates`)** — A transparent, chronological changelog documenting how the app evolved from Day 1 (`November 1, 2026`) into its current release.

---

## 💡 Why I Built This

Before building Tracker, I tracked my daily student expenses in spreadsheets. While spreadsheets are great for formulas, they break down in real life:

- **Mobile Friction:** Pinch-zooming cells on a phone screen during a commute makes it easy to skip logging small purchases—and once you miss two days, the habit dies.
- **Unreliable Connectivity:** Philippine mobile data and campus Wi-Fi drop constantly. Standard cloud apps either freeze or throw fetch errors when your signal dips mid-entry.
- **Generic Calendar Weeks Don't Match Student Life:** Standard Sunday–Saturday groupings don't reflect actual college term weeks, especially when a school week crosses a month boundary (like `Nov 30 – Dec 5`).
- **Sterile Finance UIs:** Most minimalist trackers feel like cold terminals. I wanted an interface that feels calm, motivating, and genuinely enjoyable to open every single day—without feeling cluttered or childish.

Tracker solves each of those pain points directly: instant mobile logging, an offline-first retry queue that never loses a transaction, custom academic-week rollups, and five expressive frosted-glass themes.

---

## 👤 Who Built This (and Who It's For)

**Built by [Lebbeus Ryan V. Santos](https://github.com/lebbeusryansantos)** — a Computer Science student at Mapúa University focused on software engineering, data systems, and practical full-stack web tools.

**Who this project is for:**
- **Students & Daily Commuters** who want fast Philippine Peso tracking aligned with weekly allowances and term schedules.
- **Developers & Recruiters** looking for a clean reference implementation of offline-first optimistic UI, Supabase cloud sync, strict date/currency validation, and client-side PDF/Excel generation in Next.js.

---

## ✨ Key Features

### 🎨 iOS-Inspired Design & 5-Theme Studio
- **Clean Apple-Style Typography:** Uses the native SF Pro / `Inter` sans-serif font stack with proportional `tabular-nums`—zero jagged monospace digits.
- **Frosted Glass & Atmospheric Mesh Backdrops:** Translucent layered cards over subtle multi-color mesh canvases instead of flat monochrome backgrounds.
- **Built-In Theme Studio (`ThemePicker`):** Switch instantly between 5 persisted themes right from the header:
  - **iOS Sky Glass** *(Light)* — Pastel sky-blue & periwinkle mesh with an Apple Blue-to-Indigo hero card.
  - **Warm Matcha & Cream** *(Light)* — Cozy editorial cream canvas with sage & peach tones.
  - **Sunset Blush** *(Vibrant Light)* — Soft rose, lavender, and coral daylight palette.
  - **Midnight OLED** *(Dark)* — True deep OLED dark surfaces (`#1C1C1E`) with sapphire aurora glows.
  - **Cyber Emerald** *(Dark)* — Deep obsidian canvas illuminated by luminous mint-teal accents.
- **Action-First Mobile UX:** Compact gradient Hero Banner at the top keeps Monthly Total, Today's Spend, Daily Average, and Current Week visible while putting `Log & History` and `Insights & Weeks` one tap apart.

### ⚡ Frictionless Logging & Smart Automation
- **Smart Auto-Categorization:** Typing keywords like `tricycle`, `grab`, `lunch`, `chagee`, `lazada`, or `load` automatically highlights the right category pill before you even tap it.
- **Customizable One-Tap Presets:** Pre-configured shortcuts (`+₱40 Tricycle`, `+₱80 Lunch`, `+₱150 Grab`, `+₱180 Chagee`, `+₱25 Jeepney`, `+₱350 Groceries`) that you can edit, add, or reset anytime.
- **Live Real-Time Clock:** Hydration-safe header clock (`useSyncExternalStore`) displaying the ticking local date, weekday, and time with automatic midnight rollover.
- **Strict Data Guardrails:**
  - Enforces the project's effective start date (**November 1, 2026** onward).
  - Dynamically blocks future dates and locked upcoming periods while keeping custom `HH:MM` time entry enabled for valid backdated entries.
  - Trims and validates descriptions (3–60 chars) and positive PHP amounts (up to 2 decimal places) without showing premature red errors on load.

### 📊 Analytics, College Term Weeks & Reporting
- **Cross-Month College Term Rollups:** Accurately aggregates transactions into custom academic weeks—even across month boundaries (e.g., `Nov 30 – Dec 5` rolling cleanly into **Week 6 / 11 (College)**).
- **Statistics Hub (`/stats`):**
  - Filterable across **All Time (Since Nov 1, 2026)** or individual months.
  - Highlights **Most Expensive Expense**, **Highest Spending Day**, **Most Frequent Purchase**, and the **#1 Most Expensive Item per Category**.
  - Dedicated **Ranked Expenses Explorer** sorted strictly from **Most → Least Expensive** (or reverse) with full date, time, and week labels.
- **Comprehensive Export & Import (`All Time` or `Current Month`):**
  - **Export PDF Statement:** Clean multi-section financial report (`jsPDF` + `jspdf-autotable`) containing a summary header, **Weekly Totals since Day 1**, **Daily Totals since Day 1**, and the full itemized ledger formatted in `PHP`.
  - **Export Multi-Sheet Excel (`.xlsx`):** Generates a 3-tab workbook (`Transactions`, `Daily Totals`, and `Weekly Totals`) with grand totals.
  - **Backup & Import:** Supports JSON, CSV, and `.xlsx` imports with schema validation and automatic daily/weekly recalculation.

---

## ⚙️ How It Works (Architecture & Engineering)

### 1. Local-First + Cloud-Synced Data Flow
To prevent data loss during weak mobile reception (`TypeError: Failed to fetch`), every write follows an **optimistic, offline-resilient pipeline**:

```text
User Action (Create / Edit / Delete)
        │
        ├──► 1. Instant React State + localStorage Cache Update (0ms UI latency)
        │
        └──► 2. Supabase PostgreSQL Request (public.expenses)
                    ├── Success ──► Reconcile Postgres UUID ──► Badge: "Cloud Synced"
                    └── Network Drop ──► Push to FIFO Sync Queue (localStorage)
                                              │
                                              └──► Auto-Flush on:
                                                   • window 'online' event
                                                   • tab 'visibilitychange'
                                                   • 15s background retry / manual tap
```

- **Zero Blank Screens on Offline Load:** On startup, the UI hydrates immediately from `money_tracker_expenses_cache` while fetching fresh rows from Supabase in the background.
- **Queue Coalescing:** Editing or deleting an offline-created item updates the pending `CREATE` payload locally instead of sending orphaned requests when reconnected.
- **Shared App Context:** A central `ExpensesProvider` shares live transactions, offline queue state, and theme preferences across `/`, `/stats`, and `/updates` without redundant network fetches.

### 2. Precision Math & Database Schema
All totals use epsilon-adjusted rounding to eliminate JavaScript IEEE 754 floating-point drift (`Math.round((amount + Number.EPSILON) * 100) / 100`) and render via `Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })`.

**Supabase PostgreSQL Table (`public.expenses`):**

```sql
create table if not exists public.expenses (
  id uuid default gen_random_uuid() primary key,
  user_id uuid,
  date date not null,
  description text not null,
  category text not null,
  amount numeric(10, 2) not null,
  created_at timestamptz default now() not null
);

alter table public.expenses enable row level security;

create policy "Allow direct personal sync"
  on public.expenses for all
  to anon, authenticated
  using (true)
  with check (true);
```

### 3. Project Structure

```text
├── app/
│   ├── globals.css              # Theme Studio tokens, mesh backdrops & glass utilities
│   ├── layout.tsx               # Root layout, Inter/SF Pro font stack & ExpensesProvider
│   ├── page.tsx                 # Main Tracker workspace (Hero, Form, History & Insights)
│   ├── stats/page.tsx           # Statistics Hub (records, category peaks & ranked list)
│   └── updates/page.tsx         # Reverse-chronological Build Log since Day 1
├── components/
│   ├── ExpensesProvider.tsx     # Shared Supabase state, offline queue & sync status
│   ├── ThemePicker.tsx          # 5-theme iOS Theme Studio popover / bottom sheet
│   ├── LiveClockBadge.tsx       # Hydration-safe ticking local date & time header badge
│   ├── DashboardMetrics.tsx     # Compact Hero Summary Banner & College Week subtotals
│   ├── ExpenseForm.tsx          # Smart auto-categorizing form & customizable presets
│   ├── ExpenseList.tsx          # Grouped ledger with search, sort, category filter & CRUD
│   ├── CategoryBreakdown.tsx    # Interactive proportional stacked bar & category metrics
│   └── DataExportImport.tsx     # PDF, multi-sheet Excel (.xlsx), JSON & CSV tools
└── lib/
    ├── supabase.ts              # Supabase client initialization
    ├── offlineSync.ts           # localStorage read cache & FIFO mutation retry queue
    ├── exportUtils.ts           # Dynamic jsPDF & SheetJS (.xlsx) report generators
    ├── dateUtils.ts             # Timezone-safe ISO date bounds & real-time helpers
    ├── validation.ts            # Strict input, amount, and date-window validators
    ├── changelog.ts             # Structured version history powering /updates
    ├── types.ts                 # TypeScript domain models & category configs
    └── utils.ts                 # Precision currency math & custom College Week mapper
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js 18+** (tested on Node 20/24)
- A free [Supabase](https://supabase.com) project

### 1. Clone & Install
```bash
git clone [https://github.com/lebbeusryansantos/Money-Tracker.git](https://github.com/lebbeusryansantos/Money-Tracker.git)
cd Money-Tracker
npm install
```

### 2. Configure Environment Variables
Create a `.env.local` file in the project root with your Supabase credentials (**Project Settings → API**):

```env
NEXT_PUBLIC_SUPABASE_URL=[https://your-project-id.supabase.co](https://your-project-id.supabase.co)
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-publishable-or-anon-key
```

### 3. Initialize the Database
Run the `public.expenses` SQL snippet from the **Database Schema** section above inside your **Supabase Dashboard → SQL Editor**.

### 4. Run Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the app.

### 5. Verify Production Build
```bash
npx tsc --noEmit
npm run lint
npm run build
```

---

## ☁️ Deploying to Vercel

1. Push your repository to GitHub.
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Under **Project Settings → Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Select **Production**, **Preview**, and **Development**, click **Save**, and deploy.

*(Tip: On mobile, open your deployed Vercel URL in Chrome or Safari and select **Add to Home Screen** to use Tracker full-screen like a native app.)*

---

## 📈 Evolution Highlights

- **`v1.0`** — Replaced manual Excel sheets with a minimalist Next.js + `localStorage` expense logger (`Effective Nov 1, 2026`).
- **`v2.0`** — Migrated storage to **Supabase PostgreSQL** for real-time cross-device sync across phone and laptop.
- **`v2.2`** — Added a hydration-safe real-time header clock, dynamic date locking, backdated timestamps, and cross-month College Term weekly subtotals.
- **`v2.3`** — Built an **offline-first cache & FIFO mutation queue** to handle mobile network drops seamlessly, plus smart auto-categorization.
- **`v2.4`** — Reimagined the UI with iOS-inspired typography, action-first mobile tabs, and a **5-Theme Frosted-Glass Studio**.
- **`v2.5`** — Expanded into a 3-page experience with `/stats`, `/updates`, PDF statements, and multi-sheet `.xlsx` reports containing Daily & Weekly Totals since Day 1.

---

## 📄 License

Distributed under the **MIT License**. Feel free to fork, customize, and adapt it to your own currency and schedule.
