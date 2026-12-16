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
    <section className="ios-card rounded-[22px] overflow-hidden">
      {/* Header Row: Clean iOS Section Heading + Count/Total Pill */}
      <div className="px-4 py-3.5 sm:px-5 sm:py-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[10px] bg-[#F2F2F7] dark:bg-[#2C2C2E] flex items-center justify-center text-[#1D1D1F] dark:text-[#F5F5F7]">
            <ReceiptText className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-[16px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7] tracking-[-0.02em] leading-tight">
              Transaction History
            </h2>
            <p className="text-[12px] font-medium text-[#86868B] dark:text-[#98989D]">
              Grouped by date &amp; College week
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[12px] tabular-nums">
          <span className="text-[#86868B] dark:text-[#98989D] font-medium">
            {filteredExpenses.length} {filteredExpenses.length === 1 ? 'entry' : 'entries'}
          </span>
          <span className="text-black/20 dark:text-white/20">·</span>
          <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold tracking-[-0.015em]">
            {formatCurrency(filteredTotal)}
          </span>
        </div>
      </div>

      {/* January 2027 Onwards Strict Lock Banner */}
      {isMonthLocked && (
        <div className="mx-4 sm:mx-5 mb-3 p-3 rounded-[14px] bg-[#FF9500]/12 dark:bg-[#FF9F0A]/16 flex items-center gap-2.5 text-[12px] text-[#B86800] dark:text-[#FF9F0A]">
          <Lock className="w-4 h-4 shrink-0" />
          <span className="font-semibold">
            January 2027 onwards is strictly locked (Read-only). Editing and deletion are disabled.
          </span>
        </div>
      )}

      {/* Compact Inline iOS Filter Toolbar */}
      <div className="border-y border-black/[0.06] dark:border-white/[0.08] px-4 sm:px-5 py-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {/* Compact iOS Search Bar */}
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#86868B] dark:text-[#98989D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search history…"
              aria-label="Filter transaction history by keyword"
              className="w-full h-9 bg-[#F2F2F7] focus:bg-white dark:bg-[#2C2C2E] dark:focus:bg-[#3A3A3C] rounded-[11px] pl-8 pr-7 text-[13px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] dark:placeholder:text-[#98989D] focus:outline-none ios-input transition-all duration-200"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-1.5 h-9 px-3 rounded-[11px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[12px] text-[#1D1D1F] dark:text-[#F5F5F7] shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#86868B] dark:text-[#98989D] shrink-0" />
            <select
              value={sortBy}
              aria-label="Sort transactions"
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'
                )
              }
              className="bg-transparent text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none cursor-pointer"
            >
              <option value="date-desc">Newest First</option>
              <option value="date-asc">Oldest First</option>
              <option value="amount-desc">Highest Amount</option>
              <option value="amount-asc">Lowest Amount</option>
            </select>
          </div>
        </div>

        {/* iOS Segmented Category Filter Strip */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[12px] bg-[#E5E5EA]/75 dark:bg-[#2C2C2E]">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`text-[12px] px-3 py-1 rounded-[9px] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 cursor-pointer font-semibold ${
              selectedCategory === 'All'
                ? 'bg-white dark:bg-[#636366] text-[#1D1D1F] dark:text-white shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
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
                className={`inline-flex items-center gap-1.5 text-[12px] px-2.5 py-1 rounded-[9px] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 cursor-pointer font-semibold ${
                  isSelected
                    ? 'bg-white dark:bg-[#636366] text-[#1D1D1F] dark:text-white shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: config.accentHex }}
                />
                <span>{cat}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Itemized iOS Inset Grouped Transaction Feed */}
      <div className="p-4 sm:p-5">
        {filteredExpenses.length === 0 ? (
          <div className="rounded-[18px] bg-[#F2F2F7] dark:bg-[#2C2C2E] p-10 text-center space-y-2">
            <div className="w-11 h-11 rounded-[14px] bg-white dark:bg-[#1C1C1E] text-[#86868B] mx-auto flex items-center justify-center shadow-xs">
              <Search className="w-5 h-5" />
            </div>
            <h4 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              No matching transactions
            </h4>
            <p className="text-[13px] text-[#86868B] dark:text-[#98989D] max-w-sm mx-auto">
              {searchQuery || selectedCategory !== 'All'
                ? 'Try clearing your search or category filter.'
                : 'No expenses logged for this month yet. Add your first entry above.'}
            </p>
            {(searchQuery || selectedCategory !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="mt-2 text-[13px] font-semibold px-4 py-1.5 rounded-full ios-cta-btn text-white active:scale-95 cursor-pointer"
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
                  {/* Friendly iOS Section Header + College Week Tag */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {label}
                      </span>
                      <span className="text-[12px] font-medium text-[#86868B] dark:text-[#98989D] tabular-nums">
                        {subLabel}
                      </span>
                      {customWeek && (
                        <span
                          className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-primary)',
                          }}
                        >
                          {customWeek.label}
                        </span>
                      )}
                      {isGroupLocked && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FF9500]/12 dark:bg-[#FF9F0A]/16 text-[#B86800] dark:text-[#FF9F0A]">
                          <Lock className="w-2.5 h-2.5" />
                          <span>Read-only</span>
                        </span>
                      )}
                    </div>

                    <div className="text-[12px] font-medium text-[#86868B] dark:text-[#98989D] tabular-nums">
                      Daily{' '}
                      <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold tracking-[-0.015em]">
                        {formatCurrency(group.subtotal)}
                      </span>
                    </div>
                  </div>

                  {/* Inset Grouped Rows with Clean Hairline Dividers */}
                  <div className="rounded-[18px] bg-[#F2F2F7]/55 dark:bg-[#2C2C2E]/65 divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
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
                            className="p-4 bg-white dark:bg-[#1C1C1E] space-y-3 animate-fade-slide-in"
                          >
                            <div className="text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center justify-between">
                              <span>Edit Transaction</span>
                              <span className="text-[11px] font-medium text-[#86868B] dark:text-[#98989D] hidden sm:inline">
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
                                  className="w-full h-10 bg-[#F2F2F7] focus:bg-white dark:bg-[#2C2C2E] dark:focus:bg-[#3A3A3C] rounded-[12px] px-3 text-[14px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none ios-input"
                                  placeholder="Description (min 3 chars)"
                                  autoFocus
                                />
                                {editErrors.description && (
                                  <span className="text-[11px] text-[#FF3B30] font-medium block mt-1">
                                    {editErrors.description}
                                  </span>
                                )}
                              </div>

                              <div className="sm:col-span-5">
                                <div className="relative">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#86868B] font-semibold text-[14px]">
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
                                    className="w-full h-10 bg-[#F2F2F7] focus:bg-white dark:bg-[#2C2C2E] dark:focus:bg-[#3A3A3C] rounded-[12px] pl-7 pr-3 text-[14px] font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none ios-input"
                                    placeholder="0.00"
                                  />
                                </div>
                                {editErrors.amount && (
                                  <span className="text-[11px] text-[#FF3B30] font-medium block mt-1">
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
                                  className="w-full h-10 bg-[#F2F2F7] focus:bg-white dark:bg-[#2C2C2E] dark:focus:bg-[#3A3A3C] rounded-[12px] px-3 text-[13px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none ios-input cursor-pointer"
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
                                  className="w-full h-10 bg-[#F2F2F7] focus:bg-white dark:bg-[#2C2C2E] dark:focus:bg-[#3A3A3C] rounded-[12px] px-3 text-[13px] font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none ios-input cursor-pointer"
                                />
                                {editErrors.date && (
                                  <span className="text-[11px] text-[#FF3B30] font-medium block mt-1">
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
                                  className="w-full h-10 bg-[#F2F2F7] focus:bg-white dark:bg-[#2C2C2E] dark:focus:bg-[#3A3A3C] rounded-[12px] px-3 text-[13px] font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none ios-input cursor-pointer"
                                />
                                {editErrors.time && (
                                  <span className="text-[11px] text-[#FF3B30] font-medium block mt-1">
                                    {editErrors.time}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 text-[11px] text-[#86868B] dark:text-[#98989D]">
                              <Info className="w-3 h-3 shrink-0" style={{ color: 'var(--ios-accent)' }} />
                              <span>Effective Nov 1, 2026 · Future dates &amp; Jan 2027+ locked</span>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                              <button
                                type="button"
                                onClick={handleCancelInlineEdit}
                                className="px-3.5 py-1.5 rounded-[11px] bg-[#F2F2F7] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:hover:bg-[#3A3A3C] text-[#1D1D1F] dark:text-[#F5F5F7] text-[13px] font-semibold transition-colors cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveInlineEdit(item)}
                                className="ios-cta-btn px-4 py-1.5 rounded-[11px] text-white font-semibold text-[13px] active:scale-95 cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        );
                      }

                      // iOS Inset Grouped Transaction Row
                      return (
                        <div
                          key={item.id}
                          className="relative flex items-center justify-between px-3.5 py-3 sm:px-4 hover:bg-black/[0.025] dark:hover:bg-white/[0.04] transition-colors duration-150 group animate-fade-slide-in"
                        >
                          {/* Left: Crisp iOS Squircle Category Icon + Description & Meta */}
                          <div className="flex items-center gap-3 min-w-0 pr-3">
                            <div
                              className={`w-10 h-10 rounded-[11px] flex items-center justify-center shrink-0 ${catConfig.badgeBg} ${catConfig.textColor}`}
                            >
                              {getCategoryIcon(item.category)}
                            </div>

                            <div className="min-w-0">
                              <div className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] truncate flex items-center gap-1.5">
                                <span className="truncate">{item.description}</span>
                                {isReadOnly && (
                                  <span title="Read-only record" className="text-[#86868B]">
                                    <Lock className="w-3 h-3 inline" />
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#86868B] dark:text-[#98989D] mt-0.5">
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.2 rounded-full ${catConfig.color}`}
                                >
                                  {item.category}
                                </span>

                                {(item.time ||
                                  (timeFeatureActive && item.date >= '2026-11-12' && item.createdAt)) && (
                                  <span className="text-[12px] text-[#86868B] dark:text-[#98989D] tabular-nums inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3 opacity-75" />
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

                          {/* Right: Crisp Apple Sans Peso Amount & Actions */}
                          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                            <div className="font-semibold text-[15px] tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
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
                                    className="p-1.5 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.10] text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white transition-colors cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <span
                                    title={permEdit.reason || 'Locked period'}
                                    className="p-1.5 text-[#86868B]/40 cursor-not-allowed"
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
                                    className="p-1.5 rounded-full hover:bg-[#FF3B30]/12 text-[#86868B] hover:text-[#FF3B30] dark:hover:text-[#FF453A] transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ) : null}
                              </div>
                            )}

                            {isMonthLocked && (
                              <span
                                title="January 2027 onwards locked (Read-only)"
                                className="text-[#86868B]/50 p-1"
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

      {/* Accessible iOS Alert-Style Delete Confirmation Dialog */}
      {expenseToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 dark:bg-black/70 backdrop-blur-md animate-fade-slide-in"
        >
          <div className="w-full max-w-sm rounded-[24px] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl shadow-[0_24px_60px_rgba(0,0,0,0.22)] ring-1 ring-black/[0.06] dark:ring-white/[0.10] p-6 space-y-4">
            <div className="w-11 h-11 rounded-[14px] bg-[#FF3B30]/12 dark:bg-[#FF453A]/18 text-[#FF3B30] dark:text-[#FF453A] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>

            <div className="text-center space-y-1">
              <h3
                id="delete-dialog-title"
                className="text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                Delete Expense?
              </h3>
              <p className="text-[13px] text-[#86868B] dark:text-[#98989D]">
                Are you sure you want to permanently delete{' '}
                <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  &ldquo;{expenseToDelete.description}&rdquo;
                </span>{' '}
                for{' '}
                <span className="font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {formatCurrency(expenseToDelete.amount)}
                </span>
                ? This action cannot be undone.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setExpenseToDelete(null)}
                className="w-1/2 py-2.5 rounded-[12px] text-[14px] font-semibold bg-[#F2F2F7] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:hover:bg-[#3A3A3C] text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="w-1/2 py-2.5 rounded-[12px] text-[14px] font-semibold bg-[#FF3B30] hover:bg-[#E02E24] text-white transition-all active:scale-[0.98] cursor-pointer"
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
