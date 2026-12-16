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
    <div className="glass-card bg-zinc-900/60 backdrop-blur-xl border border-white/10 rounded-xl p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PieChart className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
            Category Breakdown
          </h3>
        </div>
        <span className="text-xs font-mono text-zinc-400">
          {activeCategories.length} active {activeCategories.length === 1 ? 'category' : 'categories'}
        </span>
      </div>

      {/* Apple-Style Segmented Glowing Stacked Bar with Interactive Hover Tooltip */}
      {totalMonthlySpent > 0 ? (
        <div className="space-y-2.5">
          {/* Interactive Hover Readout / Tooltip Pill */}
          <div className="min-h-[26px] flex items-center justify-between px-2.5 py-1 rounded-lg bg-zinc-950/75 border border-white/[0.06] text-[11px] font-mono">
            {hoveredSummary ? (
              <>
                <span className="flex items-center gap-1.5 text-zinc-200 font-medium">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor: CATEGORY_CONFIG[hoveredSummary.category].accentHex,
                      boxShadow: `0 0 8px ${CATEGORY_CONFIG[hoveredSummary.category].glowHex}`,
                    }}
                  />
                  <span>{hoveredSummary.category}</span>
                </span>
                <span className="text-zinc-100 font-semibold tabular-nums">
                  {formatCurrency(hoveredSummary.total)}{' '}
                  <span className="text-zinc-400 font-normal">({hoveredSummary.percentage}%)</span>
                </span>
              </>
            ) : (
              <>
                <span className="text-zinc-500">Hover a segment to inspect</span>
                <span className="text-zinc-300 font-semibold tabular-nums">
                  {formatCurrency(totalMonthlySpent)}
                </span>
              </>
            )}
          </div>

          {/* Segmented Horizontal Stacked Bar */}
          <div className="w-full h-3.5 rounded-full flex gap-[3px] bg-zinc-950/90 border border-white/[0.08] p-[3px] shadow-inner">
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
                    width: `${Math.max(item.percentage, 2)}%`,
                    backgroundColor: config.accentHex,
                    boxShadow: isHovered
                      ? `0 0 14px 1px ${config.glowHex}`
                      : `0 0 8px -2px ${config.glowHex}`,
                  }}
                  className={`h-full rounded-full transition-all duration-200 cursor-pointer focus:outline-none ${
                    isHovered ? 'scale-y-125 brightness-110' : isDimmed ? 'opacity-35' : 'opacity-95'
                  }`}
                />
              );
            })}
          </div>

          {/* Compact Jewel-Tone Legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400">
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
                    hoveredCat && !isHovered ? 'opacity-45' : 'opacity-100'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor: config.accentHex,
                      boxShadow: `0 0 6px ${config.glowHex}`,
                    }}
                  />
                  <span className={isHovered ? 'text-zinc-100 font-medium' : ''}>{item.category}</span>
                  <span className="font-mono text-zinc-500">{item.percentage}%</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-lg bg-zinc-950/40 border border-white/[0.06] text-center space-y-1">
          <p className="text-xs font-medium text-zinc-400">No category activity</p>
          <p className="text-[11px] text-zinc-600">Zero expenses recorded for this month.</p>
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
              className={`p-2.5 rounded-lg border transition-all duration-150 ${
                hasSpend
                  ? isHovered
                    ? 'bg-zinc-900/90 border-white/[0.18] shadow-sm'
                    : 'bg-zinc-950/60 border-white/[0.06] hover:border-white/[0.12]'
                  : 'bg-zinc-950/20 border-white/[0.04] opacity-40'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-6 h-6 rounded-md flex items-center justify-center border ${config.badgeBg} ${config.border} ${config.textColor}`}
                  >
                    {getCategoryIcon(item.category)}
                  </div>
                  <div>
                    <span className="text-xs font-medium text-zinc-200">
                      {item.category}
                    </span>
                    <span className="text-[11px] text-zinc-500 font-mono ml-2">
                      {item.count} {item.count === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-zinc-100 tabular-nums">
                    {formatCurrency(item.total)}
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500 w-10 text-right">
                    {item.percentage}%
                  </span>
                </div>
              </div>

              {/* Individual Progress bar */}
              <div className="w-full bg-zinc-900/90 h-1.5 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${item.percentage}%`,
                    backgroundColor: config.accentHex,
                    boxShadow: hasSpend ? `0 0 8px ${config.glowHex}` : 'none',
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
