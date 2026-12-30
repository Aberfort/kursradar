'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export const THEME_STORAGE_KEY = 'kursradar_theme_v1';
export type KrTheme = 'light' | 'dark';

export function ThemeToggle() {
  const [theme, setTheme] = useState<KrTheme>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const current =
      document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    setTheme(current);
    setMounted(true);
  }, []);

  const toggleTheme = () => {
    const next: KrTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', next === 'dark' ? '#0A0E0D' : '#F5F7F6');
    }
    window.dispatchEvent(new CustomEvent('kr-theme-change', { detail: next }));
  };

  const isDark = mounted && theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
      title={isDark ? 'Світла тема' : 'Темна тема'}
      className="kr-press relative inline-flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-kr-border bg-kr-surface text-kr-muted hover:border-kr-accent/50 hover:bg-kr-surface-hover hover:text-kr-text"
    >
      <Sun
        className={`absolute h-4 w-4 transition-all duration-300 ${
          isDark
            ? 'rotate-0 scale-100 opacity-100 text-amber-400'
            : '-rotate-90 scale-50 opacity-0'
        }`}
      />
      <Moon
        className={`absolute h-4 w-4 transition-all duration-300 ${
          isDark
            ? 'rotate-90 scale-50 opacity-0'
            : 'rotate-0 scale-100 opacity-100'
        }`}
      />
    </button>
  );
}
