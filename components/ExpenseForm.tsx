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
  UtensilsCrossed,
  Car,
  ShoppingBag,
  Film,
  MoreHorizontal,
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

function getSmallCategoryIcon(cat: Category) {
  switch (cat) {
    case 'Food':
      return <UtensilsCrossed className="w-3 h-3 shrink-0" />;
    case 'Transportation':
      return <Car className="w-3 h-3 shrink-0" />;
    case 'Shopping':
      return <ShoppingBag className="w-3 h-3 shrink-0" />;
    case 'Entertainment':
      return <Film className="w-3 h-3 shrink-0" />;
    case 'Utilities':
      return <Zap className="w-3 h-3 shrink-0" />;
    default:
      return <MoreHorizontal className="w-3 h-3 shrink-0" />;
  }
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

  // Collapsed View (Allows user to hide form and browse history faster)
  if (!isOpen) {
    return (
      <div className="bento-card rounded-3xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs min-w-0">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent-primary)',
            }}
          >
            <PlusCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-slate-900 dark:text-zinc-100 truncate">
              Log New Expense
            </div>
            <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
              Tap to add an entry
            </div>
          </div>
        </div>
        {onToggleOpen && (
          <button
            type="button"
            onClick={onToggleOpen}
            className="cta-accent-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-white text-xs font-bold transition-all active:scale-[0.98] cursor-pointer shrink-0"
          >
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Expand</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Log New Expense"
      className={`bento-card rounded-3xl overflow-hidden transition-all duration-200 ${
        isMonthLocked ? 'opacity-75' : ''
      }`}
    >
      {/* Soft Mood-Tinted Header Strip */}
      <div
        className="px-4 py-2.5 sm:px-5 sm:py-3 flex items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10"
        style={{ backgroundColor: 'var(--accent-soft)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center text-white shadow-xs shrink-0"
            style={{ backgroundImage: 'var(--cta-gradient)' }}
          >
            <PlusCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-zinc-50 tracking-tight leading-tight">
              Log New Expense
            </h2>
            <p className="hidden md:block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Description → Enter → Amount → Enter
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isMonthLocked && (
            <button
              type="button"
              onClick={() => setIsManagingPresets(!isManagingPresets)}
              className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white px-2.5 py-1 rounded-lg bg-white/80 dark:bg-zinc-900/70 border border-slate-200/80 dark:border-white/10 transition-colors cursor-pointer"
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
              aria-label="Collapse expense form"
              className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white p-1.5 rounded-lg bg-white/80 dark:bg-zinc-900/70 border border-slate-200/80 dark:border-white/10 transition-colors cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Form Body (Tightened on Mobile for Instant Action) */}
      <div className="p-3.5 sm:p-5 space-y-2.5 sm:space-y-3.5">
        {/* January 2027 Strict Lockdown Notice */}
        {isMonthLocked && (
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200">
            <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="font-semibold">
              January 2027 onwards is strictly locked (Read-Only). Logging and editing are disabled.
            </span>
          </div>
        )}

        {/* Colorful Pastel One-Tap Quick Presets */}
        <div>
          {/* Preset management drawer */}
          {!isMonthLocked && isManagingPresets && (
            <div className="p-3.5 mb-3 rounded-2xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-zinc-200">
                  Manage Quick Presets
                </span>
                <button
                  type="button"
                  onClick={handleResetPresets}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-zinc-200 underline cursor-pointer"
                >
                  Reset defaults
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                {presets.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-zinc-300"
                  >
                    {p.label}
                    <button
                      type="button"
                      onClick={() => handleDeletePreset(p.id)}
                      className="text-slate-400 hover:text-rose-500 ml-1 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>

              <form
                onSubmit={handleAddPreset}
                className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80 dark:border-white/10"
              >
                <input
                  type="text"
                  placeholder="Name (e.g. Tricycle)"
                  value={newPresetLabel}
                  onChange={(e) => setNewPresetLabel(e.target.value)}
                  className="text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-zinc-100 flex-1 min-w-[110px] focus:outline-none accent-input"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="₱ Amt"
                  value={newPresetAmount}
                  onKeyDown={blockInvalidAmountKeys}
                  onChange={(e) => setNewPresetAmount(e.target.value)}
                  className="text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-zinc-100 w-20 focus:outline-none accent-input font-mono"
                />
                <select
                  value={newPresetCat}
                  onChange={(e) => setNewPresetCat(e.target.value as Category)}
                  className="text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-1.5 text-slate-700 dark:text-zinc-200 focus:outline-none accent-input cursor-pointer"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="cta-accent-btn text-xs text-white px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer"
                >
                  + Add
                </button>
              </form>
            </div>
          )}

          {/* Presets Horizontal Carousel */}
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 scrollbar-none">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 dark:text-zinc-500 shrink-0 pr-0.5">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs active:scale-[0.97] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${config.color} ${
                    isFlashing ? 'animate-preset-flash' : ''
                  }`}
                >
                  {getSmallCategoryIcon(preset.category)}
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Rapid Input Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-2.5 sm:space-y-3">
          {/* Row 1: Description + Amount Side-by-Side on Mobile & Desktop */}
          <div className="flex flex-row items-start gap-2 sm:gap-2.5">
            {/* Description */}
            <div className="flex-1 min-w-0">
              <label className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
                Description
              </label>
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
                    isMonthLocked ? 'Locked period' : 'Lunch, Tricycle, Grab...'
                  }
                  className={`w-full h-11 bg-slate-50 focus:bg-white dark:bg-zinc-950/80 dark:focus:bg-zinc-950 border rounded-xl px-3 pr-10 sm:pr-12 text-sm font-medium text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                    showDescError
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                      : 'border-slate-200 dark:border-white/10 accent-input'
                  }`}
                />
                <span
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono select-none ${
                    trimmedDescLen > 0 && trimmedDescLen < MIN_DESCRIPTION_LENGTH
                      ? 'text-rose-500 font-bold'
                      : trimmedDescLen >= MAX_DESCRIPTION_LENGTH - 5
                      ? 'text-amber-600 font-bold'
                      : 'text-slate-400 dark:text-zinc-500'
                  }`}
                >
                  {trimmedDescLen}/{MAX_DESCRIPTION_LENGTH}
                </span>
              </div>

              {showDescError && (
                <div className="flex items-center gap-1 text-rose-500 dark:text-rose-400 text-xs mt-1 font-medium animate-fade-slide-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{validation.errors.description}</span>
                </div>
              )}
            </div>

            {/* Amount */}
            <div className="w-32 sm:w-40 shrink-0">
              <label className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
                Amount
              </label>
              <div className="relative">
                <span className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-400 font-mono font-bold text-sm select-none">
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
                  className={`w-full h-11 bg-slate-50 focus:bg-white dark:bg-zinc-950/80 dark:focus:bg-zinc-950 border rounded-xl pl-6 sm:pl-7 pr-2.5 text-sm font-mono font-bold text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none transition-all tabular-nums disabled:opacity-50 disabled:cursor-not-allowed ${
                    showAmountError
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                      : 'border-slate-200 dark:border-white/10 accent-input'
                  }`}
                />
              </div>

              {showAmountError && (
                <div className="flex items-center gap-1 text-rose-500 dark:text-rose-400 text-xs mt-1 font-medium animate-fade-slide-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{validation.errors.amount}</span>
                </div>
              )}
            </div>
          </div>

          {/* Row 2A: Compact One-Tap Colorful Category Pills */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Category
              </span>
              {autoSuggestedCategory && !manualCategorySelected && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                  <Sparkles className="w-3 h-3" style={{ color: 'var(--accent-primary)' }} />
                  <span>Auto-matched</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORIES.map((cat) => {
                const config = CATEGORY_CONFIG[cat];
                const isSelected = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    disabled={isMonthLocked}
                    onClick={() => handleCategorySelect(cat)}
                    className={`inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-xl transition-all cursor-pointer border disabled:opacity-40 disabled:cursor-not-allowed ${
                      isSelected
                        ? `${config.color} font-bold shadow-xs ring-1 ring-current/30`
                        : 'bg-slate-50 dark:bg-zinc-950/60 border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800/80 hover:text-slate-900 dark:hover:text-zinc-200 font-medium'
                    }`}
                  >
                    {getSmallCategoryIcon(cat)}
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2B: Side-by-Side Inline Date & Time Pickers */}
          <div className="grid grid-cols-2 gap-2">
            {/* Date Picker */}
            <div>
              <label className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
                Date
              </label>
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
                className={`w-full h-10 bg-slate-50 focus:bg-white dark:bg-zinc-950/80 dark:focus:bg-zinc-950 border rounded-xl px-2.5 text-xs font-mono font-semibold text-slate-800 dark:text-zinc-200 focus:outline-none transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  showDateError
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-slate-200 dark:border-white/10 accent-input'
                }`}
              />
              {showDateError && (
                <div className="flex items-center gap-1 text-rose-500 dark:text-rose-400 text-[11px] mt-1 font-medium animate-fade-slide-in">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{validation.errors.date}</span>
                </div>
              )}
            </div>

            {/* Time Picker */}
            <div>
              <label className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
                Time
              </label>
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
                className={`w-full h-10 bg-slate-50 focus:bg-white dark:bg-zinc-950/80 dark:focus:bg-zinc-950 border rounded-xl px-2.5 text-xs font-mono font-semibold text-slate-800 dark:text-zinc-200 focus:outline-none transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  showTimeError
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-slate-200 dark:border-white/10 accent-input'
                }`}
              />
              {showTimeError && (
                <div className="flex items-center gap-1 text-rose-500 dark:text-rose-400 text-[11px] mt-1 font-medium animate-fade-slide-in">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{validation.errors.time}</span>
                </div>
              )}
            </div>
          </div>

          {/* Primary Full-Width Vibrant Gradient CTA Button */}
          <div className="pt-0.5 space-y-1.5">
            <button
              type="submit"
              disabled={!validation.isValid || isMonthLocked}
              className={`w-full py-2.5 sm:py-3 px-4 rounded-2xl font-bold text-sm transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer ${
                !validation.isValid || isMonthLocked
                  ? 'bg-slate-100 dark:bg-zinc-800/80 border border-slate-200 dark:border-white/10 text-slate-400 dark:text-zinc-500 cursor-not-allowed shadow-none'
                  : 'cta-accent-btn text-white active:scale-[0.98]'
              }`}
            >
              {justAdded ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-white stroke-[2.5]" />
                  <span>Added to Ledger!</span>
                </>
              ) : isMonthLocked ? (
                <>
                  <Lock className="w-4 h-4" />
                  <span>January 2027 Onwards Locked</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>Log Expense</span>
                  <span className="text-xs text-white/80 font-mono hidden md:inline ml-0.5">
                    ↵
                  </span>
                </>
              )}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[10px] sm:text-[11px] text-slate-400 dark:text-zinc-500 text-center">
              <Info className="w-3 h-3 shrink-0" style={{ color: 'var(--accent-primary)' }} />
              <span>Effective Nov 1, 2026 — Future dates &amp; Jan 2027+ locked.</span>
            </p>
          </div>
        </form>
      </div>
    </section>
  );
}
