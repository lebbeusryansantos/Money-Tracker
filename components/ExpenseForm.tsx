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
      <div className="ios-card rounded-[22px] px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--ios-accent)',
            }}
          >
            <PlusCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[14px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
              Log New Expense
            </div>
            <div className="text-[12px] text-[#86868B] dark:text-[#98989D] truncate">
              Tap to add an entry
            </div>
          </div>
        </div>
        {onToggleOpen && (
          <button
            type="button"
            onClick={onToggleOpen}
            className="ios-cta-btn flex items-center gap-1 px-3.5 py-1.5 rounded-full text-white text-[12px] font-semibold active:scale-[0.97] cursor-pointer shrink-0"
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
      className={`ios-card rounded-[22px] overflow-hidden transition-all duration-200 ${
        isMonthLocked ? 'opacity-75' : ''
      }`}
    >
      {/* Clean iOS Grouped Header */}
      <div className="px-4 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-2 border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--ios-accent)',
            }}
          >
            <PlusCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-[-0.015em] leading-tight">
              Log New Expense
            </h2>
            <p className="hidden md:block text-[11px] font-medium text-[#86868B] dark:text-[#98989D]">
              Description → Enter → Amount → Enter
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isMonthLocked && (
            <button
              type="button"
              onClick={() => setIsManagingPresets(!isManagingPresets)}
              className="flex items-center gap-1 text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] px-2.5 py-1 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:hover:bg-[#3A3A3C] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3 text-[#86868B] dark:text-[#98989D]" />
              <span>{isManagingPresets ? 'Done' : 'Presets'}</span>
            </button>
          )}

          {onToggleOpen && (
            <button
              type="button"
              onClick={onToggleOpen}
              title="Collapse expense form"
              aria-label="Collapse expense form"
              className="w-7 h-7 flex items-center justify-center rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:hover:bg-[#3A3A3C] text-[#86868B] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white transition-all duration-200 active:scale-95 cursor-pointer"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Form Body */}
      <div className="p-4 sm:p-5 space-y-3 sm:space-y-3.5">
        {/* January 2027 Strict Lockdown Notice */}
        {isMonthLocked && (
          <div className="p-3 rounded-[14px] bg-[#FF9500]/12 dark:bg-[#FF9F0A]/16 flex items-center gap-2 text-[12px] text-[#B86800] dark:text-[#FF9F0A]">
            <Lock className="w-4 h-4 shrink-0" />
            <span className="font-semibold">
              January 2027 onwards is strictly locked (Read-only). Logging and editing are disabled.
            </span>
          </div>
        )}

        {/* Soft Tinted One-Tap Quick Presets */}
        <div>
          {/* Preset management drawer */}
          {!isMonthLocked && isManagingPresets && (
            <div className="p-3.5 mb-3 rounded-[16px] bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Manage Quick Presets
                </span>
                <button
                  type="button"
                  onClick={handleResetPresets}
                  className="text-[12px] font-medium text-[#007AFF] dark:text-[#0A84FF] hover:underline cursor-pointer"
                >
                  Reset defaults
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                {presets.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1 text-[12px] font-medium px-2.5 py-1 rounded-full bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs"
                  >
                    {p.label}
                    <button
                      type="button"
                      onClick={() => handleDeletePreset(p.id)}
                      className="text-[#86868B] hover:text-[#FF3B30] ml-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>

              <form
                onSubmit={handleAddPreset}
                className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]"
              >
                <input
                  type="text"
                  placeholder="Name (e.g. Tricycle)"
                  value={newPresetLabel}
                  onChange={(e) => setNewPresetLabel(e.target.value)}
                  className="text-[13px] bg-white dark:bg-[#1C1C1E] rounded-[11px] px-3 py-1.5 text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] flex-1 min-w-[110px] focus:outline-none ios-input"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="₱ Amt"
                  value={newPresetAmount}
                  onKeyDown={blockInvalidAmountKeys}
                  onChange={(e) => setNewPresetAmount(e.target.value)}
                  className="text-[13px] bg-white dark:bg-[#1C1C1E] rounded-[11px] px-2.5 py-1.5 text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] w-20 focus:outline-none ios-input tabular-nums"
                />
                <select
                  value={newPresetCat}
                  onChange={(e) => setNewPresetCat(e.target.value as Category)}
                  className="text-[13px] bg-white dark:bg-[#1C1C1E] rounded-[11px] px-2.5 py-1.5 text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none ios-input cursor-pointer"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="ios-cta-btn text-[12px] text-white px-3.5 py-1.5 rounded-[11px] font-semibold cursor-pointer active:scale-95"
                >
                  Add
                </button>
              </form>
            </div>
          )}

          {/* Presets Horizontal Carousel */}
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 scrollbar-none">
            <span className="inline-flex items-center text-[#FF9500] shrink-0 pr-0.5" title="Quick presets">
              <Zap className="w-3.5 h-3.5" />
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
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap tabular-nums bg-[#F2F2F7] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:hover:bg-[#3A3A3C] text-[#1D1D1F] dark:text-[#F5F5F7] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    isFlashing ? 'animate-preset-flash' : ''
                  }`}
                >
                  <span style={{ color: config.accentHex }}>
                    {getSmallCategoryIcon(preset.category)}
                  </span>
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Rapid Input Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          {/* Row 1: Description + Amount Side-by-Side (Native iOS Filled Fields) */}
          <div className="flex flex-row items-start gap-2 sm:gap-2.5">
            {/* Description */}
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] font-semibold tracking-wide text-[#86868B] dark:text-[#98989D] mb-1 pl-0.5">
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
                    isMonthLocked ? 'Locked period' : 'Lunch, Tricycle, Grab…'
                  }
                  className={`w-full h-11 rounded-[14px] px-3.5 pr-11 text-[15px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] dark:placeholder:text-[#98989D] bg-[#F2F2F7] focus:bg-white dark:bg-[#2C2C2E] dark:focus:bg-[#3A3A3C] focus:outline-none transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed ${
                    showDescError
                      ? 'ring-2 ring-[#FF3B30]/70 bg-white dark:bg-[#3A3A3C]'
                      : 'ios-input'
                  }`}
                />
                <span
                  className={`absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium tabular-nums select-none ${
                    trimmedDescLen > 0 && trimmedDescLen < MIN_DESCRIPTION_LENGTH
                      ? 'text-[#FF3B30] font-semibold'
                      : trimmedDescLen >= MAX_DESCRIPTION_LENGTH - 5
                      ? 'text-[#FF9500] font-semibold'
                      : 'text-[#86868B] dark:text-[#98989D]'
                  }`}
                >
                  {trimmedDescLen}/{MAX_DESCRIPTION_LENGTH}
                </span>
              </div>

              {showDescError && (
                <div className="flex items-center gap-1 text-[#FF3B30] dark:text-[#FF453A] text-[12px] mt-1 font-medium animate-fade-slide-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{validation.errors.description}</span>
                </div>
              )}
            </div>

            {/* Amount */}
            <div className="w-32 sm:w-40 shrink-0">
              <label className="block text-[11px] font-semibold tracking-wide text-[#86868B] dark:text-[#98989D] mb-1 pl-0.5">
                Amount
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#86868B] dark:text-[#98989D] font-semibold text-[15px] select-none">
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
                  className={`w-full h-11 rounded-[14px] pl-7 pr-3 text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] dark:placeholder:text-[#98989D] bg-[#F2F2F7] focus:bg-white dark:bg-[#2C2C2E] dark:focus:bg-[#3A3A3C] focus:outline-none transition-all duration-200 tabular-nums disabled:opacity-50 disabled:cursor-not-allowed ${
                    showAmountError
                      ? 'ring-2 ring-[#FF3B30]/70 bg-white dark:bg-[#3A3A3C]'
                      : 'ios-input'
                  }`}
                />
              </div>

              {showAmountError && (
                <div className="flex items-center gap-1 text-[#FF3B30] dark:text-[#FF453A] text-[12px] mt-1 font-medium animate-fade-slide-in">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{validation.errors.amount}</span>
                </div>
              )}
            </div>
          </div>

          {/* Row 2A: Compact One-Tap iOS Category Pills */}
          <div>
            <div className="flex items-center justify-between mb-1.5 pl-0.5">
              <span className="text-[11px] font-semibold tracking-wide text-[#86868B] dark:text-[#98989D]">
                Category
              </span>
              {autoSuggestedCategory && !manualCategorySelected && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#86868B] dark:text-[#98989D]">
                  <Sparkles className="w-3 h-3" style={{ color: 'var(--ios-accent)' }} />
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
                    style={
                      isSelected
                        ? {
                            backgroundColor: config.accentHex,
                            boxShadow: `0 4px 12px -4px ${config.glowHex}`,
                          }
                        : undefined
                    }
                    className={`inline-flex items-center gap-1.5 text-[12px] px-3 py-1.5 rounded-full transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'text-white font-semibold'
                        : 'bg-[#F2F2F7] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:hover:bg-[#3A3A3C] text-[#1D1D1F] dark:text-[#F5F5F7] font-medium'
                    }`}
                  >
                    <span style={!isSelected ? { color: config.accentHex } : undefined}>
                      {getSmallCategoryIcon(cat)}
                    </span>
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
              <label className="block text-[11px] font-semibold tracking-wide text-[#86868B] dark:text-[#98989D] mb-1 pl-0.5">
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
                className={`w-full h-11 rounded-[14px] px-3 text-[13px] font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F2F2F7] focus:bg-white dark:bg-[#2C2C2E] dark:focus:bg-[#3A3A3C] focus:outline-none transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  showDateError
                    ? 'ring-2 ring-[#FF3B30]/70 bg-white dark:bg-[#3A3A3C]'
                    : 'ios-input'
                }`}
              />
              {showDateError && (
                <div className="flex items-center gap-1 text-[#FF3B30] dark:text-[#FF453A] text-[11px] mt-1 font-medium animate-fade-slide-in">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{validation.errors.date}</span>
                </div>
              )}
            </div>

            {/* Time Picker */}
            <div>
              <label className="block text-[11px] font-semibold tracking-wide text-[#86868B] dark:text-[#98989D] mb-1 pl-0.5">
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
                className={`w-full h-11 rounded-[14px] px-3 text-[13px] font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F2F2F7] focus:bg-white dark:bg-[#2C2C2E] dark:focus:bg-[#3A3A3C] focus:outline-none transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  showTimeError
                    ? 'ring-2 ring-[#FF3B30]/70 bg-white dark:bg-[#3A3A3C]'
                    : 'ios-input'
                }`}
              />
              {showTimeError && (
                <div className="flex items-center gap-1 text-[#FF3B30] dark:text-[#FF453A] text-[11px] mt-1 font-medium animate-fade-slide-in">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{validation.errors.time}</span>
                </div>
              )}
            </div>
          </div>

          {/* Primary Full-Width Crisp iOS CTA Button */}
          <div className="pt-1 space-y-2">
            <button
              type="submit"
              disabled={!validation.isValid || isMonthLocked}
              className={`w-full h-11 px-4 rounded-[14px] font-semibold text-[15px] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-center gap-2 cursor-pointer ${
                !validation.isValid || isMonthLocked
                  ? 'bg-[#E5E5EA] dark:bg-[#2C2C2E] text-[#86868B] dark:text-[#636366] cursor-not-allowed shadow-none'
                  : 'ios-cta-btn text-white active:scale-[0.98]'
              }`}
            >
              {justAdded ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-white stroke-[2.5]" />
                  <span>Added to Ledger</span>
                </>
              ) : isMonthLocked ? (
                <>
                  <Lock className="w-4 h-4" />
                  <span>January 2027 Onwards Locked</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Log Expense</span>
                  <span className="text-[12px] text-white/75 hidden md:inline ml-0.5">
                    ↵
                  </span>
                </>
              )}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#86868B] dark:text-[#98989D] text-center">
              <Info className="w-3 h-3 shrink-0" style={{ color: 'var(--ios-accent)' }} />
              <span>Effective Nov 1, 2026 · Future dates &amp; Jan 2027+ locked</span>
            </p>
          </div>
        </form>
      </div>
    </section>
  );
}
