'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Category, Expense, PresetExpense } from '@/lib/types';
import {
  CATEGORIES,
  CATEGORY_CONFIG,
  DEFAULT_PRESETS,
  roundCurrency,
  PRESETS_STORAGE_KEY,
} from '@/lib/utils';
import {
  validateExpenseForm,
  blockInvalidAmountKeys,
  MAX_DESCRIPTION_LENGTH,
  MIN_DESCRIPTION_LENGTH,
  MAX_SINGLE_EXPENSE_AMOUNT,
} from '@/lib/validation';
import {
  getClientTodayDateISO,
  getEffectiveMaxDate,
  getMillisecondsUntilMidnight,
  getCurrentTimeHHMM,
  formatTimeDisplay,
  isJanuary2027Onwards,
  APP_START_DATE,
} from '@/lib/dateUtils';
import {
  Plus,
  PlusCircle,
  Zap,
  CheckCircle2,
  SlidersHorizontal,
  X,
  AlertCircle,
  Lock,
  ChevronDown,
  ChevronUp,
  Info,
  Sparkles,
} from 'lucide-react';

interface ExpenseFormProps {
  onAddExpense: (expense: Omit<Expense, 'id' | 'createdAt'>) => void;
  onInstantToast?: (message: string) => void;
  currentDateISO?: string;
  selectedMonth?: string;
  isOpen?: boolean;
  onToggleOpen?: () => void;
}

const CATEGORY_KEYWORDS: { category: Category; pattern: RegExp }[] = [
  {
    category: 'Transportation',
    pattern:
      /\b(tricycle|trike|jeep|jeepney|grab|angkas|joyride|indrive|move\s?it|mrt|lrt|bus|taxi|fx|uv|fare|commute|toll|gas|parking)\b/i,
  },
  {
    category: 'Food',
    pattern:
      /\b(lunch|dinner|breakfast|brunch|coffee|cafe|chagee|takoyaki|food|snack|snacks|drinks|drink|milktea|milk\s?tea|juice|mango|pancit|canton|jamaican|meal|merienda|jollibee|mcdo|burger|chicken)\b/i,
  },
  {
    category: 'Shopping',
    pattern:
      /\b(photocard|groceries|grocery|lazada|shopee|mall|clothes|shirt|shoes|uniqlo|watsons)\b/i,
  },
  {
    category: 'Utilities',
    pattern:
      /\b(load|data|electric|electricity|water|wifi|internet|bill|bills|rent|globe|smart|pldt)\b/i,
  },
  {
    category: 'Entertainment',
    pattern:
      /\b(coc|pass|movie|cinema|netflix|spotify|game|games|steam|concert|arcade|ticket)\b/i,
  },
];

function suggestCategoryFromDescription(text: string): Category | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  for (const rule of CATEGORY_KEYWORDS) {
    if (rule.pattern.test(trimmed)) {
      return rule.category;
    }
  }
  return null;
}

export default function ExpenseForm({
  onAddExpense,
  onInstantToast,
  currentDateISO,
  selectedMonth = '2026-12',
  isOpen = true,
  onToggleOpen,
}: ExpenseFormProps) {
  const isMonthLocked = isJanuary2027Onwards(selectedMonth);
  const activeDate = currentDateISO || getClientTodayDateISO();
  const effectiveMaxDate = getEffectiveMaxDate(activeDate);

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Category>('Food');
  const [manualCategorySelected, setManualCategorySelected] = useState(false);
  const [autoSuggestedCategory, setAutoSuggestedCategory] = useState<Category | null>(null);
  const [date, setDate] = useState<string>(() => getEffectiveMaxDate(currentDateISO));
  const [time, setTime] = useState<string>(() => getCurrentTimeHHMM());
  const [currentLocalTime, setCurrentLocalTime] = useState<string>(() => getCurrentTimeHHMM());
  const [presets, setPresets] = useState<PresetExpense[]>(() => {
    if (typeof window === 'undefined') return DEFAULT_PRESETS;
    try {
      const stored = localStorage.getItem(PRESETS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fallback
    }
    return DEFAULT_PRESETS;
  });
  const [isManagingPresets, setIsManagingPresets] = useState(false);
  const [newPresetLabel, setNewPresetLabel] = useState('');
  const [newPresetAmount, setNewPresetAmount] = useState('');
  const [newPresetCat, setNewPresetCat] = useState<Category>('Food');
  const [justAdded, setJustAdded] = useState(false);
  const [flashedPresetId, setFlashedPresetId] = useState<string | null>(null);

  // Explicit interaction & submit states to prevent premature red validation errors
  const [dirty, setDirty] = useState<{
    description: boolean;
    amount: boolean;
    date: boolean;
    time: boolean;
  }>({
    description: false,
    amount: false,
    date: false,
    time: false,
  });

  const [blurred, setBlurred] = useState<{
    description: boolean;
    amount: boolean;
  }>({
    description: false,
    amount: false,
  });

  const [submitAttempted, setSubmitAttempted] = useState(false);

  const descInputRef = useRef<HTMLInputElement>(null);
  const amountInputRef = useRef<HTMLInputElement>(null);

  // Auto-focus Description input on desktop load when form is open and unlocked
  useEffect(() => {
    if (!isOpen || isMonthLocked) return;
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches) {
      const timer = setTimeout(() => {
        descInputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isOpen, isMonthLocked]);

  // Synchronize client date on mount and schedule automatic midnight rollover
  useEffect(() => {
    let timerId: NodeJS.Timeout;
    const scheduleMidnightRollover = () => {
      const ms = getMillisecondsUntilMidnight();
      timerId = setTimeout(() => {
        const newToday = getClientTodayDateISO();
        setDate(getEffectiveMaxDate(newToday));
        setTime(getCurrentTimeHHMM());
        scheduleMidnightRollover();
      }, ms);
    };

    scheduleMidnightRollover();
    return () => clearTimeout(timerId);
  }, []);

  // Keep current local time updated periodically
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentLocalTime(getCurrentTimeHHMM());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const savePresets = (newPresets: PresetExpense[]) => {
    setPresets(newPresets);
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(newPresets));
    } catch (err) {
      console.error(err);
    }
  };

  // Real-time validation computation (strictly bounded: 2026-11-01 <= date <= effectiveMaxDate)
  const validation = useMemo(() => {
    return validateExpenseForm(
      {
        description,
        amount,
        category,
        date,
        time,
      },
      effectiveMaxDate,
      currentLocalTime
    );
  }, [description, amount, category, date, time, effectiveMaxDate, currentLocalTime]);

  const trimmedDescLen = description.trim().length;

  // Determine whether to show each field's inline error (never prematurely on mount or reset)
  const showDescError =
    Boolean(validation.errors.description) &&
    (submitAttempted ||
      (dirty.description && blurred.description) ||
      trimmedDescLen > MAX_DESCRIPTION_LENGTH);

  const showAmountError =
    Boolean(validation.errors.amount) &&
    (submitAttempted || (dirty.amount && blurred.amount));

  const showDateError =
    Boolean(validation.errors.date) && (submitAttempted || dirty.date);

  const showTimeError =
    Boolean(validation.errors.time) && (submitAttempted || dirty.time);

  const handleDescriptionChange = (value: string) => {
    setDescription(value);
    if (value.length > 0) {
      setDirty((p) => ({ ...p, description: true }));
    }

    if (!manualCategorySelected) {
      const suggested = suggestCategoryFromDescription(value);
      if (suggested) {
        setCategory(suggested);
        setAutoSuggestedCategory(suggested);
      } else {
        setAutoSuggestedCategory(null);
      }
    }
  };

  const handleCategorySelect = (cat: Category) => {
    setCategory(cat);
    setManualCategorySelected(true);
    setAutoSuggestedCategory(null);
  };

  const handleDescriptionKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (description.trim().length > 0) {
        setDirty((p) => ({ ...p, description: true }));
        setBlurred((p) => ({ ...p, description: true }));
      }
      amountInputRef.current?.focus();
      amountInputRef.current?.select();
    }
  };

  const handleAmountKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    blockInvalidAmountKeys(e);
    if (e.key === 'Enter') {
      e.preventDefault();
      submitExpense();
    }
  };

  const handleAddPreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (isMonthLocked) return;
    const parsedAmount = parseFloat(newPresetAmount);
    if (!newPresetLabel.trim() || isNaN(parsedAmount) || parsedAmount <= 0) return;

    const newPreset: PresetExpense = {
      id: `preset-${Date.now()}`,
      label: `+₱${parsedAmount} ${newPresetLabel.trim()}`,
      description: newPresetLabel.trim(),
      category: newPresetCat,
      amount: roundCurrency(parsedAmount),
    };

    const updated = [...presets, newPreset];
    savePresets(updated);
    setNewPresetLabel('');
    setNewPresetAmount('');
  };

  const handleDeletePreset = (id: string) => {
    if (isMonthLocked) return;
    const updated = presets.filter((p) => p.id !== id);
    savePresets(updated);
  };

  const handleResetPresets = () => {
    if (isMonthLocked) return;
    savePresets(DEFAULT_PRESETS);
    setIsManagingPresets(false);
  };

  // Core submit handler with strict validation & clean reset
  const submitExpense = () => {
    if (isMonthLocked || isJanuary2027Onwards(date)) {
      if (onInstantToast) {
        onInstantToast('January 2027 onwards is strictly locked. No logging permitted.');
      }
      return;
    }

    if (date < APP_START_DATE) {
      if (onInstantToast) {
        onInstantToast('Effective November 1, 2026 — Expense logging starts from Nov 1, 2026 onward.');
      }
      return;
    }

    setSubmitAttempted(true);

    if (!validation.isValid) {
      if (validation.errors.description) {
        descInputRef.current?.focus();
      } else if (validation.errors.amount) {
        amountInputRef.current?.focus();
      }
      return;
    }

    onAddExpense({
      date: date || effectiveMaxDate,
      time: time || getCurrentTimeHHMM(),
      description: validation.sanitizedDescription,
      category,
      amount: validation.parsedAmount,
    });

    // Clean reset without triggering any red error borders
    setDescription('');
    setAmount('');
    setManualCategorySelected(false);
    setAutoSuggestedCategory(null);
    setDirty({ description: false, amount: false, date: false, time: false });
    setBlurred({ description: false, amount: false });
    setSubmitAttempted(false);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);

    descInputRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitExpense();
  };

  // One-tap quick preset log
  const handlePresetClick = (preset: PresetExpense) => {
    if (isMonthLocked) {
      if (onInstantToast) {
        onInstantToast('January 2027 onwards is strictly locked. Button access disabled.');
      }
      return;
    }

    onAddExpense({
      date: effectiveMaxDate,
      time: getCurrentTimeHHMM(),
      description: preset.description,
      category: preset.category,
      amount: preset.amount,
    });

    setFlashedPresetId(preset.id);
    setTimeout(() => setFlashedPresetId((curr) => (curr === preset.id ? null : curr)), 450);

    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  // Collapsed View (Allows user to hide form and use sticky bottom bar)
  if (!isOpen) {
    return (
      <div
        className="glass-card rounded-xl p-3.5 sm:p-4 flex items-center justify-between"
        style={{ borderColor: 'var(--accent-border)' }}
      >
        <div className="flex items-center gap-2.5 text-xs text-zinc-300">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center border"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent-primary)',
            }}
          >
            <PlusCircle className="w-4 h-4" />
          </div>
          <div>
            <div className="font-semibold text-zinc-100">Log New Expense (Collapsed)</div>
            <div className="text-[11px] text-zinc-500">Tap Expand or use + Quick Log when scrolling</div>
          </div>
        </div>
        {onToggleOpen && (
          <button
            type="button"
            onClick={onToggleOpen}
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent-primary)',
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Expand Form</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Log New Expense"
      style={
        isMonthLocked
          ? undefined
          : {
              borderColor: 'var(--accent-border)',
              borderTopColor: 'var(--accent-primary)',
            }
      }
      className={`rounded-xl border p-4 sm:p-5 backdrop-blur-md transition-all duration-200 ${
        isMonthLocked
          ? 'bg-zinc-950/80 border-amber-500/20 opacity-70'
          : 'glass-card border-t-2'
      }`}
    >
      {/* Distinct Primary Workspace Header */}
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/[0.07]">
        <div className="flex items-center gap-2.5">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent-primary)',
            }}
          >
            <PlusCircle className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100 tracking-tight leading-tight">
              Log New Expense
            </h2>
            <p className="text-[11px] text-zinc-500 hidden sm:block">
              Type description → Enter → Amount → Enter to log instantly
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isMonthLocked && (
            <button
              type="button"
              onClick={() => setIsManagingPresets(!isManagingPresets)}
              className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 px-2 py-1 rounded-md hover:bg-zinc-800/60 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>{isManagingPresets ? 'Done' : 'Presets'}</span>
            </button>
          )}

          {onToggleOpen && (
            <button
              type="button"
              onClick={onToggleOpen}
              title="Collapse expense form"
              className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 px-2 py-1 rounded-md bg-zinc-800/60 border border-zinc-700/60 transition-colors cursor-pointer"
            >
              <ChevronUp className="w-3 h-3" />
              <span className="hidden sm:inline">Collapse</span>
            </button>
          )}
        </div>
      </div>

      {/* January 2027 Strict Lockdown Notice */}
      {isMonthLocked && (
        <div className="mb-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center gap-2 text-xs text-amber-300">
          <Lock className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-medium">
            January 2027 onwards is strictly locked (Read-Only). You are not allowed to type anything or access any buttons in this period.
          </span>
        </div>
      )}

      {/* Compact One-Tap Quick Presets Strip */}
      <div className="mb-4">
        {/* Preset management drawer */}
        {!isMonthLocked && isManagingPresets && (
          <div className="p-3 mb-3 rounded-lg bg-zinc-950 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-300">Manage Quick Presets</span>
              <button
                type="button"
                onClick={handleResetPresets}
                className="text-[11px] text-zinc-500 hover:text-zinc-300 underline cursor-pointer"
              >
                Reset to default
              </button>
            </div>

            {/* Existing presets pills with delete */}
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
              {presets.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300"
                >
                  {p.label}
                  <button
                    type="button"
                    onClick={() => handleDeletePreset(p.id)}
                    className="text-zinc-500 hover:text-rose-400 ml-1 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            {/* Add new preset form */}
            <form onSubmit={handleAddPreset} className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800/80">
              <input
                type="text"
                placeholder="Name (e.g. Tricycle)"
                value={newPresetLabel}
                onChange={(e) => setNewPresetLabel(e.target.value)}
                className="text-xs bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-zinc-100 flex-1 min-w-[120px] focus:outline-none focus:border-emerald-500"
              />
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="₱ Amount"
                value={newPresetAmount}
                onKeyDown={blockInvalidAmountKeys}
                onChange={(e) => setNewPresetAmount(e.target.value)}
                className="text-xs bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-zinc-100 w-24 focus:outline-none focus:border-emerald-500 font-mono"
              />
              <select
                value={newPresetCat}
                onChange={(e) => setNewPresetCat(e.target.value as Category)}
                className="text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-300 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded hover:bg-emerald-500/30 font-medium transition-colors cursor-pointer"
              >
                + Add Preset
              </button>
            </form>
          </div>
        )}

        {/* Presets Horizontal Scrollable Carousel — Category-Tinted Pills with Hover Lift & Tap Flash */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-none">
          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 font-medium shrink-0 pr-1">
            <Zap className="w-3 h-3 text-amber-400" />
            <span className="hidden sm:inline">Quick:</span>
          </span>
          {presets.map((preset) => {
            const config = CATEGORY_CONFIG[preset.category];
            const isFlashing = flashedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={isMonthLocked}
                onClick={() => handlePresetClick(preset)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-mono whitespace-nowrap transition-all duration-150 hover:-translate-y-0.5 hover:brightness-115 active:scale-[0.97] cursor-pointer group disabled:opacity-40 disabled:cursor-not-allowed ${config.color} ${
                  isFlashing ? 'animate-preset-flash brightness-125' : ''
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: config.accentHex,
                    boxShadow: `0 0 6px ${config.glowHex}`,
                  }}
                />
                <span className="font-sans font-medium text-zinc-100 group-hover:text-white">
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Rapid Input Form — Tight 2-Row Ergonomic Flow */}
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        {/* Row 1: Description (flex-1) + Amount (w-36 to w-44) */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-2.5">
          {/* Description */}
          <div className="flex-1 min-w-0">
            <div className="relative">
              <input
                ref={descInputRef}
                data-expense-description="true"
                type="text"
                disabled={isMonthLocked}
                maxLength={MAX_DESCRIPTION_LENGTH}
                value={description}
                onKeyDown={handleDescriptionKeyDown}
                onBlur={() => {
                  if (dirty.description) {
                    setBlurred((p) => ({ ...p, description: true }));
                  }
                }}
                onChange={(e) => handleDescriptionChange(e.target.value)}
                placeholder={
                  isMonthLocked
                    ? 'Locked (no typing allowed)'
                    : 'What did you spend on? (e.g. Lunch, Tricycle, Grab)'
                }
                className={`w-full h-11 bg-zinc-950/90 border rounded-lg px-3.5 pr-14 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                  showDescError
                    ? 'border-rose-500/80 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-white/[0.10] accent-input'
                }`}
              />
              <span
                className={`absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono select-none ${
                  trimmedDescLen > 0 && trimmedDescLen < MIN_DESCRIPTION_LENGTH
                    ? 'text-rose-400 font-semibold'
                    : trimmedDescLen >= MAX_DESCRIPTION_LENGTH - 5
                    ? 'text-amber-400 font-semibold'
                    : 'text-zinc-500'
                }`}
              >
                {trimmedDescLen}/{MAX_DESCRIPTION_LENGTH}
              </span>
            </div>

            {showDescError && (
              <div className="flex items-center gap-1 text-rose-400 text-xs mt-1 animate-in fade-in">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{validation.errors.description}</span>
              </div>
            )}
          </div>

          {/* Amount */}
          <div className="w-full sm:w-40 md:w-44 shrink-0">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 font-mono text-sm select-none">
                ₱
              </span>
              <input
                ref={amountInputRef}
                type="number"
                step="0.01"
                min="0.01"
                max={MAX_SINGLE_EXPENSE_AMOUNT}
                disabled={isMonthLocked}
                value={amount}
                onKeyDown={handleAmountKeyDown}
                onBlur={() => {
                  if (dirty.amount) {
                    setBlurred((p) => ({ ...p, amount: true }));
                  }
                }}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (e.target.value.length > 0) {
                    setDirty((p) => ({ ...p, amount: true }));
                  }
                }}
                placeholder="0.00"
                className={`w-full h-11 bg-zinc-950/90 border rounded-lg pl-7 pr-3 text-sm font-mono text-zinc-100 placeholder:text-zinc-500 focus:outline-none transition-all tabular-nums disabled:opacity-50 disabled:cursor-not-allowed ${
                  showAmountError
                    ? 'border-rose-500/80 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-white/[0.10] accent-input'
                }`}
              />
            </div>

            {showAmountError && (
              <div className="flex items-center gap-1 text-rose-400 text-xs mt-1 animate-in fade-in">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{validation.errors.amount}</span>
              </div>
            )}
          </div>
        </div>

        {/* Row 2: One-Tap Category Pills + Inline Date & Time Inputs */}
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-2.5">
          {/* Fast One-Tap Category Pills (No duplicate dropdown) */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {CATEGORIES.map((cat) => {
              const config = CATEGORY_CONFIG[cat];
              const isSelected = category === cat;
              const isAutoMatched = isSelected && autoSuggestedCategory === cat && !manualCategorySelected;
              return (
                <button
                  key={cat}
                  type="button"
                  disabled={isMonthLocked}
                  onClick={() => handleCategorySelect(cat)}
                  className={`inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg transition-all cursor-pointer border disabled:opacity-40 disabled:cursor-not-allowed ${
                    isSelected
                      ? `${config.color} border-current font-medium shadow-sm`
                      : 'bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                  }`}
                >
                  <span>{cat}</span>
                  {isAutoMatched && (
                    <Sparkles className="w-2.5 h-2.5 opacity-80" aria-label="Auto-suggested category" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Inline Date & Time Pickers */}
          <div className="grid grid-cols-2 sm:flex sm:items-start gap-2 shrink-0">
            {/* Date Picker (Strict min: 2026-11-01, Strict max: effectiveMaxDate) */}
            <div className="sm:w-[152px]">
              <input
                type="date"
                min="2026-11-01"
                max={effectiveMaxDate}
                disabled={isMonthLocked}
                value={date}
                onBlur={() => setDirty((p) => ({ ...p, date: true }))}
                onChange={(e) => {
                  setDate(e.target.value);
                  setDirty((p) => ({ ...p, date: true }));
                }}
                className={`w-full h-9 bg-zinc-950/90 border rounded-lg px-2.5 text-xs font-mono text-zinc-200 focus:outline-none transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  showDateError
                    ? 'border-rose-500/80 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-white/[0.09] accent-input'
                }`}
              />
              {showDateError && (
                <div className="flex items-center gap-1 text-rose-400 text-[11px] mt-1 animate-in fade-in">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{validation.errors.date}</span>
                </div>
              )}
            </div>

            {/* Timing Input: Enabled 00:00–23:59 for past dates, capped at current time if today */}
            <div className="sm:w-[128px]">
              <input
                type="time"
                disabled={isMonthLocked}
                max={date === activeDate ? currentLocalTime : undefined}
                value={time}
                title={
                  date === activeDate
                    ? `Time of expense (up to current time: ${formatTimeDisplay(currentLocalTime)})`
                    : 'Time of expense (00:00 to 23:59)'
                }
                onBlur={() => setDirty((p) => ({ ...p, time: true }))}
                onChange={(e) => {
                  setTime(e.target.value);
                  setDirty((p) => ({ ...p, time: true }));
                }}
                className={`w-full h-9 bg-zinc-950/90 border rounded-lg px-2.5 text-xs font-mono text-zinc-200 focus:outline-none transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  showTimeError
                    ? 'border-rose-500/80 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-white/[0.09] accent-input'
                }`}
              />
              {showTimeError && (
                <div className="flex items-center gap-1 text-rose-400 text-[11px] mt-1 animate-in fade-in">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{validation.errors.time}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Primary Full-Width Luminous Mood-Accent Submit Button */}
        <div className="pt-1 space-y-2">
          <button
            type="submit"
            disabled={!validation.isValid || isMonthLocked}
            className={`w-full py-3 px-4 rounded-xl font-semibold text-sm transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer ${
              !validation.isValid || isMonthLocked
                ? 'bg-zinc-800/80 border border-white/[0.06] text-zinc-500 cursor-not-allowed opacity-60 shadow-none'
                : 'cta-accent-btn text-zinc-950 active:scale-[0.98]'
            }`}
          >
            {justAdded ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-zinc-950 stroke-[2.5]" />
                <span className="font-bold">Added to Ledger!</span>
              </>
            ) : isMonthLocked ? (
              <>
                <Lock className="w-4 h-4 text-zinc-500" />
                <span>January 2027 Onwards Locked</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 text-zinc-950 stroke-[3]" />
                <span>Log Expense</span>
                <span className="text-xs text-zinc-900 font-mono hidden sm:inline ml-1 opacity-75">
                  ↵
                </span>
              </>
            )}
          </button>

          {/* Subtle Single-Line Caption Below Submit Button */}
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500 text-center">
            <Info className="w-3 h-3 shrink-0 opacity-80" style={{ color: 'var(--accent-primary)' }} />
            <span>
              Effective November 1, 2026 — Expense logging and schedule tracking start from Nov 1, 2026 onward.
            </span>
          </p>
        </div>
      </form>
    </section>
  );
}
