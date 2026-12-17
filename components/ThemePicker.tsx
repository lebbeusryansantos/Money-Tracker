'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Palette, Check, X, Sun, Moon } from 'lucide-react';

export type StudioThemeId =
  | 'sky-glass'
  | 'matcha-cream'
  | 'sunset-blush'
  | 'midnight-oled'
  | 'cyber-emerald';

interface StudioThemeDefinition {
  id: StudioThemeId;
  name: string;
  subtitle: string;
  mode: 'light' | 'dark';
  canvasBg: string;
  meshPreview: string;
  heroPreview: string;
  cardPreviewBg: string;
  accentHex: string;
  themeColor: string;
}

const THEME_STORAGE_KEY = 'money_tracker_theme_studio_v1';

export const STUDIO_THEMES: StudioThemeDefinition[] = [
  {
    id: 'sky-glass',
    name: 'iOS Sky Glass',
    subtitle: 'Pastel sky, periwinkle & mint glass',
    mode: 'light',
    canvasBg: '#EAF1FB',
    meshPreview:
      'radial-gradient(circle at 20% 20%, #38BDF8 0%, transparent 55%), radial-gradient(circle at 82% 28%, #818CF8 0%, transparent 55%), radial-gradient(circle at 60% 85%, #34D399 0%, transparent 55%), #EAF1FB',
    heroPreview: 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
    cardPreviewBg: 'rgba(255,255,255,0.82)',
    accentHex: '#007AFF',
    themeColor: '#EAF1FB',
  },
  {
    id: 'matcha-cream',
    name: 'Warm Matcha & Cream',
    subtitle: 'Cozy cream, soft peach & sage ivory',
    mode: 'light',
    canvasBg: '#F7F3EC',
    meshPreview:
      'radial-gradient(circle at 20% 20%, #FBBF86 0%, transparent 55%), radial-gradient(circle at 82% 28%, #6EBF95 0%, transparent 55%), radial-gradient(circle at 55% 85%, #FDE09B 0%, transparent 55%), #F7F3EC',
    heroPreview: 'linear-gradient(135deg, #1B6B50 0%, #47A884 100%)',
    cardPreviewBg: 'rgba(255,252,246,0.86)',
    accentHex: '#1F7A5A',
    themeColor: '#F7F3EC',
  },
  {
    id: 'sunset-blush',
    name: 'Sunset Blush',
    subtitle: 'Soft rose, lavender & apricot daylight',
    mode: 'light',
    canvasBg: '#FBF1F5',
    meshPreview:
      'radial-gradient(circle at 18% 22%, #FB7185 0%, transparent 55%), radial-gradient(circle at 82% 25%, #C084FC 0%, transparent 55%), radial-gradient(circle at 58% 85%, #FDBA74 0%, transparent 55%), #FBF1F5',
    heroPreview: 'linear-gradient(135deg, #FF6B4A 0%, #FF2D55 55%, #E83E8C 100%)',
    cardPreviewBg: 'rgba(255,255,255,0.82)',
    accentHex: '#E6294D',
    themeColor: '#FBF1F5',
  },
  {
    id: 'midnight-oled',
    name: 'Midnight OLED',
    subtitle: 'Sapphire & indigo aurora on deep dark',
    mode: 'dark',
    canvasBg: '#05060A',
    meshPreview:
      'radial-gradient(circle at 20% 20%, #2563EB 0%, transparent 58%), radial-gradient(circle at 82% 30%, #6366F1 0%, transparent 58%), radial-gradient(circle at 55% 88%, #8B5CF6 0%, transparent 58%), #05060A',
    heroPreview: 'linear-gradient(135deg, #0A84FF 0%, #6D28D9 100%)',
    cardPreviewBg: 'rgba(28,28,30,0.85)',
    accentHex: '#0A84FF',
    themeColor: '#05060A',
  },
  {
    id: 'cyber-emerald',
    name: 'Cyber Emerald',
    subtitle: 'Luminous mint & teal aurora obsidian',
    mode: 'dark',
    canvasBg: '#040B0A',
    meshPreview:
      'radial-gradient(circle at 20% 20%, #10B981 0%, transparent 58%), radial-gradient(circle at 82% 30%, #14B8A6 0%, transparent 58%), radial-gradient(circle at 55% 88%, #06B6D4 0%, transparent 58%), #040B0A',
    heroPreview: 'linear-gradient(135deg, #059669 0%, #0891B2 100%)',
    cardPreviewBg: 'rgba(18,28,26,0.86)',
    accentHex: '#34D399',
    themeColor: '#040B0A',
  },
];

function isValidThemeId(value: string | null): value is StudioThemeId {
  return (
    value === 'sky-glass' ||
    value === 'matcha-cream' ||
    value === 'sunset-blush' ||
    value === 'midnight-oled' ||
    value === 'cyber-emerald'
  );
}

function readStoredTheme(): StudioThemeId {
  if (typeof window === 'undefined') return 'sky-glass';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidThemeId(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'sky-glass';
}

function applyThemeToDocument(themeId: StudioThemeId) {
  if (typeof document === 'undefined') return;
  const def = STUDIO_THEMES.find((t) => t.id === themeId) ?? STUDIO_THEMES[0];
  document.documentElement.setAttribute('data-theme', def.id);
  if (def.mode === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', def.themeColor);
  }
}

export default function ThemePicker() {
  const isMounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const [activeTheme, setActiveTheme] = useState<StudioThemeId>(readStoredTheme);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    applyThemeToDocument(activeTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, activeTheme);
    } catch {
      // Ignore storage write errors
    }
  }, [activeTheme]);

  // Close on Escape or outside click (desktop popover)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const currentDef =
    STUDIO_THEMES.find((t) => t.id === (isMounted ? activeTheme : 'sky-glass')) ??
    STUDIO_THEMES[0];

  const handleSelectTheme = (id: StudioThemeId) => {
    applyThemeToDocument(id);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, id);
    } catch {
      // Ignore storage errors
    }
    setActiveTheme(id);
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Sleek Single Header Theme Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={`Open Theme Studio (Current: ${currentDef.name})`}
        className="ios-subtle-interactive inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] active:scale-95 cursor-pointer"
      >
        <span
          className="w-3.5 h-3.5 rounded-full shrink-0 ring-1 ring-black/10 dark:ring-white/20"
          style={{ background: currentDef.heroPreview }}
        />
        <Palette className="w-3.5 h-3.5 text-[#6E7685] dark:text-[#98989D] hidden sm:inline" />
        <span>Theme</span>
      </button>

      {/* Theme Studio: Desktop Popover + Mobile Slide-Up Bottom Sheet */}
      {isOpen && (
        <>
          {/* Mobile Backdrop Scrim */}
          <div
            aria-hidden="true"
            onClick={() => setIsOpen(false)}
            className="sm:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-sm animate-fade-slide-in"
          />

          <div
            role="dialog"
            aria-label="Theme Studio"
            className="fixed inset-x-0 bottom-0 z-50 sm:inset-auto sm:absolute sm:right-0 sm:top-full sm:mt-2.5 sm:w-[348px] rounded-t-[28px] sm:rounded-[24px] bg-white/94 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl border-t sm:border border-white/80 dark:border-white/12 shadow-[0_-12px_40px_rgba(0,0,0,0.16)] sm:shadow-[0_20px_50px_rgba(15,23,42,0.18)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.7)] p-4 sm:p-4 animate-sheet-up sm:animate-fade-slide-in"
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mb-3" />

            {/* Studio Header */}
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <div
                  className="w-7 h-7 rounded-[9px] flex items-center justify-center text-white"
                  style={{ background: currentDef.heroPreview }}
                >
                  <Palette className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-[14px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] leading-tight">
                    Theme Studio
                  </h3>
                  <p className="text-[11px] font-medium text-[#6E7685] dark:text-[#98989D]">
                    5 atmospheric light &amp; dark palettes
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close Theme Studio"
                className="w-7 h-7 rounded-full flex items-center justify-center bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#6E7685] dark:text-[#98989D] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 5 Theme Visual Preview Cards */}
            <div className="space-y-2 max-h-[65vh] sm:max-h-[420px] overflow-y-auto no-scrollbar pb-2 sm:pb-0">
              {STUDIO_THEMES.map((theme) => {
                const isSelected = activeTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleSelectTheme(theme.id)}
                    aria-pressed={isSelected}
                    style={
                      isSelected
                        ? {
                            borderColor: theme.accentHex,
                            boxShadow: `0 0 0 2px ${theme.accentHex}28`,
                          }
                        : undefined
                    }
                    className={`w-full flex items-center gap-3 p-2.5 rounded-[16px] border text-left transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] cursor-pointer ${
                      isSelected
                        ? 'bg-black/[0.03] dark:bg-white/[0.07]'
                        : 'bg-black/[0.02] hover:bg-black/[0.045] dark:bg-white/[0.03] dark:hover:bg-white/[0.06] border-transparent'
                    }`}
                  >
                    {/* Visual Mini-Wallpaper + Hero + Card Preview Thumbnail */}
                    <div
                      className="w-14 h-11 rounded-[11px] p-1.5 flex flex-col justify-between shrink-0 ring-1 ring-black/10 dark:ring-white/15 overflow-hidden"
                      style={{ background: theme.meshPreview }}
                    >
                      <div
                        className="w-full h-3.5 rounded-[5px] shadow-2xs"
                        style={{ background: theme.heroPreview }}
                      />
                      <div
                        className="w-full h-3.5 rounded-[5px]"
                        style={{ backgroundColor: theme.cardPreviewBg }}
                      />
                    </div>

                    {/* Theme Name & Subtitle */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                          {theme.name}
                        </span>
                        <span
                          className={`inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                            theme.mode === 'dark'
                              ? 'bg-zinc-800 text-zinc-200 dark:bg-white/12 dark:text-zinc-200'
                              : 'bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300'
                          }`}
                        >
                          {theme.mode === 'dark' ? (
                            <Moon className="w-2.5 h-2.5" />
                          ) : (
                            <Sun className="w-2.5 h-2.5" />
                          )}
                          <span>{theme.mode === 'dark' ? 'Dark' : 'Light'}</span>
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-[#6E7685] dark:text-[#98989D] truncate mt-0.5">
                        {theme.subtitle}
                      </p>
                    </div>

                    {/* Active Checkmark */}
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                        isSelected
                          ? 'text-white scale-100'
                          : 'border border-black/15 dark:border-white/20 scale-90 opacity-40'
                      }`}
                      style={isSelected ? { backgroundColor: theme.accentHex } : undefined}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
