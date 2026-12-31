'use client';

import React, { useRef, useState } from 'react';
import { Expense } from '@/lib/types';
import {
  exportToJSON,
  parseCSV,
  parseJSON,
  formatCurrency,
  formatMonthKey,
  getTodayDateString,
} from '@/lib/utils';
import {
  exportToPDF,
  exportToExcel,
  parseExcel,
  ExportScope,
} from '@/lib/exportUtils';
import { useAuth } from '@/lib/permissions';
import {
  Download,
  Upload,
  FileSpreadsheet,
  FileText,
  FileCode,
  RotateCcw,
  Trash2,
  X,
  AlertCircle,
  AlertTriangle,
  Loader2,
} from 'lucide-react';

interface DataExportImportProps {
  expenses: Expense[];
  selectedMonth?: string;
  onImportExpenses: (expenses: Expense[], mode: 'merge' | 'replace') => void;
  onResetToDemo: () => void;
  onClearAll: () => void;
  onToast: (message: string) => void;
}

export default function DataExportImport({
  expenses,
  selectedMonth = getTodayDateString().slice(0, 7),
  onImportExpenses,
  onResetToDemo,
  onClearAll,
  onToast,
}: DataExportImportProps) {
  const { canResetData } = useAuth();
  const [exportScope, setExportScope] = useState<ExportScope>('all');
  const [exportingType, setExportingType] = useState<'pdf' | 'xlsx' | null>(null);
  const [importPreview, setImportPreview] = useState<{
    items: Expense[];
    fileName: string;
    totalAmount: number;
  } | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Accessible Confirmation Dialog states
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportPDF = async () => {
    setErrorMessage(null);
    setExportingType('pdf');
    try {
      await exportToPDF(expenses, exportScope, selectedMonth);
      onToast(
        exportScope === 'all'
          ? 'Exported All-Time PDF Statement (Daily & Weekly Totals)'
          : `Exported ${formatMonthKey(selectedMonth)} PDF Statement`
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to generate PDF report.');
    } finally {
      setExportingType(null);
    }
  };

  const handleExportExcel = async () => {
    setErrorMessage(null);
    setExportingType('xlsx');
    try {
      await exportToExcel(expenses, exportScope, selectedMonth);
      onToast(
        exportScope === 'all'
          ? 'Exported All-Time Excel Workbook (.xlsx)'
          : `Exported ${formatMonthKey(selectedMonth)} Excel Workbook (.xlsx)`
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to generate Excel workbook.');
    } finally {
      setExportingType(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    const lowerName = file.name.toLowerCase();

    try {
      let parsed: Expense[] = [];
      if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
        const buffer = await file.arrayBuffer();
        parsed = await parseExcel(buffer);
      } else if (lowerName.endsWith('.csv')) {
        const text = await file.text();
        parsed = parseCSV(text);
      } else if (lowerName.endsWith('.json')) {
        const text = await file.text();
        parsed = parseJSON(text);
      } else {
        throw new Error('Please upload an .xlsx, .json, or .csv file.');
      }

      const totalAmount = parsed.reduce((sum, item) => sum + item.amount, 0);
      setImportPreview({
        items: parsed,
        fileName: file.name,
        totalAmount,
      });
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to parse file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyImport = () => {
    if (!importPreview) return;
    onImportExpenses(importPreview.items, importMode);
    onToast(
      `Successfully ${importMode === 'merge' ? 'merged' : 'imported'} ${importPreview.items.length} expenses!`
    );
    setImportPreview(null);
  };

  const handlePromptReset = () => {
    if (!canResetData()) {
      onToast('Permission Denied: Only Admin role can reset system seed data.');
      return;
    }
    setShowResetConfirm(true);
  };

  const handlePromptClear = () => {
    if (!canResetData()) {
      onToast('Permission Denied: Only Admin role can wipe database.');
      return;
    }
    setShowClearConfirm(true);
  };

  const shortMonthLabel = formatMonthKey(selectedMonth).replace(/\s+\d{4}$/, '');

  return (
    <div className="ios-card rounded-[24px] p-5 sm:p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Download className="w-4 h-4" style={{ color: 'var(--ios-accent)' }} />
          <h3 className="text-[15px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Reports &amp; Portability
          </h3>
        </div>
        <button
          type="button"
          onClick={handlePromptClear}
          className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#6E7685] hover:text-[#FF3B30] dark:hover:text-[#FF453A] transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear All</span>
        </button>
      </div>

      {/* Export Scope Toggle (All Time Since Nov 1 vs Current Selected Month) */}
      <div className="ios-segment-track grid grid-cols-2 p-[3px] rounded-[12px]">
        <button
          type="button"
          onClick={() => setExportScope('all')}
          className={`py-1.5 px-2.5 rounded-[9px] text-[12px] font-semibold transition-all duration-200 cursor-pointer ${
            exportScope === 'all'
              ? 'bg-white dark:bg-[#636366] text-[#1D1D1F] dark:text-white shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
              : 'text-[#6E7685] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
          }`}
        >
          All Time (Nov 1+)
        </button>
        <button
          type="button"
          onClick={() => setExportScope('month')}
          className={`py-1.5 px-2.5 rounded-[9px] text-[12px] font-semibold transition-all duration-200 cursor-pointer ${
            exportScope === 'month'
              ? 'bg-white dark:bg-[#636366] text-[#1D1D1F] dark:text-white shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
              : 'text-[#6E7685] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
          }`}
        >
          {shortMonthLabel} Only
        </button>
      </div>

      {/* Primary Report Exports: PDF Statement & Multi-Sheet Excel */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={exportingType !== null}
          onClick={handleExportPDF}
          className="ios-subtle-interactive flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-[14px] text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] active:scale-[0.98] cursor-pointer disabled:opacity-60"
        >
          {exportingType === 'pdf' ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#FF3B30]" />
          ) : (
            <FileText className="w-4 h-4 text-[#FF3B30]" />
          )}
          <span>Export PDF</span>
        </button>

        <button
          type="button"
          disabled={exportingType !== null}
          onClick={handleExportExcel}
          className="ios-subtle-interactive flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-[14px] text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] active:scale-[0.98] cursor-pointer disabled:opacity-60"
        >
          {exportingType === 'xlsx' ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#34C759]" />
          ) : (
            <FileSpreadsheet className="w-4 h-4 text-[#34C759]" />
          )}
          <span>Export Excel</span>
        </button>
      </div>

      {/* Secondary Portability Actions: JSON, Import (.xlsx/.json/.csv), Sample Data */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            const scoped =
              exportScope === 'all'
                ? expenses
                : expenses.filter((e) => e.date.startsWith(selectedMonth));
            exportToJSON(scoped);
            onToast('Exported backup JSON');
          }}
          className="ios-subtle-interactive inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] active:scale-95 cursor-pointer"
        >
          <FileCode className="w-3.5 h-3.5 text-[#007AFF] dark:text-[#0A84FF]" />
          <span>JSON</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setErrorMessage(null);
            setImportPreview(null);
            fileInputRef.current?.click();
          }}
          className="ios-subtle-interactive inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] active:scale-95 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-[#AF52DE]" />
          <span>Import</span>
        </button>

        <button
          type="button"
          onClick={handlePromptReset}
          className="ios-subtle-interactive inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] active:scale-95 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#FF9500]" />
          <span>Sample Data</span>
        </button>
      </div>

      <p className="text-[11px] text-[#6E7685] dark:text-[#98989D] leading-relaxed">
        PDF &amp; Excel exports include itemized rows, Daily Totals, and Weekly Totals. Import accepts <span className="font-semibold">.xlsx</span>, <span className="font-semibold">.json</span>, and <span className="font-semibold">.csv</span>.
      </p>

      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".xlsx,.xls,.csv,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/json"
        className="hidden"
      />

      {/* Error Message */}
      {errorMessage && (
        <div className="flex items-center justify-between p-3 rounded-[14px] bg-[#FF3B30]/12 dark:bg-[#FF453A]/18 text-[12px] text-[#FF3B30] dark:text-[#FF453A] font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="hover:opacity-75 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Import Preview Modal */}
      {importPreview && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 dark:bg-black/70 backdrop-blur-md animate-fade-slide-in"
        >
          <div className="w-full max-w-md rounded-[24px] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl ring-1 ring-black/[0.06] dark:ring-white/[0.10] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.22)] space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#AF52DE]" />
                <h3 className="text-[15px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Confirm Data Import
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 text-[13px] text-[#6E7685] dark:text-[#98989D]">
              <div className="flex justify-between py-1.5 border-b border-black/[0.05] dark:border-white/[0.06]">
                <span>File Name</span>
                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate max-w-[200px]">
                  {importPreview.fileName}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-black/[0.05] dark:border-white/[0.06]">
                <span>Valid Expenses</span>
                <span className="font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {importPreview.items.length} items
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span>Total Sum</span>
                <span className="font-bold tabular-nums text-[#34C759]">
                  {formatCurrency(importPreview.totalAmount)}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="text-[12px] font-semibold text-[#6E7685] dark:text-[#98989D] block">
                Import Action
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`p-3 rounded-[14px] text-left text-[12px] transition-all cursor-pointer ${
                    importMode === 'merge'
                      ? 'bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]'
                      : 'ios-subtle text-[#6E7685] dark:text-[#98989D]'
                  }`}
                >
                  <div className="font-semibold">Merge Data</div>
                  <div className="text-[11px] opacity-75">Add to existing list</div>
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`p-3 rounded-[14px] text-left text-[12px] transition-all cursor-pointer ${
                    importMode === 'replace'
                      ? 'bg-[#FF3B30] text-white'
                      : 'ios-subtle text-[#6E7685] dark:text-[#98989D]'
                  }`}
                >
                  <div className="font-semibold">Replace All</div>
                  <div className="text-[11px] opacity-75">Overwrite current data</div>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="w-1/2 py-2.5 rounded-[12px] text-[13px] font-semibold ios-subtle-interactive text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyImport}
                className="w-1/2 py-2.5 rounded-[12px] text-[13px] font-semibold ios-cta-btn text-white active:scale-[0.98] cursor-pointer"
              >
                Apply Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accessible Confirmation Dialog for Resetting to Demo */}
      {showResetConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 dark:bg-black/70 backdrop-blur-md animate-fade-slide-in"
        >
          <div className="w-full max-w-sm rounded-[24px] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl ring-1 ring-black/[0.06] dark:ring-white/[0.10] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.22)] space-y-4 text-center">
            <div className="w-11 h-11 rounded-[14px] bg-[#FF9500]/14 dark:bg-[#FF9F0A]/18 text-[#FF9500] dark:text-[#FF9F0A] flex items-center justify-center mx-auto">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                Reset to Sample Data?
              </h3>
              <p className="text-[13px] text-[#6E7685] dark:text-[#98989D]">
                This restores the 20 official November 2026 transactions from your Google Sheet ledger. Custom entries will be overwritten.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="w-1/2 py-2.5 rounded-[12px] text-[14px] font-semibold ios-subtle-interactive text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetToDemo();
                  setShowResetConfirm(false);
                  onToast('Dataset reset to official Google Sheet ledger');
                }}
                className="w-1/2 py-2.5 rounded-[12px] text-[14px] font-semibold bg-[#FF9500] hover:bg-[#E08300] text-white transition-all active:scale-[0.98] cursor-pointer"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accessible Confirmation Dialog for Clearing All Data */}
      {showClearConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 dark:bg-black/70 backdrop-blur-md animate-fade-slide-in"
        >
          <div className="w-full max-w-sm rounded-[24px] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl ring-1 ring-black/[0.06] dark:ring-white/[0.10] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.22)] space-y-4 text-center">
            <div className="w-11 h-11 rounded-[14px] bg-[#FF3B30]/12 dark:bg-[#FF453A]/18 text-[#FF3B30] dark:text-[#FF453A] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                Erase All Transactions?
              </h3>
              <p className="text-[13px] text-[#6E7685] dark:text-[#98989D]">
                This permanently deletes all expense records from Supabase cloud. You cannot undo this action.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="w-1/2 py-2.5 rounded-[12px] text-[14px] font-semibold ios-subtle-interactive text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setShowClearConfirm(false);
                }}
                className="w-1/2 py-2.5 rounded-[12px] text-[14px] font-semibold bg-[#FF3B30] hover:bg-[#E02E24] text-white transition-all active:scale-[0.98] cursor-pointer"
              >
                Erase Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
