'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Expense, Category } from '@/lib/types';
import {
  CATEGORIES,
  CATEGORY_CONFIG,
  formatCurrency,
  formatRelativeDate,
  getCustomWeekForDate,
  roundCurrency,
} from '@/lib/utils';
import {
  validateExpenseForm,
  blockInvalidAmountKeys,
  MAX_DESCRIPTION_LENGTH,
  MAX_SINGLE_EXPENSE_AMOUNT,
} from '@/lib/validation';
import {
  isRecordEditable,
  getClientTodayDateISO,
  getEffectiveMaxDate,
  isTimeFeatureEnabled,
  formatTimeDisplay,
  getCurrentTimeHHMM,
  isJanuary2027Onwards,
  APP_START_DATE,
} from '@/lib/dateUtils';
import { useAuth, checkExpensePermission } from '@/lib/permissions';
import {
  Search,
  Trash2,
  Edit3,
  UtensilsCrossed,
  Car,
  ShoppingBag,
  Film,
  Zap,
  MoreHorizontal,
  ArrowUpDown,
  X,
  AlertTriangle,
  Lock,
  Clock,
  Info,
  ReceiptText,
} from 'lucide-react';

interface ExpenseListProps {
  expenses: Expense[];
  onUpdateExpense: (updated: Expense) => void;
  onDeleteExpense: (id: string) => void;
  selectedMonth: string;
  onToast?: (msg: string) => void;
  currentDateISO?: string;
}

export default function ExpenseList({
  expenses,
  onUpdateExpense,
  onDeleteExpense,
  selectedMonth,
  onToast,
  currentDateISO,
}: ExpenseListProps) {
  const { currentUser } = useAuth();
  const todayISO = currentDateISO || getClientTodayDateISO();
  const effectiveMaxDate = getEffectiveMaxDate(todayISO);
  const isMonthLocked = isJanuary2027Onwards(selectedMonth);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'All'>('All');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'>(
    'date-desc'
  );

  // Inline Row Edit State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState<Category>('Food');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editErrors, setEditErrors] = useState<{
    description?: string;
    amount?: string;
    date?: string;
    time?: string;
  }>({});

  // Delete Confirmation State
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);

  // Keyboard shortcut listener to cancel inline edit on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingId) {
          setEditingId(null);
          setEditErrors({});
        } else if (expenseToDelete) {
          setExpenseToDelete(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingId, expenseToDelete]);

  // Filter & Sort Logic
  const filteredExpenses = useMemo(() => {
    return expenses
      .filter((item) => {
        if (item.date < APP_START_DATE) {
          return false;
        }
        if (selectedMonth && !item.date.startsWith(selectedMonth)) {
          return false;
        }
        if (selectedCategory !== 'All' && item.category !== selectedCategory) {
          return false;
        }
        if (searchQuery.trim()) {
          const query = searchQuery.toLowerCase();
          const matchesDesc = item.description.toLowerCase().includes(query);
          const matchesCategory = item.category.toLowerCase().includes(query);
          const matchesAmount = item.amount.toString().includes(query);
          if (!matchesDesc && !matchesCategory && !matchesAmount) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date-desc') {
          const dateDiff = b.date.localeCompare(a.date);
          if (dateDiff !== 0) return dateDiff;
          if (a.order !== undefined && b.order !== undefined) {
            return b.order - a.order;
          }
          if (a.time && b.time && a.time !== b.time) {
            return b.time.localeCompare(a.time);
          }
          return b.createdAt - a.createdAt;
        } else if (sortBy === 'date-asc') {
          const dateDiff = a.date.localeCompare(b.date);
          if (dateDiff !== 0) return dateDiff;
          if (a.order !== undefined && b.order !== undefined) {
            return a.order - b.order;
          }
          if (a.time && b.time && a.time !== b.time) {
            return a.time.localeCompare(b.time);
          }
          return a.createdAt - b.createdAt;
        } else if (sortBy === 'amount-desc') {
          return b.amount - a.amount;
        } else {
          return a.amount - b.amount;
        }
      });
  }, [expenses, selectedMonth, selectedCategory, searchQuery, sortBy]);

  // Group by Date: THE LATEST MUST BE ON TOP for all days
  const groupedByDate = useMemo(() => {
    const groups: { date: string; items: Expense[]; subtotal: number }[] = [];
    const map = new Map<string, Expense[]>();

    for (const exp of filteredExpenses) {
      if (!map.has(exp.date)) {
        map.set(exp.date, []);
      }
      map.get(exp.date)!.push(exp);
    }

    map.forEach((items, date) => {
      if (sortBy === 'amount-desc') {
        items.sort((a, b) => b.amount - a.amount);
      } else if (sortBy === 'amount-asc') {
        items.sort((a, b) => a.amount - b.amount);
      } else if (sortBy === 'date-asc') {
        if (date <= '2026-11-11') {
          items.sort((a, b) => {
            if (a.order !== undefined && b.order !== undefined) {
              return a.order - b.order;
            }
            return a.createdAt - b.createdAt;
          });
        } else {
          items.sort((a, b) => {
            if (a.time && b.time && a.time !== b.time) return a.time.localeCompare(b.time);
            return a.createdAt - b.createdAt;
          });
        }
      } else {
        if (date <= '2026-11-11') {
          items.sort((a, b) => {
            if (a.order !== undefined && b.order !== undefined) {
              return b.order - a.order;
            }
            return b.createdAt - a.createdAt;
          });
        } else {
          items.sort((a, b) => {
            if (a.time && b.time && a.time !== b.time) return b.time.localeCompare(a.time);
            return b.createdAt - a.createdAt;
          });
        }
      }

      const subtotal = roundCurrency(items.reduce((sum, item) => sum + item.amount, 0));
      groups.push({ date, items, subtotal });
    });

    if (sortBy === 'date-asc') {
      groups.sort((a, b) => a.date.localeCompare(b.date));
    } else {
      groups.sort((a, b) => b.date.localeCompare(a.date));
    }

    return groups;
  }, [filteredExpenses, sortBy]);

  // Filtered total sum
  const filteredTotal = useMemo(() => {
    return roundCurrency(filteredExpenses.reduce((sum, item) => sum + item.amount, 0));
  }, [filteredExpenses]);

  // Icon mapping
  const getCategoryIcon = (cat: Category) => {
    switch (cat) {
      case 'Food':
        return <UtensilsCrossed className="w-4 h-4" />;
      case 'Transportation':
        return <Car className="w-4 h-4" />;
      case 'Shopping':
        return <ShoppingBag className="w-4 h-4" />;
      case 'Entertainment':
        return <Film className="w-4 h-4" />;
      case 'Utilities':
        return <Zap className="w-4 h-4" />;
      default:
        return <MoreHorizontal className="w-4 h-4" />;
    }
  };

  // Start Inline Editing
  const handleStartInlineEdit = (item: Expense) => {
    if (isJanuary2027Onwards(item.date) || isMonthLocked) {
      if (onToast) onToast('January 2027 onwards is strictly locked (Read-Only). Editing disabled.');
      return;
    }

    const perm = checkExpensePermission(currentUser, item, 'edit');
    if (!perm.allowed) {
      if (onToast) onToast(perm.reason || 'Permission denied.');
      return;
    }

    setEditingId(item.id);
    setEditDesc(item.description);
    setEditAmount(item.amount.toString());
    setEditCategory(item.category);
    setEditDate(item.date);
    setEditTime(
      item.time ||
        (item.createdAt
          ? new Date(item.createdAt).toLocaleTimeString([], {
              hour12: false,
              hour: '2-digit',
              minute: '2-digit',
            })
          : '12:00')
    );
    setEditErrors({});
  };

  const handleCancelInlineEdit = () => {
    setEditingId(null);
    setEditErrors({});
  };

  const handleSaveInlineEdit = (originalItem: Expense) => {
    const validation = validateExpenseForm(
      {
        description: editDesc,
        amount: editAmount,
        category: editCategory,
        date: editDate,
        time: editTime,
      },
      todayISO,
      getCurrentTimeHHMM()
    );

    if (!validation.isValid) {
      setEditErrors({
        description: validation.errors.description,
        amount: validation.errors.amount,
        date: validation.errors.date,
        time: validation.errors.time,
      });
      return;
    }

    onUpdateExpense({
      ...originalItem,
      description: validation.sanitizedDescription,
      amount: validation.parsedAmount,
      category: editCategory,
      date: editDate,
      time: editTime || originalItem.time,
      createdAt: originalItem.createdAt,
    });

    setEditingId(null);
    setEditErrors({});
  };

  const handlePromptDelete = (item: Expense) => {
    if (isJanuary2027Onwards(item.date) || isMonthLocked) {
      if (onToast) onToast('January 2027 onwards is strictly locked (Read-Only). Deletion disabled.');
      return;
    }

    const perm = checkExpensePermission(currentUser, item, 'delete');
    if (!perm.allowed) {
      if (onToast) onToast(perm.reason || 'Permission denied.');
      return;
    }
    setExpenseToDelete(item);
  };

  const handleConfirmDelete = () => {
    if (expenseToDelete) {
      onDeleteExpense(expenseToDelete.id);
      setExpenseToDelete(null);
    }
  };

  return (
    <section className="bento-card rounded-3xl overflow-hidden">
      {/* Header Row: Distinct Transaction History Heading + Count/Total Pill */}
      <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-zinc-800 border border-slate-200/80 dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-zinc-300">
            <ReceiptText className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-zinc-50 tracking-tight leading-tight">
              Transaction History
            </h2>
            <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Grouped by date &amp; College Term week
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-zinc-800/90 border border-slate-200/80 dark:border-white/10 text-xs font-mono tabular-nums">
          <span className="text-slate-600 dark:text-zinc-300 font-semibold">
            {filteredExpenses.length} {filteredExpenses.length === 1 ? 'entry' : 'entries'}
          </span>
          <span className="text-slate-300 dark:text-zinc-600">·</span>
          <span className="text-slate-900 dark:text-zinc-50 font-extrabold">
            {formatCurrency(filteredTotal)}
          </span>
        </div>
      </div>

      {/* January 2027 Onwards Strict Lock Banner */}
      {isMonthLocked && (
        <div className="mx-5 mb-3 p-3 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200">
          <Lock className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="font-semibold">
            January 2027 onwards is strictly locked (Read-Only). Editing and deletion are disabled.
          </span>
        </div>
      )}

      {/* Compact Inline Filter Toolbar (Subordinate to New Expense Form) */}
      <div className="bg-slate-50/90 dark:bg-zinc-950/60 border-y border-slate-200/80 dark:border-white/10 px-5 py-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {/* Compact Keyword Filter */}
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter history by keyword..."
              aria-label="Filter transaction history by keyword"
              className="w-full h-9 bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-white/10 rounded-xl pl-8 pr-7 text-xs font-medium text-slate-800 dark:text-zinc-200 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none accent-input transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-1.5 h-9 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-white/10 text-xs text-slate-700 dark:text-zinc-200 shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={sortBy}
              aria-label="Sort transactions"
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'
                )
              }
              className="bg-transparent text-xs font-semibold text-slate-700 dark:text-zinc-200 focus:outline-none cursor-pointer"
            >
              <option value="date-desc">Newest First</option>
              <option value="date-asc">Oldest First</option>
              <option value="amount-desc">Highest Amount</option>
              <option value="amount-asc">Lowest Amount</option>
            </select>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`text-[11px] px-2.5 py-1 rounded-full transition-colors cursor-pointer border font-semibold ${
              selectedCategory === 'All'
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-white/10 hover:text-slate-900 dark:hover:text-zinc-200'
            }`}
          >
            All
          </button>
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat;
            const config = CATEGORY_CONFIG[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`text-[11px] px-2.5 py-1 rounded-full transition-colors cursor-pointer border font-semibold ${
                  isSelected
                    ? `${config.color} ring-1 ring-current/25`
                    : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-white/10 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Itemized Transaction Feed */}
      <div className="p-4 sm:p-5">
        {filteredExpenses.length === 0 ? (
          <div className="rounded-2xl bg-slate-50/80 dark:bg-zinc-950/40 border border-slate-200/70 dark:border-white/5 p-10 text-center space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/10 text-slate-400 mx-auto flex items-center justify-center shadow-xs">
              <Search className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
              No matching transactions
            </h4>
            <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto">
              {searchQuery || selectedCategory !== 'All'
                ? 'Try clearing your keyword search or category filter.'
                : 'No expenses logged for this month yet. Add your first entry on the left!'}
            </p>
            {(searchQuery || selectedCategory !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="mt-2 text-xs font-semibold px-3.5 py-1.5 rounded-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {groupedByDate.map((group) => {
              const { label, subLabel } = formatRelativeDate(group.date);
              const isGroupLocked =
                isJanuary2027Onwards(group.date) || !isRecordEditable(group.date, todayISO);
              const timeFeatureActive = isTimeFeatureEnabled(group.date);
              const customWeek = getCustomWeekForDate(group.date);

              return (
                <div key={group.date} className="space-y-2">
                  {/* Friendly Date Group Header + College Week Tag */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-800 dark:text-zinc-100">
                        {label}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500 font-mono">
                        {subLabel}
                      </span>
                      {customWeek && (
                        <span
                          className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            borderColor: 'var(--accent-border)',
                            color: 'var(--accent-primary)',
                          }}
                        >
                          {customWeek.label}
                        </span>
                      )}
                      {isGroupLocked && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                          <Lock className="w-2.5 h-2.5" />
                          <span>Read-Only</span>
                        </span>
                      )}
                    </div>

                    <div className="text-xs font-mono font-semibold text-slate-500 dark:text-zinc-400 tabular-nums">
                      Daily:{' '}
                      <span className="text-slate-900 dark:text-zinc-100 font-extrabold">
                        {formatCurrency(group.subtotal)}
                      </span>
                    </div>
                  </div>

                  {/* Grouped Airy Transaction Rows */}
                  <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-zinc-950/40 divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden shadow-xs">
                    {group.items.map((item) => {
                      const catConfig = CATEGORY_CONFIG[item.category];
                      const isEditing = editingId === item.id;
                      const permEdit = checkExpensePermission(currentUser, item, 'edit');
                      const permDelete = checkExpensePermission(currentUser, item, 'delete');
                      const isReadOnly =
                        isGroupLocked || isMonthLocked || (!permEdit.allowed && !permDelete.allowed);

                      // Inline Row Edit State
                      if (isEditing) {
                        return (
                          <div
                            key={item.id}
                            className="p-4 bg-slate-50/90 dark:bg-zinc-900/90 border-l-4 space-y-3 animate-fade-slide-in"
                            style={{ borderLeftColor: 'var(--accent-mid)' }}
                          >
                            <div className="text-[11px] font-bold text-slate-600 dark:text-zinc-300 flex items-center justify-between">
                              <span>Editing Transaction</span>
                              <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono">
                                Esc to cancel
                              </span>
                            </div>

                            {/* Line 1: Description & Amount */}
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
                              <div className="sm:col-span-7">
                                <input
                                  type="text"
                                  maxLength={MAX_DESCRIPTION_LENGTH}
                                  value={editDesc}
                                  onChange={(e) => setEditDesc(e.target.value)}
                                  className="w-full h-9 bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded-xl px-3 text-xs font-medium text-slate-900 dark:text-zinc-100 focus:outline-none accent-input"
                                  placeholder="Description (min 3 chars)"
                                  autoFocus
                                />
                                {editErrors.description && (
                                  <span className="text-[10px] text-rose-500 font-medium block mt-1">
                                    {editErrors.description}
                                  </span>
                                )}
                              </div>

                              <div className="sm:col-span-5">
                                <div className="relative">
                                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono font-bold text-xs">
                                    ₱
                                  </span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    max={MAX_SINGLE_EXPENSE_AMOUNT}
                                    value={editAmount}
                                    onKeyDown={blockInvalidAmountKeys}
                                    onChange={(e) => setEditAmount(e.target.value)}
                                    className="w-full h-9 bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded-xl pl-6 pr-2.5 text-xs font-mono font-bold text-slate-900 dark:text-zinc-100 focus:outline-none accent-input"
                                    placeholder="0.00"
                                  />
                                </div>
                                {editErrors.amount && (
                                  <span className="text-[10px] text-rose-500 font-medium block mt-1">
                                    {editErrors.amount}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Line 2: Category, Date & Time */}
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
                              <div className="sm:col-span-4">
                                <select
                                  value={editCategory}
                                  onChange={(e) => setEditCategory(e.target.value as Category)}
                                  className="w-full h-9 bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded-xl px-2.5 text-xs font-semibold text-slate-800 dark:text-zinc-200 focus:outline-none accent-input cursor-pointer"
                                >
                                  {CATEGORIES.map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="sm:col-span-4">
                                <input
                                  type="date"
                                  min="2026-11-01"
                                  max={effectiveMaxDate}
                                  value={editDate}
                                  onChange={(e) => setEditDate(e.target.value)}
                                  className="w-full h-9 bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded-xl px-2.5 text-xs font-mono font-semibold text-slate-800 dark:text-zinc-200 focus:outline-none accent-input cursor-pointer"
                                />
                                {editErrors.date && (
                                  <span className="text-[10px] text-rose-500 font-medium block mt-1">
                                    {editErrors.date}
                                  </span>
                                )}
                              </div>

                              <div className="sm:col-span-4">
                                <input
                                  type="time"
                                  value={editTime}
                                  max={editDate === todayISO ? getCurrentTimeHHMM() : undefined}
                                  title={
                                    editDate === todayISO
                                      ? `Edit time (up to current time: ${formatTimeDisplay(getCurrentTimeHHMM())})`
                                      : 'Edit time (00:00 to 23:59)'
                                  }
                                  onChange={(e) => setEditTime(e.target.value)}
                                  className="w-full h-9 bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded-xl px-2.5 text-xs font-mono font-semibold text-slate-800 dark:text-zinc-200 focus:outline-none accent-input cursor-pointer"
                                />
                                {editErrors.time && (
                                  <span className="text-[10px] text-rose-500 font-medium block mt-1">
                                    {editErrors.time}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 dark:text-zinc-500">
                              <Info className="w-3 h-3 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                              <span>Effective Nov 1, 2026 — Future dates &amp; Jan 2027+ locked.</span>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/80 dark:border-white/10">
                              <button
                                type="button"
                                onClick={handleCancelInlineEdit}
                                className="px-3 py-1.5 rounded-xl bg-slate-200/80 hover:bg-slate-300/80 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveInlineEdit(item)}
                                className="cta-accent-btn px-3.5 py-1.5 rounded-xl text-white font-bold text-xs transition-all cursor-pointer"
                              >
                                Save Changes
                              </button>
                            </div>
                          </div>
                        );
                      }

                      // Airy Daylight Bento Display Row
                      return (
                        <div
                          key={item.id}
                          className="relative flex items-center justify-between p-3.5 pl-4 sm:px-4 sm:pl-5 hover:bg-slate-50/90 dark:hover:bg-white/[0.03] transition-colors duration-150 group animate-fade-slide-in"
                        >
                          {/* Subtle 3px Left Category Accent Bar */}
                          <span
                            aria-hidden="true"
                            style={{ backgroundColor: catConfig.accentHex }}
                            className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full opacity-75 group-hover:opacity-100 transition-opacity"
                          />

                          {/* Left: Soft Pastel Category Tile + Bold Description & Meta */}
                          <div className="flex items-center gap-3.5 min-w-0 pr-3">
                            <div
                              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${catConfig.badgeBg} ${catConfig.border} ${catConfig.textColor}`}
                            >
                              {getCategoryIcon(item.category)}
                            </div>

                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate flex items-center gap-1.5">
                                <span className="truncate">{item.description}</span>
                                {isReadOnly && (
                                  <span title="Read-only record" className="text-slate-400">
                                    <Lock className="w-3 h-3 inline" />
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.2 rounded-full border ${catConfig.color}`}
                                >
                                  {item.category}
                                </span>

                                {(item.time ||
                                  (timeFeatureActive && item.date >= '2026-11-12' && item.createdAt)) && (
                                  <span className="font-mono text-[11px] text-slate-400 dark:text-zinc-400 inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-slate-400" />
                                    <span>
                                      {formatTimeDisplay(
                                        item.time,
                                        item.date >= '2026-11-12' ? item.createdAt : undefined
                                      )}
                                    </span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Right: Crisp Peso Amount & Hover Actions */}
                          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                            <div className="font-mono font-extrabold text-sm sm:text-base text-slate-900 dark:text-zinc-50 tabular-nums tracking-tight">
                              {formatCurrency(item.amount)}
                            </div>

                            {!isMonthLocked && (
                              <div className="flex items-center gap-0.5 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                                {permEdit.allowed && !isGroupLocked ? (
                                  <button
                                    type="button"
                                    onClick={() => handleStartInlineEdit(item)}
                                    aria-label="Edit expense inline"
                                    title="Edit expense"
                                    className="p-1.5 rounded-lg hover:bg-slate-200/80 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <span
                                    title={permEdit.reason || 'Locked period'}
                                    className="p-1.5 text-slate-300 dark:text-zinc-600 cursor-not-allowed"
                                  >
                                    <Lock className="w-3.5 h-3.5" />
                                  </span>
                                )}

                                {permDelete.allowed && !isGroupLocked ? (
                                  <button
                                    type="button"
                                    onClick={() => handlePromptDelete(item)}
                                    aria-label="Delete expense"
                                    title="Delete expense"
                                    className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/15 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ) : null}
                              </div>
                            )}

                            {isMonthLocked && (
                              <span
                                title="January 2027 onwards locked (Read-Only)"
                                className="text-slate-300 dark:text-zinc-600 p-1"
                              >
                                <Lock className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Accessible Custom Delete Confirmation Modal */}
      {expenseToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm animate-fade-slide-in"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/10 p-6 shadow-2xl space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>

            <div className="text-center space-y-1">
              <h3 id="delete-dialog-title" className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                Delete Expense?
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Are you sure you want to permanently delete{' '}
                <span className="font-bold text-slate-800 dark:text-zinc-200">
                  &ldquo;{expenseToDelete.description}&rdquo;
                </span>{' '}
                for{' '}
                <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">
                  {formatCurrency(expenseToDelete.amount)}
                </span>
                ? This action cannot be undone.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExpenseToDelete(null)}
                className="w-1/2 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Cancel (Esc)
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="w-1/2 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors shadow-xs cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
