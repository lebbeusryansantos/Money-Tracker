'use client';

import React, { useState, useEffect } from 'react';

export type MoodTheme = 'mint' | 'violet' | 'sunset';

const MOOD_STORAGE_KEY = 'money_tracker_mood_v1';

const MOODS: {
  id: MoodTheme;
  label: string;
  dotStyle: string;
  glowColor: string;
}[] = [
  {
    id: 'mint',
    label: 'Mint Aurora',
    dotStyle: 'linear-gradient(135deg, #34d399 0%, #14b8a6 100%)',
    glowColor: 'rgba(52, 211, 153, 0.65)',
  },
  {
    id: 'violet',
    label: 'Midnight Violet',
    dotStyle: 'linear-gradient(135deg, #a78bfa 0%, #6366f1 100%)',
    glowColor: 'rgba(167, 139, 250, 0.65)',
  },
  {
    id: 'sunset',
    label: 'Warm Sunset',
    dotStyle: 'linear-gradient(135deg, #fbbf24 0%, #fb7185 100%)',
    glowColor: 'rgba(251, 191, 36, 0.65)',
  },
];

function getInitialMood(): MoodTheme {
  if (typeof window === 'undefined') return 'mint';
  try {
    const saved = localStorage.getItem(MOOD_STORAGE_KEY);
    if (saved === 'mint' || saved === 'violet' || saved === 'sunset') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'mint';
}

export default function MoodSwitcher() {
  const [mood, setMood] = useState<MoodTheme>(getInitialMood);

  // Sync data-mood attribute on mount and whenever mood changes
  useEffect(() => {
    document.documentElement.setAttribute('data-mood', mood);
    try {
      localStorage.setItem(MOOD_STORAGE_KEY, mood);
    } catch {
      // Ignore storage errors
    }
  }, [mood]);

  const handleSelectMood = (nextMood: MoodTheme) => {
    // Update DOM attribute immediately for zero-lag visual transition
    document.documentElement.setAttribute('data-mood', nextMood);
    try {
      localStorage.setItem(MOOD_STORAGE_KEY, nextMood);
    } catch {
      // Ignore storage errors
    }
    setMood(nextMood);
  };

  return (
    <div
      role="group"
      aria-label="Accent mood theme"
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900/80 backdrop-blur-md border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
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
              boxShadow: isActive ? `0 0 12px 2px ${item.glowColor}` : 'none',
            }}
            className={`w-3.5 h-3.5 rounded-full transition-all duration-200 cursor-pointer ${
              isActive
                ? 'ring-2 ring-white/90 ring-offset-1 ring-offset-zinc-950 scale-110'
                : 'opacity-60 hover:opacity-100 hover:scale-110'
            }`}
          />
        );
      })}
    </div>
  );
}
