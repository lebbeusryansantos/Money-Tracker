import {
  Category,
  Expense,
  PresetExpense,
  WeeklySubtotal,
  CategorySummary,
  MonthSummary,
  generateUUID,
} from './types';
import { APP_START_DATE, APP_START_MONTH, getClientTodayDateISO } from './dateUtils';

export const CATEGORIES: Category[] = [
  'Food',
  'Transportation',
  'Shopping',
  'Entertainment',
  'Utilities',
  'Other',
];

export const CATEGORY_CONFIG: Record<
  Category,
  {
    label: string;
    color: string;
    textColor: string;
    badgeBg: string;
    border: string;
    accentHex: string;
    softTintBg: string;
    glowHex: string;
  }
> = {
  Food: {
    label: 'Food & Dining',
    color: 'bg-[#FF9500]/12 text-[#C97300] dark:bg-[#FF9500]/18 dark:text-[#FF9F0A]',
    textColor: 'text-[#FF9500] dark:text-[#FF9F0A]',
    badgeBg: 'bg-[#FF9500]/12 dark:bg-[#FF9500]/18',
    border: 'border-transparent',
    accentHex: '#FF9500',
    softTintBg: 'rgba(255, 149, 0, 0.14)',
    glowHex: 'rgba(255, 149, 0, 0.28)',
  },
  Transportation: {
    label: 'Transportation',
    color: 'bg-[#007AFF]/12 text-[#0066D6] dark:bg-[#0A84FF]/18 dark:text-[#409CFF]',
    textColor: 'text-[#007AFF] dark:text-[#0A84FF]',
    badgeBg: 'bg-[#007AFF]/12 dark:bg-[#0A84FF]/18',
    border: 'border-transparent',
    accentHex: '#007AFF',
    softTintBg: 'rgba(0, 122, 255, 0.14)',
    glowHex: 'rgba(0, 122, 255, 0.28)',
  },
  Shopping: {
    label: 'Shopping',
    color: 'bg-[#FF2D55]/12 text-[#D70039] dark:bg-[#FF375F]/18 dark:text-[#FF6482]',
    textColor: 'text-[#FF2D55] dark:text-[#FF375F]',
    badgeBg: 'bg-[#FF2D55]/12 dark:bg-[#FF375F]/18',
    border: 'border-transparent',
    accentHex: '#FF2D55',
    softTintBg: 'rgba(255, 45, 85, 0.14)',
    glowHex: 'rgba(255, 45, 85, 0.28)',
  },
  Entertainment: {
    label: 'Entertainment',
    color: 'bg-[#AF52DE]/12 text-[#8938B8] dark:bg-[#BF5AF2]/18 dark:text-[#DA8FFF]',
    textColor: 'text-[#AF52DE] dark:text-[#BF5AF2]',
    badgeBg: 'bg-[#AF52DE]/12 dark:bg-[#BF5AF2]/18',
    border: 'border-transparent',
    accentHex: '#AF52DE',
    softTintBg: 'rgba(175, 82, 222, 0.14)',
    glowHex: 'rgba(175, 82, 222, 0.28)',
  },
  Utilities: {
    label: 'Bills & Utilities',
    color: 'bg-[#30B0C7]/14 text-[#198296] dark:bg-[#40C8E0]/18 dark:text-[#64D2FF]',
    textColor: 'text-[#30B0C7] dark:text-[#64D2FF]',
    badgeBg: 'bg-[#30B0C7]/14 dark:bg-[#40C8E0]/18',
    border: 'border-transparent',
    accentHex: '#30B0C7',
    softTintBg: 'rgba(48, 176, 199, 0.15)',
    glowHex: 'rgba(48, 176, 199, 0.28)',
  },
  Other: {
    label: 'Other & Misc',
    color: 'bg-[#5856D6]/12 text-[#4240B8] dark:bg-[#5E5CE6]/20 dark:text-[#9896FF]',
    textColor: 'text-[#5856D6] dark:text-[#7D7AFF]',
    badgeBg: 'bg-[#5856D6]/12 dark:bg-[#5E5CE6]/20',
    border: 'border-transparent',
    accentHex: '#5856D6',
    softTintBg: 'rgba(88, 86, 214, 0.14)',
    glowHex: 'rgba(88, 86, 214, 0.28)',
  },
};

export const DEFAULT_PRESETS: PresetExpense[] = [
  { id: 'preset-1', label: '+₱40 Tricycle', description: 'Tricycle fare', category: 'Transportation', amount: 40 },
  { id: 'preset-2', label: '+₱80 Lunch', description: 'Quick Lunch meal', category: 'Food', amount: 80 },
  { id: 'preset-3', label: '+₱150 Grab', description: 'Grab ride', category: 'Transportation', amount: 150 },
  { id: 'preset-4', label: '+₱180 Chagee', description: 'Chagee Milk Tea', category: 'Food', amount: 180 },
  { id: 'preset-5', label: '+₱25 Jeepney', description: 'Jeepney fare', category: 'Transportation', amount: 25 },
  { id: 'preset-6', label: '+₱350 Groceries', description: 'Pantry essentials', category: 'Shopping', amount: 350 },
];

export const INITIAL_MOCK_DATA: Expense[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    date: '2026-11-02',
    description: 'COC Pass',
    category: 'Entertainment',
    amount: 219.0,
    createdAt: 1793613600000,
    userId: 'usr-admin-1',
    order: 1,
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    date: '2026-11-04',
    description: 'Tricycle',
    category: 'Transportation',
    amount: 40.0,
    createdAt: 1793786400000,
    userId: 'usr-admin-1',
    order: 2,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    date: '2026-11-04',
    description: 'Chagee',
    category: 'Food',
    amount: 180.0,
    createdAt: 1793790000000,
    userId: 'usr-admin-1',
    order: 3,
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    date: '2026-11-04',
    description: 'Tricycle',
    category: 'Transportation',
    amount: 40.0,
    createdAt: 1793793600000,
    userId: 'usr-admin-1',
    order: 4,
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    date: '2026-11-04',
    description: 'Lunch',
    category: 'Food',
    amount: 80.0,
    createdAt: 1793797200000,
    userId: 'usr-admin-1',
    order: 5,
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    date: '2026-11-04',
    description: 'Tricycle',
    category: 'Transportation',
    amount: 40.0,
    createdAt: 1793800800000,
    userId: 'usr-admin-1',
    order: 6,
  },
  {
    id: '00000000-0000-4000-8000-000000000007',
    date: '2026-11-07',
    description: 'Photocard (Zel)',
    category: 'Shopping',
    amount: 354.0,
    createdAt: 1794045600000,
    userId: 'usr-admin-1',
    order: 7,
  },
  {
    id: '00000000-0000-4000-8000-000000000008',
    date: '2026-11-09',
    description: 'Takoyaki',
    category: 'Transportation',
    amount: 60.0,
    createdAt: 1794218400000,
    userId: 'usr-admin-1',
    order: 8,
  },
  {
    id: '00000000-0000-4000-8000-000000000009',
    date: '2026-11-09',
    description: 'Jamaican',
    category: 'Food',
    amount: 85.0,
    createdAt: 1794222000000,
    userId: 'usr-admin-1',
    order: 9,
  },
  {
    id: '00000000-0000-4000-8000-000000000010',
    date: '2026-11-09',
    description: 'Mango Juice',
    category: 'Food',
    amount: 85.0,
    createdAt: 1794225600000,
    userId: 'usr-admin-1',
    order: 10,
  },
  {
    id: '00000000-0000-4000-8000-000000000011',
    date: '2026-11-09',
    description: 'Lunch',
    category: 'Food',
    amount: 80.0,
    createdAt: 1794229200000,
    userId: 'usr-admin-1',
    order: 11,
  },
  {
    id: '00000000-0000-4000-8000-000000000012',
    date: '2026-11-09',
    description: 'Tricycle',
    category: 'Transportation',
    amount: 40.0,
    createdAt: 1794232800000,
    userId: 'usr-admin-1',
    order: 12,
  },
  {
    id: '00000000-0000-4000-8000-000000000013',
    date: '2026-11-10',
    description: 'Photocard (Twitzy)',
    category: 'Shopping',
    amount: 112.0,
    createdAt: 1794304800000,
    userId: 'usr-admin-1',
    order: 13,
  },
  {
    id: '00000000-0000-4000-8000-000000000014',
    date: '2026-11-11',
    description: 'Grab',
    category: 'Utilities',
    amount: 80.0,
    createdAt: 1794391200000,
    userId: 'usr-admin-1',
    order: 14,
  },
  {
    id: '00000000-0000-4000-8000-000000000015',
    date: '2026-11-11',
    description: 'Pancit Canton',
    category: 'Food',
    amount: 40.0,
    createdAt: 1794394800000,
    userId: 'usr-admin-1',
    order: 15,
  },
  {
    id: '00000000-0000-4000-8000-000000000016',
    date: '2026-11-11',
    description: 'Grab',
    category: 'Transportation',
    amount: 154.0,
    createdAt: 1794398400000,
    userId: 'usr-admin-1',
    order: 16,
  },
  {
    id: '00000000-0000-4000-8000-000000000017',
    date: '2026-11-11',
    description: 'Photocard (Yuna)',
    category: 'Shopping',
    amount: 160.0,
    createdAt: 1794402000000,
    userId: 'usr-admin-1',
    order: 17,
  },
  {
    id: '00000000-0000-4000-8000-000000000018',
    date: '2026-11-11',
    description: 'Lunch',
    category: 'Food',
    amount: 346.48,
    createdAt: 1794405600000,
    userId: 'usr-admin-1',
    order: 18,
  },
  {
    id: '00000000-0000-4000-8000-000000000019',
    date: '2026-11-11',
    description: 'Grab',
    category: 'Transportation',
    amount: 149.0,
    createdAt: 1794409200000,
    userId: 'usr-admin-1',
    order: 19,
  },
  {
    id: '00000000-0000-4000-8000-000000000020',
    date: '2026-11-11',
    description: 'Tricycle',
    category: 'Transportation',
    amount: 150.0,
    createdAt: 1794412800000,
    userId: 'usr-admin-1',
    order: 20,
  },
];

/**
 * Ensures floating-point precision rounding
 */
export function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/**
 * Standard Philippine Peso formatting: ₱X,XXX.XX
 */
export function formatCurrency(amount: number): string {
  const rounded = roundCurrency(amount);
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rounded);
}

/**
 * Compact currency formatting (e.g. ₱1.2k, ₱45k)
 */
export function formatCompactCurrency(amount: number): string {
  if (Math.abs(amount) < 1000) {
    return formatCurrency(amount);
  }
  const rounded = roundCurrency(amount);
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(rounded);
}

/**
 * Returns today's ISO date string (YYYY-MM-DD) based on local time.
 * Uses deterministic APP_START_DATE during SSR/prerender for Next.js 16 cacheComponents compatibility.
 */
export function getTodayDateString(): string {
  if (typeof window === 'undefined') {
    return APP_START_DATE;
  }
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats YYYY-MM-DD to a human readable string like "Nov 11, 2026"
 */
export function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Formats a date relative to today (e.g. "Today", "Yesterday", or "Wed, Nov 11")
 */
export function formatRelativeDate(dateStr: string): { label: string; subLabel: string } {
  const today = getTodayDateString();
  const [ty, tm, td] = today.split('-').map(Number);
  const todayDate = new Date(ty, tm - 1, td);

  const [y, m, d] = dateStr.split('-').map(Number);
  const targetDate = new Date(y, m - 1, d);

  const diffTime = todayDate.getTime() - targetDate.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  const dayOfWeek = targetDate.toLocaleDateString('en-US', { weekday: 'short' });
  const formatted = targetDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  if (diffDays === 0) {
    return { label: 'Today', subLabel: `${dayOfWeek}, ${formatted}` };
  } else if (diffDays === 1) {
    return { label: 'Yesterday', subLabel: `${dayOfWeek}, ${formatted}` };
  } else {
    return { label: `${dayOfWeek}, ${targetDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`, subLabel: String(y) };
  }
}

/**
 * Gets the month key (YYYY-MM) from an ISO date string
 */
export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

/**
 * Returns formatted month label e.g. "November 2026"
 */
export function formatMonthKey(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

/**
 * Returns formatted short month label e.g. "Jan 2027"
 */
export function formatShortMonthKey(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

/**
 * Returns the number of days in a given month (YYYY-MM)
 */
export function getDaysInMonth(monthKey: string): number {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

export interface CustomWeekDefinition {
  weekIndex: number;
  label: string;
  startDate: string;
  endDate: string;
  dateRange: string;
  monthGroup: string;
}

export const CUSTOM_WEEKS_SCHEDULE: CustomWeekDefinition[] = [
  // November 2026 Weeks (Nov 1 – Nov 29)
  {
    weekIndex: 1,
    label: 'Week 1',
    startDate: '2026-11-01',
    endDate: '2026-11-01',
    dateRange: 'Nov 1 (Sun)',
    monthGroup: '2026-11',
  },
  {
    weekIndex: 2,
    label: 'Week 2',
    startDate: '2026-11-02',
    endDate: '2026-11-08',
    dateRange: 'Nov 2 – Nov 8',
    monthGroup: '2026-11',
  },
  {
    weekIndex: 3,
    label: 'Week 3',
    startDate: '2026-11-09',
    endDate: '2026-11-15',
    dateRange: 'Nov 9 – Nov 15',
    monthGroup: '2026-11',
  },
  {
    weekIndex: 4,
    label: 'Week 4',
    startDate: '2026-11-16',
    endDate: '2026-11-22',
    dateRange: 'Nov 16 – Nov 22',
    monthGroup: '2026-11',
  },
  {
    weekIndex: 5,
    label: 'Week 5',
    startDate: '2026-11-23',
    endDate: '2026-11-29',
    dateRange: 'Nov 23 – Nov 29',
    monthGroup: '2026-11',
  },
  // December / College Term Weeks (Nov 30 – Dec 31)
  {
    weekIndex: 6,
    label: 'Week 6 / 11 (College)',
    startDate: '2026-11-30',
    endDate: '2026-12-05',
    dateRange: 'Nov 30 – Dec 5',
    monthGroup: '2026-12',
  },
  {
    weekIndex: 7,
    label: 'Week 7 (College)',
    startDate: '2026-12-06',
    endDate: '2026-12-12',
    dateRange: 'Dec 6 – Dec 12',
    monthGroup: '2026-12',
  },
  {
    weekIndex: 8,
    label: 'Week 8 (College)',
    startDate: '2026-12-13',
    endDate: '2026-12-19',
    dateRange: 'Dec 13 – Dec 19',
    monthGroup: '2026-12',
  },
  {
    weekIndex: 9,
    label: 'Week 9 (College)',
    startDate: '2026-12-20',
    endDate: '2026-12-26',
    dateRange: 'Dec 20 – Dec 26',
    monthGroup: '2026-12',
  },
  {
    weekIndex: 10,
    label: 'Week 10 (College)',
    startDate: '2026-12-27',
    endDate: '2026-12-31',
    dateRange: 'Dec 27 – Dec 31',
    monthGroup: '2026-12',
  },
];

/**
 * Finds the week definition for a given ISO date (YYYY-MM-DD).
 * - Uses exact custom schedule for Nov 2026 & Dec 2026 (College Term)
 * - Automatically computes Monday–Sunday calendar weeks clipped to month boundaries for Jan 2027+
 */
export function getCustomWeekForDate(dateStr: string): CustomWeekDefinition | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return undefined;

  const customMatch = CUSTOM_WEEKS_SCHEDULE.find(
    (w) => dateStr >= w.startDate && dateStr <= w.endDate
  );
  if (customMatch) {
    return customMatch;
  }

  const monthKey = dateStr.slice(0, 7);
  const monthWeeks = getMonthWeeks(monthKey);
  const matched = monthWeeks.find((w) => dateStr >= w.startDate && dateStr <= w.endDate);
  if (!matched) return undefined;

  return {
    ...matched,
    monthGroup: monthKey,
  };
}

/**
 * Returns weekly intervals for a given month (YYYY-MM).
 * - November 2026 & December 2026: exact custom & College Term schedules
 * - January 2027 onward: clean Monday–Sunday calendar weeks clipped to month boundaries
 */
export function getMonthWeeks(monthKey: string): {
  weekIndex: number;
  label: string;
  startDate: string;
  endDate: string;
  dateRange: string;
}[] {
  if (monthKey === '2026-11' || monthKey === '2026-12') {
    return CUSTOM_WEEKS_SCHEDULE.filter((w) => w.monthGroup === monthKey).map((w) => ({
      weekIndex: w.weekIndex,
      label: w.label,
      startDate: w.startDate,
      endDate: w.endDate,
      dateRange: w.dateRange,
    }));
  }

  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return [];
  const totalDays = new Date(year, month, 0).getDate();
  const weeks = [];

  let currentStart = 1;
  let weekIndex = 1;

  while (currentStart <= totalDays) {
    const startDateObj = new Date(year, month - 1, currentStart);
    const dayOfWeek = startDateObj.getDay();
    const daysUntilSunday = (7 - dayOfWeek) % 7;
    const currentEnd = Math.min(currentStart + daysUntilSunday, totalDays);

    const startStr = `${year}-${String(month).padStart(2, '0')}-${String(currentStart).padStart(2, '0')}`;
    const endStr = `${year}-${String(month).padStart(2, '0')}-${String(currentEnd).padStart(2, '0')}`;

    const startObj = new Date(year, month - 1, currentStart);
    const endObj = new Date(year, month - 1, currentEnd);

    const startMonth = startObj.toLocaleDateString('en-US', { month: 'short' });
    const endMonth = endObj.toLocaleDateString('en-US', { month: 'short' });

    const dateRange =
      currentStart === currentEnd
        ? `${startMonth} ${currentStart} (${startObj.toLocaleDateString('en-US', { weekday: 'short' })})`
        : `${startMonth} ${currentStart} – ${endMonth} ${currentEnd}`;

    weeks.push({
      weekIndex,
      label: `Week ${weekIndex}`,
      startDate: startStr,
      endDate: endStr,
      dateRange,
    });

    currentStart = currentEnd + 1;
    weekIndex++;
  }

  return weeks;
}

/**
 * Aggregates all expenses for a specified month
 */
export function calculateMonthSummary(
  expenses: Expense[],
  monthKey: string,
  referenceToday?: string
): MonthSummary {
  const monthExpenses = expenses.filter((e) => e.date.startsWith(monthKey));
  const todayStr = referenceToday || getTodayDateString();

  // Monthly total
  let totalRaw = 0;
  let todayTotalRaw = 0;
  const activeDaysSet = new Set<string>();
  const categoryTotals: Record<Category, { total: number; count: number }> = {
    Food: { total: 0, count: 0 },
    Transportation: { total: 0, count: 0 },
    Shopping: { total: 0, count: 0 },
    Entertainment: { total: 0, count: 0 },
    Utilities: { total: 0, count: 0 },
    Other: { total: 0, count: 0 },
  };

  // Today's Spend computed across all expenses so it stays accurate regardless of viewed month
  for (const exp of expenses) {
    if (exp.date === todayStr) {
      todayTotalRaw += exp.amount;
    }
  }

  for (const exp of monthExpenses) {
    totalRaw += exp.amount;
    activeDaysSet.add(exp.date);

    if (categoryTotals[exp.category]) {
      categoryTotals[exp.category].total += exp.amount;
      categoryTotals[exp.category].count += 1;
    }
  }

  const total = roundCurrency(totalRaw);
  const todayTotal = roundCurrency(todayTotalRaw);
  const activeDaysCount = activeDaysSet.size;

  // Days elapsed in the month
  const totalDaysInMonth = getDaysInMonth(monthKey);
  const currentMonthKey = getMonthKey(todayStr);

  let daysElapsed = totalDaysInMonth;
  if (monthKey === currentMonthKey) {
    const todayDay = parseInt(todayStr.split('-')[2], 10);
    daysElapsed = Math.min(todayDay, totalDaysInMonth);
  } else if (monthKey > currentMonthKey) {
    daysElapsed = 0;
  }

  // Average Daily Spend: Total spent in active month / number of days with logged transactions
  // Fallback to days elapsed if no transactions
  const divisor = activeDaysCount > 0 ? activeDaysCount : Math.max(1, daysElapsed);
  const dailyAverage = roundCurrency(total / divisor);

  // Weekly subtotals calculation — filters across ALL expenses so cross-month weeks
  // like Week 6 / 11 (College) (2026-11-30 to 2026-12-05) aggregate accurately.
  const calendarWeeks = getMonthWeeks(monthKey);
  const weeklySubtotals: WeeklySubtotal[] = calendarWeeks.map((w) => {
    const weekExpenses = expenses.filter(
      (e) => e.date >= w.startDate && e.date <= w.endDate
    );
    const weekSum = weekExpenses.reduce((acc, curr) => acc + curr.amount, 0);
    const roundedWeekTotal = roundCurrency(weekSum);
    const percentage = total > 0 ? Math.min(100, roundCurrency((roundedWeekTotal / total) * 100)) : 0;

    return {
      weekIndex: w.weekIndex,
      label: w.label,
      dateRange: w.dateRange,
      startDate: w.startDate,
      endDate: w.endDate,
      total: roundedWeekTotal,
      count: weekExpenses.length,
      percentageOfMonthly: percentage,
    };
  });

  // Category breakdown
  const categoryBreakdown: CategorySummary[] = CATEGORIES.map((cat) => {
    const info = categoryTotals[cat];
    const catTotal = roundCurrency(info.total);
    const percentage = total > 0 ? roundCurrency((catTotal / total) * 100) : 0;
    return {
      category: cat,
      total: catTotal,
      count: info.count,
      percentage,
    };
  }).sort((a, b) => b.total - a.total);

  const isFuture = monthKey > currentMonthKey;
  const isLocked = isFuture || monthKey < APP_START_MONTH;

  return {
    monthKey,
    label: formatMonthKey(monthKey),
    total,
    todayTotal,
    dailyAverage,
    activeDaysCount,
    daysElapsed,
    totalDaysInMonth,
    weeklySubtotals,
    categoryBreakdown,
    expenseCount: monthExpenses.length,
    isLocked,
    isFuture,
  };
}

/**
 * Exports expenses to CSV format: Date,Description,Category,Amount
 */
export function exportToCSV(expenses: Expense[]): void {
  const headers = ['Date', 'Description', 'Category', 'Amount'];
  const rows = expenses.map((exp) => {
    // Escape quotes in description
    const safeDesc = `"${exp.description.replace(/"/g, '""')}"`;
    return [exp.date, safeDesc, exp.category, roundCurrency(exp.amount).toFixed(2)].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `tracker_expenses_${getTodayDateString()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports full data as JSON backup
 */
export function exportToJSON(expenses: Expense[]): void {
  const jsonContent = JSON.stringify(expenses, null, 2);
  const blob = new Blob([jsonContent], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `tracker_backup_${getTodayDateString()}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Parses CSV file text into Expense array
 */
export function parseCSV(csvText: string): Expense[] {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) {
    throw new Error('CSV file has no data rows.');
  }

  // Parse header
  const headerLine = lines[0].toLowerCase();
  const isHeaderValid =
    headerLine.includes('date') &&
    headerLine.includes('description') &&
    headerLine.includes('category') &&
    headerLine.includes('amount');

  if (!isHeaderValid) {
    throw new Error('CSV must have headers: Date, Description, Category, Amount');
  }

  const results: Expense[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    // Simple regex parser for CSV row with quotes
    const regex = /(?:^|,)(?:"([^"]*(?:""[^"]*)*)"|([^,]*))/g;
    const tokens: string[] = [];
    let match;
    while ((match = regex.exec(line)) !== null) {
      const val = match[1] !== undefined ? match[1].replace(/""/g, '"') : match[2];
      tokens.push(val.trim());
    }

    if (tokens.length >= 4) {
      const date = tokens[0];
      const description = tokens[1];
      let category = tokens[2] as Category;
      const amountStr = tokens[3].replace(/[₱,$\s]/g, '');
      const amount = parseFloat(amountStr);

      const todayISO = getClientTodayDateISO();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < APP_START_DATE || date > todayISO) {
        continue; // skip invalid or out-of-period date
      }

      if (!CATEGORIES.includes(category)) {
        category = 'Other';
      }

      if (isNaN(amount) || amount <= 0) {
        continue; // skip invalid amount
      }

      results.push({
        id: generateUUID(),
        date,
        description: description || 'Imported Expense',
        category,
        amount: roundCurrency(amount),
        createdAt: Date.now(),
      });
    }
  }

  if (results.length === 0) {
    throw new Error('No valid expense entries could be parsed from the CSV file.');
  }

  return results;
}

/**
 * Parses and validates JSON backup file
 */
export function parseJSON(jsonText: string): Expense[] {
  const data = JSON.parse(jsonText);
  if (!Array.isArray(data)) {
    throw new Error('Invalid JSON: expected an array of expenses.');
  }

  const todayISO = getClientTodayDateISO();
  const validExpenses: Expense[] = [];
  for (const item of data) {
    if (
      item &&
      typeof item.description === 'string' &&
      typeof item.date === 'string' &&
      item.date >= APP_START_DATE &&
      item.date <= todayISO &&
      typeof item.amount === 'number' &&
      item.amount > 0
    ) {
      const cat = CATEGORIES.includes(item.category) ? item.category : 'Other';
      const validId =
        typeof item.id === 'string' && item.id.length === 36 ? item.id : generateUUID();
      validExpenses.push({
        id: validId,
        date: item.date,
        description: item.description,
        category: cat,
        amount: roundCurrency(item.amount),
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      });
    }
  }

  if (validExpenses.length === 0) {
    throw new Error('No valid expenses found in JSON.');
  }

  return validExpenses;
}

/**
 * LocalStorage management
 */
export const STORAGE_KEY = 'money_tracker_expenses_v3';
export const PRESETS_STORAGE_KEY = 'money_tracker_presets_v3';

export function loadStoredExpenses(): Expense[] {
  if (typeof window === 'undefined') return INITIAL_MOCK_DATA;
  try {
    // Clear out any old versions to ensure exact Google Sheets ledger order is loaded
    localStorage.removeItem('tracker_expenses_v1');
    localStorage.removeItem('money_tracker_expenses_v2');
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_MOCK_DATA));
      return INITIAL_MOCK_DATA;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    // If empty array or corrupted, seed with initial mock data
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_MOCK_DATA));
    return INITIAL_MOCK_DATA;
  } catch (err) {
    console.warn('LocalStorage error, using fallback mock data:', err);
    return INITIAL_MOCK_DATA;
  }
}

export function saveStoredExpenses(expenses: Expense[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  } catch (err) {
    console.error('Failed to save expenses to localStorage:', err);
  }
}
