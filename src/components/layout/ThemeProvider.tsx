'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  APPEARANCE_STORAGE_KEY,
  applyThemeColorsToRoot,
  DEFAULT_APPEARANCE,
  normalizeHex,
  type ThemeAppearance,
} from '@/lib/theme-colors';
import { apiFetch, SETTINGS_UPDATED_EVENT } from '@/lib/live';

export type ThemeMode = 'light' | 'dark';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  appearance: ThemeAppearance;
  setAppearance: (patch: Partial<ThemeAppearance>) => void;
  resetAppearance: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  setTheme: () => {},
  toggleTheme: () => {},
  appearance: DEFAULT_APPEARANCE,
  setAppearance: () => {},
  resetAppearance: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [appearance, setAppearanceState] = useState<ThemeAppearance>(DEFAULT_APPEARANCE);

  const applyAndStoreAppearance = useCallback(
    (nextTheme: ThemeMode, nextAppearance: ThemeAppearance) => {
      applyThemeColorsToRoot(nextTheme, nextAppearance);
      try {
        localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(nextAppearance));
      } catch {}
    },
    []
  );

  // Initial load from localStorage + /api/settings
  useEffect(() => {
    let resolvedTheme: ThemeMode = 'light';
    let resolvedAppearance: ThemeAppearance = { ...DEFAULT_APPEARANCE };

    try {
      const saved = localStorage.getItem('layers3d_theme');
      resolvedTheme = saved === 'dark' ? 'dark' : 'light';
      setThemeState(resolvedTheme);
      document.documentElement.setAttribute('data-theme', resolvedTheme);

      const savedApp = localStorage.getItem(APPEARANCE_STORAGE_KEY);
      if (savedApp) {
        const parsed = JSON.parse(savedApp);
        resolvedAppearance = {
          accentColor: normalizeHex(parsed?.accentColor, DEFAULT_APPEARANCE.accentColor),
          bgColorLight: normalizeHex(parsed?.bgColorLight, DEFAULT_APPEARANCE.bgColorLight),
          bgColorDark: normalizeHex(parsed?.bgColorDark, DEFAULT_APPEARANCE.bgColorDark),
        };
        setAppearanceState(resolvedAppearance);
      }
    } catch {
      document.documentElement.setAttribute('data-theme', 'light');
    }

    applyThemeColorsToRoot(resolvedTheme, resolvedAppearance);

    // Sync persisted appearance from backend settings
    apiFetch('/api/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const s = data?.settings;
        if (!s) return;
        const synced: ThemeAppearance = {
          accentColor: normalizeHex(s.accentColor, DEFAULT_APPEARANCE.accentColor),
          bgColorLight: normalizeHex(s.bgColorLight, DEFAULT_APPEARANCE.bgColorLight),
          bgColorDark: normalizeHex(s.bgColorDark, DEFAULT_APPEARANCE.bgColorDark),
        };
        setAppearanceState(synced);
        applyThemeColorsToRoot(resolvedTheme, synced);
        try {
          localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(synced));
        } catch {}
      })
      .catch(() => {});
  }, []);

  // Keep CSS variables synced whenever theme or appearance state changes
  useEffect(() => {
    applyThemeColorsToRoot(theme, appearance);
  }, [theme, appearance]);

  // Listen for settings updates (from Settings page or other tabs)
  useEffect(() => {
    const onSettingsUpdated = (e: Event) => {
      const s = (e as CustomEvent<any>).detail;
      if (!s) return;
      if (s.accentColor || s.bgColorLight || s.bgColorDark) {
        setAppearanceState((prev) => {
          const next: ThemeAppearance = {
            accentColor: normalizeHex(s.accentColor, prev.accentColor),
            bgColorLight: normalizeHex(s.bgColorLight, prev.bgColorLight),
            bgColorDark: normalizeHex(s.bgColorDark, prev.bgColorDark),
          };
          applyAndStoreAppearance(theme, next);
          return next;
        });
      }
    };
    window.addEventListener(SETTINGS_UPDATED_EVENT, onSettingsUpdated);
    return () => window.removeEventListener(SETTINGS_UPDATED_EVENT, onSettingsUpdated);
  }, [theme, applyAndStoreAppearance]);

  const setTheme = (next: ThemeMode) => {
    setThemeState(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('layers3d_theme', next);
    } catch {}
    applyThemeColorsToRoot(next, appearance);
  };

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  const setAppearance = (patch: Partial<ThemeAppearance>) => {
    setAppearanceState((prev) => {
      const next: ThemeAppearance = {
        accentColor: normalizeHex(patch.accentColor, prev.accentColor),
        bgColorLight: normalizeHex(patch.bgColorLight, prev.bgColorLight),
        bgColorDark: normalizeHex(patch.bgColorDark, prev.bgColorDark),
      };
      applyAndStoreAppearance(theme, next);
      return next;
    });
  };

  const resetAppearance = () => {
    setAppearanceState(DEFAULT_APPEARANCE);
    applyAndStoreAppearance(theme, DEFAULT_APPEARANCE);
  };

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme, toggleTheme, appearance, setAppearance, resetAppearance }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
