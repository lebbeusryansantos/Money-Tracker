'use client';

import React, { useState, useEffect } from 'react';
import { Sun, Moon } from 'lucide-react';

export type MoodTheme = 'blue' | 'mint' | 'sunset';
export type ColorMode = 'light' | 'dark';

const MOOD_STORAGE_KEY = 'money_tracker_mood_v3';
const THEME_STORAGE_KEY = 'money_tracker_theme_v1';

const MOODS: {
  id: MoodTheme;
  label: string;
  dotStyle: string;
  glowColor: string;
}[] = [
  {
    id: 'blue',
    label: 'iOS Blue / Titanium',
    dotStyle: 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
    glowColor: 'rgba(0, 122, 255, 0.42)',
  },
  {
    id: 'mint',
    label: 'Apple Mint / Emerald',
    dotStyle: 'linear-gradient(135deg, #10B981 0%, #0284C7 100%)',
    glowColor: 'rgba(16, 185, 129, 0.42)',
  },
  {
    id: 'sunset',
    label: 'Sunset Titanium',
    dotStyle: 'linear-gradient(135deg, #FF6B4A 0%, #FF2D55 55%, #AF52DE 100%)',
    glowColor: 'rgba(255, 45, 85, 0.42)',
  },
];

function getInitialMood(): MoodTheme {
  if (typeof window === 'undefined') return 'blue';
  try {
    const saved = localStorage.getItem(MOOD_STORAGE_KEY);
    if (saved === 'blue' || saved === 'mint' || saved === 'sunset') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'blue';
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
      {/* 3 Apple Mesh Mood Dots */}
      <div
        role="group"
        aria-label="Theme palette"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/[0.045] dark:bg-[#2C2C2E]"
      >
        {MOODS.map((item) => {
          const isActive = mood === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectMood(item.id)}
              title={item.label}
              aria-label={`Switch theme to ${item.label}`}
              aria-pressed={isActive}
              style={{
                background: item.dotStyle,
                boxShadow: isActive ? `0 0 8px 0 ${item.glowColor}` : 'none',
              }}
              className={`w-3.5 h-3.5 rounded-full transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer active:scale-95 ${
                isActive
                  ? 'ring-[1.5px] ring-[#1D1D1F] dark:ring-white ring-offset-[1.5px] ring-offset-[#F2F2F7] dark:ring-offset-[#2C2C2E] scale-110'
                  : 'opacity-55 hover:opacity-100 hover:scale-110'
              }`}
            />
          );
        })}
      </div>

      {/* Subtle iOS Light / Dark Mode Toggle */}
      <button
        type="button"
        onClick={toggleColorMode}
        title={colorMode === 'light' ? 'Switch to OLED Dark Mode' : 'Switch to Light Mode'}
        aria-label={colorMode === 'light' ? 'Switch to OLED Dark Mode' : 'Switch to Light Mode'}
        className="w-7 h-7 rounded-full flex items-center justify-center bg-black/[0.045] hover:bg-black/[0.08] dark:bg-[#2C2C2E] dark:hover:bg-[#3A3A3C] text-[#1D1D1F] dark:text-[#F5F5F7] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 cursor-pointer"
      >
        {colorMode === 'light' ? (
          <Moon className="w-3.5 h-3.5" />
        ) : (
          <Sun className="w-3.5 h-3.5 text-[#FF9F0A]" />
        )}
      </button>
    </div>
  );
}
