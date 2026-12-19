import { useCallback, useEffect, useState } from 'react';

export type AppTheme = 'nothing' | 'classic';
export type AppMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'openmovies_theme';
const MODE_STORAGE_KEY = 'openmovies_mode';

export function readStoredTheme(): AppTheme {
  if (typeof window === 'undefined') return 'nothing';
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'classic' ? 'classic' : 'nothing';
  } catch {
    return 'nothing';
  }
}

export function readStoredMode(): AppMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    return window.localStorage.getItem(MODE_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyThemeToDocument(theme: AppTheme, mode: AppMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.mode = mode;
  root.classList.toggle('dark', mode === 'dark');

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const color =
      mode === 'light'
        ? theme === 'nothing'
          ? '#F5F5F5'
          : '#FAFAFA'
        : theme === 'nothing'
          ? '#000000'
          : '#070709';
    meta.setAttribute('content', color);
  }
}

export function useTheme() {
  const [theme, setThemeState] = useState<AppTheme>(readStoredTheme);
  const [mode, setModeState] = useState<AppMode>(readStoredMode);

  useEffect(() => {
    applyThemeToDocument(theme, mode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      window.localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme, mode]);

  const setTheme = useCallback((next: AppTheme) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'nothing' ? 'classic' : 'nothing'));
  }, []);

  const setMode = useCallback((next: AppMode) => {
    setModeState(next);
  }, []);

  const toggleMode = useCallback(() => {
    setModeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return {
    theme,
    mode,
    isNothing: theme === 'nothing',
    isDark: mode === 'dark',
    setTheme,
    toggleTheme,
    setMode,
    toggleMode,
  };
}
