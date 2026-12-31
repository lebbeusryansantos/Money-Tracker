import { Category, Expense } from '@/lib/types';
import {
  CATEGORIES,
  formatDate,
  formatMonthKey,
  formatShortMonthKey,
  getCustomWeekForDate,
  getMonthWeeks,
  getTodayDateString,
  roundCurrency,
} from '@/lib/utils';
import {
  APP_START_DATE,
  APP_START_MONTH,
  formatTimeDisplay,
  getClientTodayDateISO,
  getMonthsInRange,
} from '@/lib/dateUtils';
import { generateUUID } from '@/lib/types';

export type ExportScope = 'all' | 'month';

export interface DailyTotalRow {
  date: string;
  dayOfWeek: string;
  weekLabel: string;
  count: number;
  total: number;
}

export interface WeeklyTotalRow {
  weekIndex: number;
  label: string;
  dateRange: string;
  startDate: string;
  endDate: string;
  count: number;
  total: number;
}

export interface ReportDataset {
  scope: ExportScope;
  scopeLabel: string;
  dateRangeLabel: string;
  generatedAt: string;
  transactions: Expense[];
  dailyTotals: DailyTotalRow[];
  weeklyTotals: WeeklyTotalRow[];
  grandTotal: number;
  totalTransactions: number;
  activeDays: number;
  topCategory: { category: Category; total: number; percentage: number } | null;
}

/**
 * Formats currency safely for PDF default fonts (avoids raw ₱ glyph issues):
 * e.g. "PHP 1,234.50"
 */
export function formatPdfCurrency(amount: number): string {
  const rounded = roundCurrency(amount);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rounded);
  return `PHP ${formatted}`;
}

function getDayOfWeekName(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('en-US', { weekday: 'short' });
}

function getExportTimeString(exp: Expense): string {
  if (exp.time) {
    return formatTimeDisplay(exp.time);
  }
  if (exp.date >= '2026-11-12' && exp.createdAt) {
    return formatTimeDisplay(undefined, exp.createdAt);
  }
  return '—';
}

function sortChronologically(list: Expense[]): Expense[] {
  return [...list].sort((a, b) => {
    const dateDiff = a.date.localeCompare(b.date);
    if (dateDiff !== 0) return dateDiff;
    if (a.date <= '2026-11-11' && a.order !== undefined && b.order !== undefined) {
      return a.order - b.order;
    }
    if (a.time && b.time && a.time !== b.time) {
      return a.time.localeCompare(b.time);
    }
    return a.createdAt - b.createdAt;
  });
}

/**
 * Builds the unified report dataset (Transactions, Daily Totals, Weekly Totals, Summary)
 * for both PDF and Excel exports.
 */
export function buildReportDataset(
  allExpenses: Expense[],
  scope: ExportScope,
  selectedMonth: string
): ReportDataset {
  const todayISO = getClientTodayDateISO();
  const validAll = allExpenses.filter(
    (e) => e.date >= APP_START_DATE && e.date <= todayISO
  );

  const scopedRaw =
    scope === 'all'
      ? validAll
      : validAll.filter((e) => e.date.startsWith(selectedMonth));

  const transactions = sortChronologically(scopedRaw);
  const grandTotal = roundCurrency(transactions.reduce((sum, e) => sum + e.amount, 0));

  // Daily Totals (chronological)
  const dayMap = new Map<string, Expense[]>();
  for (const exp of transactions) {
    const arr = dayMap.get(exp.date);
    if (arr) {
      arr.push(exp);
    } else {
      dayMap.set(exp.date, [exp]);
    }
  }

  const dailyTotals: DailyTotalRow[] = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => {
      const week = getCustomWeekForDate(date);
      return {
        date,
        dayOfWeek: getDayOfWeekName(date),
        weekLabel: week ? week.label : '—',
        count: items.length,
        total: roundCurrency(items.reduce((s, i) => s + i.amount, 0)),
      };
    });

  // Weekly Totals: exact custom/College schedule for Nov–Dec 2026, dynamic Mon–Sun weeks for 2027+
  const currentMonthKey = todayISO.slice(0, 7);
  const endMonthKey = currentMonthKey >= APP_START_MONTH ? currentMonthKey : APP_START_MONTH;
  const targetMonths =
    scope === 'all' ? getMonthsInRange(APP_START_MONTH, endMonthKey) : [selectedMonth];

  const targetWeeks = targetMonths.flatMap((monthKey) => {
    const weeks = getMonthWeeks(monthKey);
    const isDynamic2027Plus = monthKey >= '2027-01';
    const shortMonth = isDynamic2027Plus ? formatShortMonthKey(monthKey) : '';
    return weeks.map((w) => ({
      ...w,
      label: scope === 'all' && isDynamic2027Plus ? `${shortMonth} · ${w.label}` : w.label,
    }));
  });

  const weeklyTotals: WeeklyTotalRow[] = targetWeeks.map((w, idx) => {
    const weekItems = validAll.filter(
      (e) => e.date >= w.startDate && e.date <= w.endDate
    );
    return {
      weekIndex: idx + 1,
      label: w.label,
      dateRange: w.dateRange,
      startDate: w.startDate,
      endDate: w.endDate,
      count: weekItems.length,
      total: roundCurrency(weekItems.reduce((s, i) => s + i.amount, 0)),
    };
  });

  // Top Category calculation
  const catTotals = new Map<Category, number>();
  for (const exp of transactions) {
    catTotals.set(exp.category, (catTotals.get(exp.category) ?? 0) + exp.amount);
  }
  let topCategory: ReportDataset['topCategory'] = null;
  for (const [cat, total] of catTotals.entries()) {
    const rounded = roundCurrency(total);
    if (!topCategory || rounded > topCategory.total) {
      topCategory = {
        category: cat,
        total: rounded,
        percentage: grandTotal > 0 ? roundCurrency((rounded / grandTotal) * 100) : 0,
      };
    }
  }

  const firstDate = transactions[0]?.date ?? APP_START_DATE;
  const lastDate = transactions[transactions.length - 1]?.date ?? getTodayDateString();
  const dateRangeLabel =
    transactions.length > 0
      ? `${formatDate(firstDate)} – ${formatDate(lastDate)}`
      : scope === 'month'
      ? formatMonthKey(selectedMonth)
      : 'Nov 1, 2026 – Present';

  const scopeLabel =
    scope === 'all'
      ? 'All Time (Since Nov 1, 2026)'
      : `${formatMonthKey(selectedMonth)} Only`;

  const generatedAt = new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  return {
    scope,
    scopeLabel,
    dateRangeLabel,
    generatedAt,
    transactions,
    dailyTotals,
    weeklyTotals,
    grandTotal,
    totalTransactions: transactions.length,
    activeDays: dailyTotals.length,
    topCategory,
  };
}

/**
 * Generates and downloads a 4-section PDF statement:
 * 1. Report Header & Summary
 * 2. Weekly Totals (Since Day 1)
 * 3. Daily Totals (Since Day 1)
 * 4. Itemized Ledger
 */
export async function exportToPDF(
  allExpenses: Expense[],
  scope: ExportScope = 'all',
  selectedMonth = getTodayDateString().slice(0, 7)
): Promise<void> {
  const report = buildReportDataset(allExpenses, scope, selectedMonth);

  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;

  // --- SECTION 1: REPORT HEADER & SUMMARY ---
  doc.setFillColor(0, 122, 255);
  doc.roundedRect(marginX, 34, pageWidth - marginX * 2, 74, 10, 10, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Money Tracker — Expense Statement', marginX + 18, 62);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Effective November 1, 2026', marginX + 18, 80);
  doc.text(
    `Scope: ${report.scopeLabel}   |   Range: ${report.dateRangeLabel}`,
    marginX + 18,
    95
  );

  doc.setFontSize(8.5);
  doc.text(`Generated: ${report.generatedAt}`, pageWidth - marginX - 18, 60, {
    align: 'right',
  });

  // Summary KPI Grid Table
  const topCatText = report.topCategory
    ? `${report.topCategory.category} (${formatPdfCurrency(report.topCategory.total)}, ${report.topCategory.percentage}%)`
    : 'N/A';

  autoTable(doc, {
    startY: 122,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    head: [['Grand Total', 'Transactions', 'Active Days', 'Top Category']],
    body: [
      [
        formatPdfCurrency(report.grandTotal),
        String(report.totalTransactions),
        String(report.activeDays),
        topCatText,
      ],
    ],
    headStyles: {
      fillColor: [242, 242, 247],
      textColor: [90, 96, 110],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      textColor: [29, 29, 31],
      fontStyle: 'bold',
      fontSize: 10,
      cellPadding: 8,
    },
  });

  // Helper to get last Y safely
  const getLastY = (): number => {
    const docWithAutoTable = doc as unknown as { lastAutoTable?: { finalY?: number } };
    return docWithAutoTable.lastAutoTable?.finalY ?? 180;
  };

  // --- SECTION 2: WEEKLY TOTALS (SINCE DAY 1) ---
  let cursorY = getLastY() + 24;
  doc.setTextColor(29, 29, 31);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(
    scope === 'all' ? 'Weekly Totals (Since Day 1)' : `Weekly Totals (${formatMonthKey(selectedMonth)})`,
    marginX,
    cursorY
  );

  const weeklySumTotal = roundCurrency(
    report.weeklyTotals.reduce((acc, w) => acc + w.total, 0)
  );
  const weeklySumCount = report.weeklyTotals.reduce((acc, w) => acc + w.count, 0);

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: marginX, right: marginX },
    head: [['Week', 'Date Range', 'Entries', 'Weekly Subtotal']],
    body: report.weeklyTotals.map((w) => [
      w.label,
      w.dateRange,
      String(w.count),
      formatPdfCurrency(w.total),
    ]),
    foot: [
      ['Total (Listed Weeks)', '', String(weeklySumCount), formatPdfCurrency(weeklySumTotal)],
    ],
    headStyles: {
      fillColor: [29, 29, 31],
      textColor: [255, 255, 255],
      fontSize: 9,
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [235, 243, 255],
      textColor: [0, 90, 210],
      fontStyle: 'bold',
      fontSize: 9.5,
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [29, 29, 31],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right', fontStyle: 'bold' },
    },
  });

  // --- SECTION 3: DAILY TOTALS (SINCE DAY 1) ---
  cursorY = getLastY() + 24;
  if (cursorY > doc.internal.pageSize.getHeight() - 120) {
    doc.addPage();
    cursorY = 48;
  }

  doc.setTextColor(29, 29, 31);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(
    scope === 'all' ? 'Daily Totals (Since Day 1)' : `Daily Totals (${formatMonthKey(selectedMonth)})`,
    marginX,
    cursorY
  );

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: marginX, right: marginX },
    head: [['Date', 'Day', 'Week', 'Entries', 'Daily Subtotal']],
    body: report.dailyTotals.map((d) => [
      d.date,
      d.dayOfWeek,
      d.weekLabel,
      String(d.count),
      formatPdfCurrency(d.total),
    ]),
    foot: [
      [
        'Grand Total',
        `${report.activeDays} days`,
        '',
        String(report.totalTransactions),
        formatPdfCurrency(report.grandTotal),
      ],
    ],
    headStyles: {
      fillColor: [29, 29, 31],
      textColor: [255, 255, 255],
      fontSize: 9,
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [235, 243, 255],
      textColor: [0, 90, 210],
      fontStyle: 'bold',
      fontSize: 9.5,
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [29, 29, 31],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
    },
  });

  // --- SECTION 4: ITEMIZED LEDGER ---
  cursorY = getLastY() + 24;
  if (cursorY > doc.internal.pageSize.getHeight() - 120) {
    doc.addPage();
    cursorY = 48;
  }

  doc.setTextColor(29, 29, 31);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Itemized Expense Ledger', marginX, cursorY);

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: marginX, right: marginX },
    head: [['Date', 'Time', 'Week', 'Category', 'Description', 'Amount']],
    body: report.transactions.map((exp) => {
      const week = getCustomWeekForDate(exp.date);
      return [
        exp.date,
        getExportTimeString(exp),
        week ? week.label.replace(/\s*\(College\)/i, '') : '—',
        exp.category,
        exp.description,
        formatPdfCurrency(exp.amount),
      ];
    }),
    foot: [
      [
        'Grand Total',
        '',
        '',
        '',
        `${report.totalTransactions} transactions`,
        formatPdfCurrency(report.grandTotal),
      ],
    ],
    headStyles: {
      fillColor: [0, 122, 255],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [29, 29, 31],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.5,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [29, 29, 31],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      5: { halign: 'right', fontStyle: 'bold' },
    },
  });

  // Page footer numbering
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(134, 134, 139);
    doc.text(
      `Money Tracker Statement · Effective Nov 1, 2026`,
      marginX,
      doc.internal.pageSize.getHeight() - 22
    );
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - marginX,
      doc.internal.pageSize.getHeight() - 22,
      { align: 'right' }
    );
  }

  const suffix = scope === 'month' ? `_${selectedMonth}` : '';
  doc.save(`MoneyTracker_Report${suffix}_${getTodayDateString()}.pdf`);
}

/**
 * Generates and downloads a multi-sheet Excel (.xlsx) workbook with 3 tabs:
 * 1. Transactions
 * 2. Daily Totals
 * 3. Weekly Totals
 */
export async function exportToExcel(
  allExpenses: Expense[],
  scope: ExportScope = 'all',
  selectedMonth = getTodayDateString().slice(0, 7)
): Promise<void> {
  const report = buildReportDataset(allExpenses, scope, selectedMonth);
  const XLSX = await import('xlsx');

  const wb = XLSX.utils.book_new();

  // Sheet 1: Transactions
  const txRows: (string | number)[][] = [
    ['Date', 'Time', 'Week', 'Category', 'Description', 'Amount (PHP)'],
    ...report.transactions.map((exp) => {
      const week = getCustomWeekForDate(exp.date);
      return [
        exp.date,
        getExportTimeString(exp),
        week ? week.label : '—',
        exp.category,
        exp.description,
        roundCurrency(exp.amount),
      ];
    }),
    ['Grand Total', '', '', '', `${report.totalTransactions} items`, report.grandTotal],
  ];
  const txSheet = XLSX.utils.aoa_to_sheet(txRows);
  txSheet['!cols'] = [
    { wch: 13 },
    { wch: 11 },
    { wch: 24 },
    { wch: 16 },
    { wch: 34 },
    { wch: 15 },
  ];
  XLSX.utils.book_append_sheet(wb, txSheet, 'Transactions');

  // Sheet 2: Daily Totals
  const dailyRows: (string | number)[][] = [
    ['Date', 'Day', 'Week', 'Entry Count', 'Daily Total (PHP)'],
    ...report.dailyTotals.map((d) => [
      d.date,
      d.dayOfWeek,
      d.weekLabel,
      d.count,
      d.total,
    ]),
    ['Grand Total', `${report.activeDays} days`, '', report.totalTransactions, report.grandTotal],
  ];
  const dailySheet = XLSX.utils.aoa_to_sheet(dailyRows);
  dailySheet['!cols'] = [
    { wch: 13 },
    { wch: 10 },
    { wch: 24 },
    { wch: 13 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, dailySheet, 'Daily Totals');

  // Sheet 3: Weekly Totals
  const weeklySumTotal = roundCurrency(
    report.weeklyTotals.reduce((acc, w) => acc + w.total, 0)
  );
  const weeklySumCount = report.weeklyTotals.reduce((acc, w) => acc + w.count, 0);
  const weeklyRows: (string | number)[][] = [
    ['Week', 'Date Range', 'Entry Count', 'Weekly Total (PHP)'],
    ...report.weeklyTotals.map((w) => [w.label, w.dateRange, w.count, w.total]),
    ['Grand Total', report.dateRangeLabel, weeklySumCount, weeklySumTotal],
  ];
  const weeklySheet = XLSX.utils.aoa_to_sheet(weeklyRows);
  weeklySheet['!cols'] = [
    { wch: 24 },
    { wch: 22 },
    { wch: 13 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, weeklySheet, 'Weekly Totals');

  const suffix = scope === 'month' ? `_${selectedMonth}` : '';
  XLSX.writeFile(wb, `MoneyTracker_Report${suffix}_${getTodayDateString()}.xlsx`);
}

/**
 * Normalizes an Excel date cell (ISO string, Date object, or Excel serial number) into YYYY-MM-DD
 */
function normalizeExcelDate(raw: unknown): string | null {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    return null;
  }

  if (typeof raw === 'number' && raw > 20000 && raw < 90000) {
    // Excel epoch (Dec 30, 1899)
    const utcDays = Math.floor(raw - 25569);
    const utcMs = utcDays * 86400 * 1000;
    const d = new Date(utcMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  if (raw instanceof Date && !isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return null;
}

/**
 * Normalizes a time cell (e.g. "10:35 PM", "22:35") into 24-hour "HH:MM" if valid
 */
function normalizeExcelTime(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '—' || trimmed === '-') return undefined;
  if (/^\d{2}:\d{2}$/.test(trimmed)) return trimmed;
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let hour = parseInt(match12[1], 10);
    const min = match12[2];
    const period = match12[3].toUpperCase();
    if (period === 'PM' && hour < 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${min}`;
  }
  return undefined;
}

/**
 * Parses an uploaded Excel (.xlsx) workbook's Transactions sheet (or first sheet) into validated Expense[]
 */
export async function parseExcel(buffer: ArrayBuffer): Promise<Expense[]> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buffer, { type: 'array' });

  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase() === 'transactions') ?? wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('Excel file contains no sheets.');
  }

  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  if (!rows || rows.length === 0) {
    throw new Error('Transactions sheet has no rows.');
  }

  const results: Expense[] = [];

  for (const row of rows) {
    const entries = Object.entries(row);
    const findVal = (keys: string[]) => {
      for (const [k, v] of entries) {
        const lower = k.toLowerCase().trim();
        if (keys.some((target) => lower === target || lower.startsWith(target))) {
          return v;
        }
      }
      return undefined;
    };

    const rawDate = findVal(['date']);
    const rawDesc = findVal(['description', 'desc', 'item']);
    const rawCat = findVal(['category', 'cat']);
    const rawAmt = findVal(['amount', 'amount (php)', 'cost', 'price']);
    const rawTime = findVal(['time']);

    // Skip Grand Total / summary footer rows
    if (typeof rawDate === 'string' && rawDate.toLowerCase().includes('total')) {
      continue;
    }

    const date = normalizeExcelDate(rawDate);
    const todayISO = getClientTodayDateISO();
    if (!date || date < APP_START_DATE || date > todayISO) {
      continue;
    }

    const parsedAmount =
      typeof rawAmt === 'number'
        ? rawAmt
        : parseFloat(String(rawAmt ?? '').replace(/[₱,$\s]|PHP/gi, ''));

    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      continue;
    }

    const descStr = String(rawDesc ?? '').trim();
    if (!descStr) continue;

    const catStr = String(rawCat ?? '').trim() as Category;
    const category: Category = CATEGORIES.includes(catStr) ? catStr : 'Other';

    results.push({
      id: generateUUID(),
      date,
      time: normalizeExcelTime(rawTime),
      description: descStr.slice(0, 60),
      category,
      amount: roundCurrency(parsedAmount),
      createdAt: Date.now(),
    });
  }

  if (results.length === 0) {
    throw new Error(
      'No valid expenses (dated Nov 1, 2026 – today) found in the Excel file.'
    );
  }

  return results;
}
