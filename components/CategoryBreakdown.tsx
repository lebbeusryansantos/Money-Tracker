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
    <div className="ios-card rounded-[22px] p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PieChart className="w-4 h-4" style={{ color: 'var(--ios-accent)' }} />
          <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Category Breakdown
          </h3>
        </div>
        <span className="text-[12px] font-medium text-[#86868B] dark:text-[#98989D] tabular-nums">
          {activeCategories.length} active
        </span>
      </div>

      {/* Apple Storage-Style Segmented Colorful Bar */}
      {totalMonthlySpent > 0 ? (
        <div className="space-y-3">
          {/* Interactive Hover Readout */}
          <div className="min-h-[34px] flex items-center justify-between px-3 py-1.5 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[12px]">
            {hoveredSummary ? (
              <>
                <span className="flex items-center gap-2 text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{
                      backgroundColor: CATEGORY_CONFIG[hoveredSummary.category].accentHex,
                    }}
                  />
                  <span>{hoveredSummary.category}</span>
                </span>
                <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold tracking-[-0.015em] tabular-nums">
                  {formatCurrency(hoveredSummary.total)}{' '}
                  <span className="text-[#86868B] dark:text-[#98989D] font-medium">
                    ({hoveredSummary.percentage}%)
                  </span>
                </span>
              </>
            ) : (
              <>
                <span className="text-[#86868B] dark:text-[#98989D] font-medium">
                  Hover a segment to inspect
                </span>
                <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-semibold tracking-[-0.015em] tabular-nums">
                  {formatCurrency(totalMonthlySpent)}
                </span>
              </>
            )}
          </div>

          {/* Crisp Segmented Horizontal Bar */}
          <div className="w-full h-3.5 rounded-full flex gap-[3px] bg-[#F2F2F7] dark:bg-[#2C2C2E] p-[2.5px]">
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
                  className={`h-full rounded-full transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus:outline-none ${
                    isHovered ? 'scale-y-125 brightness-105' : isDimmed ? 'opacity-35' : 'opacity-100'
                  }`}
                />
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-[#86868B] dark:text-[#98989D]">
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
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: config.accentHex }}
                  />
                  <span
                    className={
                      isHovered
                        ? 'text-[#1D1D1F] dark:text-white font-semibold'
                        : 'font-medium text-[#1D1D1F]/80 dark:text-[#F5F5F7]/80'
                    }
                  >
                    {item.category}
                  </span>
                  <span className="tabular-nums">{item.percentage}%</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-5 rounded-[16px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-center space-y-1">
          <p className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            No category activity
          </p>
          <p className="text-[12px] text-[#86868B] dark:text-[#98989D]">
            Log an expense to see your category breakdown.
          </p>
        </div>
      )}

      {/* iOS Inset Grouped Category Rows */}
      <div className="rounded-[16px] bg-[#F2F2F7]/70 dark:bg-[#2C2C2E]/70 divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
        {categories.map((item) => {
          const config = CATEGORY_CONFIG[item.category];
          const hasSpend = item.total > 0;
          const isHovered = hoveredCat === item.category;

          return (
            <div
              key={item.category}
              onMouseEnter={() => hasSpend && setHoveredCat(item.category)}
              onMouseLeave={() => setHoveredCat(null)}
              className={`px-3 py-2.5 transition-colors duration-150 ${
                hasSpend
                  ? isHovered
                    ? 'bg-black/[0.03] dark:bg-white/[0.05]'
                    : ''
                  : 'opacity-45'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-7 h-7 rounded-[9px] flex items-center justify-center ${config.badgeBg} ${config.textColor}`}
                  >
                    {getCategoryIcon(item.category)}
                  </div>
                  <div>
                    <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {item.category}
                    </span>
                    <span className="text-[11px] text-[#86868B] dark:text-[#98989D] tabular-nums ml-1.5">
                      {item.count} {item.count === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
                    {formatCurrency(item.total)}
                  </span>
                  <span className="text-[11px] font-medium text-[#86868B] dark:text-[#98989D] tabular-nums w-9 text-right">
                    {item.percentage}%
                  </span>
                </div>
              </div>

              <div className="w-full bg-black/[0.06] dark:bg-white/[0.08] h-1.5 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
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
