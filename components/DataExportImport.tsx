'use client';

import React, { useRef, useState } from 'react';
import { Expense } from '@/lib/types';
import {
  exportToCSV,
  exportToJSON,
  parseCSV,
  parseJSON,
  formatCurrency,
} from '@/lib/utils';
import { useAuth } from '@/lib/permissions';
import {
  Download,
  Upload,
  FileSpreadsheet,
  FileCode,
  RotateCcw,
  Trash2,
  X,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';

interface DataExportImportProps {
  expenses: Expense[];
  onImportExpenses: (expenses: Expense[], mode: 'merge' | 'replace') => void;
  onResetToDemo: () => void;
  onClearAll: () => void;
  onToast: (message: string) => void;
}

export default function DataExportImport({
  expenses,
  onImportExpenses,
  onResetToDemo,
  onClearAll,
  onToast,
}: DataExportImportProps) {
  const { canResetData } = useAuth();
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        let parsed: Expense[] = [];

        if (file.name.endsWith('.csv')) {
          parsed = parseCSV(text);
        } else if (file.name.endsWith('.json')) {
          parsed = parseJSON(text);
        } else {
          throw new Error('Please upload a .csv or .json file.');
        }

        const totalAmount = parsed.reduce((sum, item) => sum + item.amount, 0);
        setImportPreview({
          items: parsed,
          fileName: file.name,
          totalAmount,
        });
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to parse file.');
      }
    };

    reader.onerror = () => {
      setErrorMessage('Failed to read file from disk.');
    };

    reader.readAsText(file);
    e.target.value = '';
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

  return (
    <div className="bento-card rounded-2xl p-4 space-y-3">
      {/* Compact Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Download className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
            Backup &amp; Portability
          </h3>
        </div>
        <button
          type="button"
          onClick={handlePromptClear}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
          <span>Clear All</span>
        </button>
      </div>

      {/* Lightweight Pill Buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            exportToCSV(expenses);
            onToast('Exported expenses to CSV');
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200/80 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>CSV</span>
        </button>

        <button
          type="button"
          onClick={() => {
            exportToJSON(expenses);
            onToast('Exported backup JSON');
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200/80 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
        >
          <FileCode className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
          <span>JSON</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setErrorMessage(null);
            setImportPreview(null);
            fileInputRef.current?.click();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200/80 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
          <span>Import</span>
        </button>

        <button
          type="button"
          onClick={handlePromptReset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200/80 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-zinc-300 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          <span>Sample Data</span>
        </button>
      </div>

      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".csv,.json,text/csv,application/json"
        className="hidden"
      />

      {/* Error Message */}
      {errorMessage && (
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-500 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm animate-fade-slide-in"
        >
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/10 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                  Confirm Data Import
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-600 dark:text-zinc-300">
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-white/5">
                <span className="text-slate-500">File Name:</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100 truncate max-w-[200px]">
                  {importPreview.fileName}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-white/5">
                <span className="text-slate-500">Valid Expenses:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">
                  {importPreview.items.length} items
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Total Sum:</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(importPreview.totalAmount)}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="text-xs font-bold text-slate-600 dark:text-zinc-400 block">
                Import Action
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`p-3 rounded-2xl border text-left text-xs transition-all cursor-pointer ${
                    importMode === 'merge'
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-zinc-800 dark:border-zinc-600'
                      : 'bg-slate-50 dark:bg-zinc-950/60 border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  <div className="font-bold">Merge Data</div>
                  <div className="text-[10px] opacity-75">Add to existing list</div>
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`p-3 rounded-2xl border text-left text-xs transition-all cursor-pointer ${
                    importMode === 'replace'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-slate-50 dark:bg-zinc-950/60 border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  <div className="font-bold">Replace All</div>
                  <div className="text-[10px] opacity-75">Overwrite current data</div>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="w-1/2 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyImport}
                className="w-1/2 py-2.5 rounded-xl text-xs font-bold cta-accent-btn text-white cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm animate-fade-slide-in"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/10 p-6 shadow-2xl space-y-4 text-center">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                Reset to November 2026 Sample Data?
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                This restores the 20 official November 2026 transactions from your Google Sheet ledger. Custom entries will be overwritten.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="w-1/2 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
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
                className="w-1/2 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white transition-colors shadow-xs cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm animate-fade-slide-in"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/10 p-6 shadow-2xl space-y-4 text-center">
            <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                Erase All Transactions?
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                This permanently deletes all expense records from Supabase cloud. You cannot undo this action.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="w-1/2 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setShowClearConfirm(false);
                }}
                className="w-1/2 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors shadow-xs cursor-pointer"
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
