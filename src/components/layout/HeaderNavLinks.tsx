'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';

const NAV_ITEMS = [
  { href: '/banks', label: 'Банки' },
  { href: '/converter', label: 'Конвертер' },
  { href: '/cross-rates', label: 'Крос-курси' },
  { href: '/old-dollars', label: 'Старі купюри', desktopOnly: true },
  { href: '/border-exchange', label: 'Кордон', mobileOnly: true },
  { href: '/guides', label: 'Гайди' },
  { href: '/about', label: 'Про сервіс' },
] as const;

export function HeaderNavLinks() {
  const pathname = usePathname() || '/';
  // Прибираємо опціональний префікс /uk
  const normalized = pathname.replace(/^\/uk(?=\/|$)/, '') || '/';
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <>
      <nav aria-label="Основна навігація" className="hidden shrink-0 items-center gap-0.5 md:flex">
        {NAV_ITEMS.filter((item) => !('mobileOnly' in item && item.mobileOnly)).map(
          (item) => {
            const isActive =
              normalized === item.href || normalized.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`${
                  'desktopOnly' in item && item.desktopOnly ? 'hidden xl:inline-block' : ''
                } whitespace-nowrap rounded-xl px-2.5 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-kr-accent-soft font-semibold text-kr-accent'
                    : 'text-kr-muted hover:bg-kr-surface-hover hover:text-kr-text'
                }`}
              >
                {item.label}
              </Link>
            );
          }
        )}
      </nav>

      <button
        type="button"
        onClick={() => setMobileOpen((prev) => !prev)}
        aria-expanded={mobileOpen}
        aria-controls="mobile-nav-menu"
        aria-label={mobileOpen ? 'Закрити меню' : 'Відкрити меню'}
        className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-kr-border bg-kr-surface text-kr-text transition hover:border-kr-accent/50 hover:bg-kr-surface-hover md:hidden"
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {mobileOpen && (
        <nav
          id="mobile-nav-menu"
          aria-label="Мобільна навігація"
          className="kr-card kr-dropdown-in absolute inset-x-0 top-full z-50 rounded-b-2xl border-t-0 px-4 py-4 md:hidden"
        >
          <div className="grid grid-cols-2 gap-2">
            {NAV_ITEMS.map((item) => {
              const isActive =
                normalized === item.href || normalized.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`rounded-xl border px-3.5 py-3 text-sm font-semibold transition ${
                    isActive
                      ? 'border-kr-accent bg-kr-accent-soft text-kr-accent'
                      : 'border-kr-border bg-kr-bg text-kr-text hover:border-kr-accent/50 hover:text-kr-accent'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
