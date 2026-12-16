'use client';

import React, { useState } from 'react';
import { CategorySummary, Category } from '@/lib/types';
import { CATEGORY_CONFIG, formatCurrency } from '@/lib/utils';
import {
  PieChart,
  UtensilsCrossed,
  Car,
  ShoppingBag,
  Film,
  Zap,
  MoreHorizontal,
} from 'lucide-react';

interface CategoryBreakdownProps {
  categories: CategorySummary[];
  totalMonthlySpent: number;
}

export default function CategoryBreakdown({
  categories,
  totalMonthlySpent,
}: CategoryBreakdownProps) {
  const [hoveredCat, setHoveredCat] = useState<Category | null>(null);

  const getCategoryIcon = (cat: Category) => {
    switch (cat) {
      case 'Food':
        return <UtensilsCrossed className="w-3.5 h-3.5" />;
      case 'Transportation':
        return <Car className="w-3.5 h-3.5" />;
      case 'Shopping':
        return <ShoppingBag className="w-3.5 h-3.5" />;
      case 'Entertainment':
        return <Film className="w-3.5 h-3.5" />;
      case 'Utilities':
        return <Zap className="w-3.5 h-3.5" />;
      default:
        return <MoreHorizontal className="w-3.5 h-3.5" />;
    }
  };

  const activeCategories = categories.filter((c) => c.total > 0);
  const hoveredSummary = hoveredCat
    ? activeCategories.find((c) => c.category === hoveredCat) ?? null
    : null;

  return (
    <div className="bento-card rounded-3xl p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PieChart className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-zinc-200">
            Category Breakdown
          </h3>
        </div>
        <span className="text-xs font-mono font-semibold text-slate-500 dark:text-zinc-400">
          {activeCategories.length} active
        </span>
      </div>

      {/* Apple-Style Segmented Colorful Stacked Bar with Interactive Hover Inspection */}
      {totalMonthlySpent > 0 ? (
        <div className="space-y-3">
          {/* Interactive Hover Readout Pill */}
          <div className="min-h-[30px] flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-zinc-950/75 border border-slate-200/80 dark:border-white/10 text-xs font-mono">
            {hoveredSummary ? (
              <>
                <span className="flex items-center gap-2 text-slate-800 dark:text-zinc-100 font-semibold">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{
                      backgroundColor: CATEGORY_CONFIG[hoveredSummary.category].accentHex,
                    }}
                  />
                  <span>{hoveredSummary.category}</span>
                </span>
                <span className="text-slate-900 dark:text-zinc-50 font-bold tabular-nums">
                  {formatCurrency(hoveredSummary.total)}{' '}
                  <span className="text-slate-500 dark:text-zinc-400 font-medium">
                    ({hoveredSummary.percentage}%)
                  </span>
                </span>
              </>
            ) : (
              <>
                <span className="text-slate-500 dark:text-zinc-400 text-[11px]">
                  Hover a segment to inspect
                </span>
                <span className="text-slate-900 dark:text-zinc-100 font-bold tabular-nums">
                  {formatCurrency(totalMonthlySpent)}
                </span>
              </>
            )}
          </div>

          {/* Bold Segmented Horizontal Stacked Bar */}
          <div className="w-full h-4 rounded-full flex gap-[3px] bg-slate-100 dark:bg-zinc-950 border border-slate-200/80 dark:border-white/10 p-[3px]">
            {activeCategories.map((item) => {
              const config = CATEGORY_CONFIG[item.category];
              const isHovered = hoveredCat === item.category;
              const isDimmed = hoveredCat !== null && !isHovered;

              return (
                <button
                  key={item.category}
                  type="button"
                  onMouseEnter={() => setHoveredCat(item.category)}
                  onMouseLeave={() => setHoveredCat(null)}
                  onFocus={() => setHoveredCat(item.category)}
                  onBlur={() => setHoveredCat(null)}
                  aria-label={`${item.category}: ${formatCurrency(item.total)} (${item.percentage}%)`}
                  title={`${item.category}: ${formatCurrency(item.total)} (${item.percentage}%)`}
                  style={{
                    width: `${Math.max(item.percentage, 3)}%`,
                    backgroundColor: config.accentHex,
                  }}
                  className={`h-full rounded-full transition-all duration-200 cursor-pointer focus:outline-none ${
                    isHovered ? 'scale-y-125 brightness-110' : isDimmed ? 'opacity-35' : 'opacity-95'
                  }`}
                />
              );
            })}
          </div>

          {/* Crisp Category Legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-600 dark:text-zinc-400">
            {activeCategories.map((item) => {
              const config = CATEGORY_CONFIG[item.category];
              const isHovered = hoveredCat === item.category;
              return (
                <button
                  key={item.category}
                  type="button"
                  onMouseEnter={() => setHoveredCat(item.category)}
                  onMouseLeave={() => setHoveredCat(null)}
                  className={`flex items-center gap-1.5 transition-opacity cursor-pointer ${
                    hoveredCat && !isHovered ? 'opacity-40' : 'opacity-100'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: config.accentHex }}
                  />
                  <span className={isHovered ? 'text-slate-900 dark:text-white font-bold' : 'font-medium'}>
                    {item.category}
                  </span>
                  <span className="font-mono text-slate-400 dark:text-zinc-500">
                    {item.percentage}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-zinc-950/40 border border-slate-200/70 dark:border-white/5 text-center space-y-1">
          <p className="text-xs font-bold text-slate-600 dark:text-zinc-300">No category activity</p>
          <p className="text-[11px] text-slate-400 dark:text-zinc-500">
            Log an expense to see your colorful category split.
          </p>
        </div>
      )}

      {/* Itemized Categories List */}
      <div className="space-y-2">
        {categories.map((item) => {
          const config = CATEGORY_CONFIG[item.category];
          const hasSpend = item.total > 0;
          const isHovered = hoveredCat === item.category;

          return (
            <div
              key={item.category}
              onMouseEnter={() => hasSpend && setHoveredCat(item.category)}
              onMouseLeave={() => setHoveredCat(null)}
              className={`p-2.5 rounded-2xl border transition-all duration-150 ${
                hasSpend
                  ? isHovered
                    ? 'bg-slate-50 dark:bg-zinc-800/80 border-slate-300 dark:border-white/20 shadow-xs'
                    : 'bg-slate-50/60 dark:bg-zinc-950/50 border-slate-200/70 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/15'
                  : 'bg-slate-50/30 dark:bg-zinc-950/20 border-slate-100 dark:border-white/5 opacity-45'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center border ${config.badgeBg} ${config.border} ${config.textColor}`}
                  >
                    {getCategoryIcon(item.category)}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                      {item.category}
                    </span>
                    <span className="text-[11px] text-slate-400 dark:text-zinc-500 font-mono ml-2">
                      {item.count} {item.count === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                    {formatCurrency(item.total)}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400 dark:text-zinc-500 w-10 text-right">
                    {item.percentage}%
                  </span>
                </div>
              </div>

              <div className="w-full bg-slate-200/70 dark:bg-zinc-900 h-1.5 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${item.percentage}%`,
                    backgroundColor: config.accentHex,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
