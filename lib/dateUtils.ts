/**
 * Date utilities for local/Manila date sync, future date locking,
 * midnight rollover detection, dynamic month ranges, and period immutability.
 *
 * Strict Application Boundaries:
 * - Begins: November 1, 2026 (2026-11-01)
 * - Active Rule: 2026-11-01 <= date <= todayISO (auto-unlocks new days & months at midnight)
 * - Strictly Locked: Dates before Nov 1, 2026 and future dates beyond today
 */

export const APP_START_DATE = '2026-11-01';
export const APP_START_MONTH = '2026-11';
export const TIME_FEATURE_START_DATE = '2026-11-01';
export const APP_TIMEZONE = 'Asia/Manila';

/**
 * Returns a date formatted as YYYY-MM-DD in Asia/Manila timezone.
 */
export function getManilaDateISO(referenceDate: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: APP_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(referenceDate);

    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;

    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback below
  }

  // Fallback: compute UTC+8 directly
  const utcPlus8 = new Date(referenceDate.getTime() + 8 * 60 * 60 * 1000);
  const y = utcPlus8.getUTCFullYear();
  const m = String(utcPlus8.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utcPlus8.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Shifts an ISO date string (YYYY-MM-DD) by a whole number of calendar days using UTC math.
 */
export function shiftDateISO(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const sy = shifted.getUTCFullYear();
  const sm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const sd = String(shifted.getUTCDate()).padStart(2, '0');
  return `${sy}-${sm}-${sd}`;
}

/**
 * Returns yesterday's completed calendar date (YYYY-MM-DD) in Asia/Manila timezone.
 */
export function getManilaYesterdayDateISO(referenceDate: Date = new Date()): string {
  const todayManila = getManilaDateISO(referenceDate);
  return shiftDateISO(todayManila, -1);
}

/**
 * Returns the inclusive number of calendar days between startISO and endISO (0 if endISO < startISO).
 */
export function countDaysInclusive(startISO: string, endISO: string): number {
  if (!startISO || !endISO || endISO < startISO) return 0;
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.floor((endMs - startMs) / 86_400_000) + 1;
}

/**
 * Generates an ordered array of YYYY-MM month keys from startMonth through endMonth (inclusive).
 */
export function getMonthsInRange(startMonth: string, endMonth: string): string[] {
  if (!startMonth || !endMonth || endMonth < startMonth) {
    return [];
  }
  const [startY, startM] = startMonth.split('-').map(Number);
  const [endY, endM] = endMonth.split('-').map(Number);
  const months: string[] = [];

  let y = startY;
  let m = startM;
  while (y < endY || (y === endY && m <= endM)) {
    months.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return months;
}

/**
 * Returns client's current local date in ISO format (YYYY-MM-DD).
 * Returns deterministic APP_START_DATE during SSR/prerender (required by Next.js 16 cacheComponents);
 * immediately resolves to real-world local date in the browser.
 */
export function getClientTodayDateISO(): string {
  if (typeof window === 'undefined') {
    return APP_START_DATE;
  }
  try {
    const local = new Date().toLocaleDateString('en-CA');
    if (/^\d{4}-\d{2}-\d{2}$/.test(local)) {
      return local;
    }
  } catch {
    // Fallback below
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the maximum selectable/editable date:
 * dynamically equals todayISO (unlocks every new day & month automatically at midnight).
 */
export function getEffectiveMaxDate(referenceToday?: string): string {
  return referenceToday || getClientTodayDateISO();
}

/**
 * Returns current client time in HH:MM format (24-hour).
 */
export function getCurrentTimeHHMM(): string {
  if (typeof window === 'undefined') {
    return '12:00';
  }
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Formats HH:MM into a human-readable 12-hour string (e.g. "2:30 PM").
 */
export function formatTimeDisplay(timeStr?: string, timestamp?: number): string {
  if (timeStr && /^\d{2}:\d{2}$/.test(timeStr)) {
    const [h, m] = timeStr.split(':').map(Number);
    const period = h >= 12 ? 'PM' : 'AM';
    const displayHour = h % 12 || 12;
    return `${displayHour}:${String(m).padStart(2, '0')} ${period}`;
  }
  if (timestamp) {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return '';
}

/**
 * Determines whether the timing feature is active.
 * Enabled for all valid dates from November 1, 2026 onward.
 */
export function isTimeFeatureEnabled(dateStr: string): boolean {
  return dateStr >= APP_START_DATE;
}

/**
 * Checks if a given date string is in the future relative to today.
 */
export function isFutureDate(dateStr: string, referenceToday?: string): boolean {
  const today = referenceToday || getClientTodayDateISO();
  return dateStr > today;
}

/**
 * Checks whether an entire month period (YYYY-MM) is locked.
 * - October 2026 and earlier are outside the valid scope (Effective Nov 1, 2026)
 * - Future months beyond the current real-world month remain strictly locked
 */
export function isPeriodLocked(monthKey: string, currentMonthKey?: string): boolean {
  if (monthKey < APP_START_MONTH) return true;
  const current = currentMonthKey || getClientTodayDateISO().slice(0, 7);
  return monthKey > current;
}

/**
 * Determines whether a record is editable based on date rules:
 * - Must satisfy 2026-11-01 <= date <= todayISO
 */
export function isRecordEditable(dateString: string, maxDate?: string): boolean {
  if (dateString < APP_START_DATE) {
    return false;
  }
  const effectiveMax = getEffectiveMaxDate(maxDate);
  if (dateString > effectiveMax) {
    return false;
  }
  const monthKey = dateString.slice(0, 7);
  if (isPeriodLocked(monthKey, effectiveMax.slice(0, 7))) {
    return false;
  }
  return true;
}

/**
 * Calculates milliseconds remaining until upcoming midnight.
 */
export function getMillisecondsUntilMidnight(): number {
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    1,
    0
  );
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
}
