/**
 * Date utilities for local date sync, future date locking,
 * midnight rollover detection, and period immutability.
 *
 * Strict Application Boundaries:
 * - Begins: November 1, 2026 (2026-11-01)
 * - Active Months: November 2026 (2026-11) & December 2026 (2026-12)
 * - Maximum Allowed Date: min(todayISO, 2026-12-31)
 * - Strictly Locked: January 2027 onwards (2027-01) and any future dates beyond today
 */

export const APP_START_DATE = '2026-11-01';
export const APP_START_MONTH = '2026-11';
export const TIME_FEATURE_START_DATE = '2026-11-01';
export const LOCKED_JANUARY_2027_ONWARDS = '2027-01';
export const LOCKED_START_DATE = '2027-01-01';
export const MAX_ALLOWED_MONTH = '2026-12';
export const MAX_ALLOWED_DATE = '2026-12-31';

/**
 * Returns client's current local date in ISO format (YYYY-MM-DD).
 */
export function getClientTodayDateISO(): string {
  if (typeof window === 'undefined') {
    return '2026-12-03';
  }
  try {
    const local = new Date().toLocaleDateString('en-CA');
    return local;
  } catch {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

/**
 * Returns the maximum selectable/editable date:
 * min(referenceToday || todayISO, MAX_ALLOWED_DATE)
 */
export function getEffectiveMaxDate(referenceToday?: string): string {
  const today = referenceToday || getClientTodayDateISO();
  return today <= MAX_ALLOWED_DATE ? today : MAX_ALLOWED_DATE;
}

/**
 * Returns current client time in HH:MM format (24-hour)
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
 * Formats HH:MM into a human-readable 12-hour string (e.g. "2:30 PM")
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
 * Enabled for all valid dates from November 1, 2026 through December 31, 2026.
 */
export function isTimeFeatureEnabled(dateStr: string): boolean {
  return dateStr >= APP_START_DATE && !isJanuary2027Onwards(dateStr);
}

/**
 * Checks whether a month key (YYYY-MM) or date is January 2027 or later.
 * January 2027 onwards is strictly locked (read-only, no typing or edits).
 */
export function isJanuary2027Onwards(monthOrDate: string): boolean {
  const key = monthOrDate.slice(0, 7);
  return key >= LOCKED_JANUARY_2027_ONWARDS;
}

/**
 * Checks if a given date string is in the future relative to today
 * or falls within January 2027 onwards.
 */
export function isFutureDate(dateStr: string, referenceToday?: string): boolean {
  if (isJanuary2027Onwards(dateStr)) return true;
  const today = referenceToday || getClientTodayDateISO();
  return dateStr > today;
}

/**
 * Checks whether an entire month period (YYYY-MM) is locked.
 * - October 2026 and earlier are outside the valid scope (Effective Nov 1, 2026)
 * - January 2027 and future periods beyond current month are strictly locked and read-only.
 */
export function isPeriodLocked(monthKey: string, currentMonthKey?: string): boolean {
  if (monthKey < APP_START_MONTH) return true;
  if (isJanuary2027Onwards(monthKey)) return true;
  const current = currentMonthKey || getClientTodayDateISO().slice(0, 7);
  return monthKey > current;
}

/**
 * Determines whether a record is editable based on date rules:
 * - Must be on or after November 1, 2026
 * - January 2027 onwards is completely locked
 * - Records cannot have future dates beyond today
 */
export function isRecordEditable(dateString: string, maxDate?: string): boolean {
  if (dateString < APP_START_DATE) {
    return false;
  }
  if (isJanuary2027Onwards(dateString)) {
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
 * Calculates milliseconds remaining until upcoming midnight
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
