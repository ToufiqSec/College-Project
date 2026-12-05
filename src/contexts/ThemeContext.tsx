import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemePresetId = 'emerald' | 'ocean' | 'indigo' | 'cyan';

export interface ThemePreset {
  id: ThemePresetId;
  label: string;
  primary: string;
  secondary: string;
  soft: string;
  swatch: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'emerald',
    label: 'Emerald Forest',
    primary: '#115E3B',
    secondary: '#0D9488',
    soft: '#ECFDF5',
    swatch: '#115E3B',
  },
  {
    id: 'ocean',
    label: 'Ocean Teal',
    primary: '#0F766E',
    secondary: '#0284C7',
    soft: '#F0FDFA',
    swatch: '#0F766E',
  },
  {
    id: 'indigo',
    label: 'Deep Indigo',
    primary: '#3730A3',
    secondary: '#0D9488',
    soft: '#EEF2FF',
    swatch: '#3730A3',
  },
  {
    id: 'cyan',
    label: 'Bio Cyan',
    primary: '#0369A1',
    secondary: '#10B981',
    soft: '#F0F9FF',
    swatch: '#0369A1',
  },
];

interface ThemeContextValue {
  preset: ThemePreset;
  setPresetId: (id: ThemePresetId) => void;
  compactMode: boolean;
  setCompactMode: (compact: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [presetId, setPresetIdState] = useState<ThemePresetId>(() => {
    try {
      const saved = localStorage.getItem('edna_theme_preset') as ThemePresetId | null;
      if (saved && THEME_PRESETS.some((p) => p.id === saved)) return saved;
    } catch {
      // Ignore storage errors
    }
    return 'emerald';
  });

  const [compactMode, setCompactModeState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('edna_compact_mode') === 'true';
    } catch {
      return false;
    }
  });

  const preset = THEME_PRESETS.find((p) => p.id === presetId) || THEME_PRESETS[0];

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--theme-primary', preset.primary);
    root.style.setProperty('--theme-secondary', preset.secondary);
    root.style.setProperty('--theme-soft', preset.soft);
    try {
      localStorage.setItem('edna_theme_preset', preset.id);
    } catch {
      // Ignore storage errors
    }
  }, [preset]);

  const setPresetId = (id: ThemePresetId) => setPresetIdState(id);
  const setCompactMode = (compact: boolean) => {
    setCompactModeState(compact);
    try {
      localStorage.setItem('edna_compact_mode', String(compact));
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <ThemeContext.Provider value={{ preset, setPresetId, compactMode, setCompactMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
