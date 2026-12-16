'use client';

import React, { useState, useEffect } from 'react';
import { Sun, Moon } from 'lucide-react';

export type MoodTheme = 'mint' | 'lavender' | 'coral';
export type ColorMode = 'light' | 'dark';

const MOOD_STORAGE_KEY = 'money_tracker_mood_v2';
const THEME_STORAGE_KEY = 'money_tracker_theme_v1';

const MOODS: {
  id: MoodTheme;
  label: string;
  dotStyle: string;
  glowColor: string;
}[] = [
  {
    id: 'mint',
    label: 'Fresh Mint',
    dotStyle: 'linear-gradient(135deg, #10b981 0%, #06b6d4 100%)',
    glowColor: 'rgba(16, 185, 129, 0.50)',
  },
  {
    id: 'lavender',
    label: 'Royal Lavender',
    dotStyle: 'linear-gradient(135deg, #6366f1 0%, #d946ef 100%)',
    glowColor: 'rgba(139, 92, 246, 0.50)',
  },
  {
    id: 'coral',
    label: 'Warm Coral',
    dotStyle: 'linear-gradient(135deg, #f97316 0%, #ec4899 100%)',
    glowColor: 'rgba(244, 63, 94, 0.50)',
  },
];

function getInitialMood(): MoodTheme {
  if (typeof window === 'undefined') return 'mint';
  try {
    const saved = localStorage.getItem(MOOD_STORAGE_KEY);
    if (saved === 'mint' || saved === 'lavender' || saved === 'coral') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'mint';
}

function getInitialColorMode(): ColorMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export default function MoodSwitcher() {
  const [mood, setMood] = useState<MoodTheme>(getInitialMood);
  const [colorMode, setColorMode] = useState<ColorMode>(getInitialColorMode);

  useEffect(() => {
    document.documentElement.setAttribute('data-mood', mood);
    try {
      localStorage.setItem(MOOD_STORAGE_KEY, mood);
    } catch {
      // Ignore storage errors
    }
  }, [mood]);

  useEffect(() => {
    if (colorMode === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, colorMode);
    } catch {
      // Ignore storage errors
    }
  }, [colorMode]);

  const handleSelectMood = (nextMood: MoodTheme) => {
    document.documentElement.setAttribute('data-mood', nextMood);
    try {
      localStorage.setItem(MOOD_STORAGE_KEY, nextMood);
    } catch {
      // Ignore storage errors
    }
    setMood(nextMood);
  };

  const toggleColorMode = () => {
    const next: ColorMode = colorMode === 'light' ? 'dark' : 'light';
    if (next === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    setColorMode(next);
  };

  return (
    <div className="inline-flex items-center gap-1.5">
      {/* 3 Mood Accent Dots */}
      <div
        role="group"
        aria-label="Mood palette"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100/90 dark:bg-zinc-900/90 border border-slate-200/80 dark:border-white/10"
      >
        {MOODS.map((item) => {
          const isActive = mood === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectMood(item.id)}
              title={`Mood: ${item.label}`}
              aria-label={`Switch mood to ${item.label}`}
              aria-pressed={isActive}
              style={{
                background: item.dotStyle,
                boxShadow: isActive ? `0 0 10px 1px ${item.glowColor}` : 'none',
              }}
              className={`w-3.5 h-3.5 rounded-full transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'ring-2 ring-slate-800 dark:ring-white ring-offset-1 ring-offset-white dark:ring-offset-zinc-950 scale-110'
                  : 'opacity-55 hover:opacity-100 hover:scale-110'
              }`}
            />
          );
        })}
      </div>

      {/* Subtle Light / Dark Mode Toggle */}
      <button
        type="button"
        onClick={toggleColorMode}
        title={colorMode === 'light' ? 'Switch to Dark Mode' : 'Switch to Warm Daylight Mode'}
        aria-label={colorMode === 'light' ? 'Switch to Dark Mode' : 'Switch to Warm Daylight Mode'}
        className="p-1.5 rounded-xl bg-slate-100/90 hover:bg-slate-200/80 dark:bg-zinc-900/90 dark:hover:bg-zinc-800 border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-zinc-300 transition-colors cursor-pointer"
      >
        {colorMode === 'light' ? (
          <Moon className="w-3.5 h-3.5" />
        ) : (
          <Sun className="w-3.5 h-3.5 text-amber-400" />
        )}
      </button>
    </div>
  );
}
