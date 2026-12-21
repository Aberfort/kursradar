'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/banks', label: 'Банки' },
  { href: '/converter', label: 'Конвертер' },
  { href: '/cross-rates', label: 'Крос-курси' },
  { href: '/old-dollars', label: 'Старі купюри', desktopOnly: true },
  { href: '/news', label: 'Новини' },
  { href: '/about', label: 'Про сервіс' },
] as const;

export function HeaderNavLinks() {
  const pathname = usePathname() || '/';
  // Прибираємо опціональний префікс /uk
  const normalized = pathname.replace(/^\/uk(?=\/|$)/, '') || '/';

  return (
    <nav aria-label="Основна навігація" className="hidden items-center gap-1 md:flex">
      {NAV_ITEMS.map((item) => {
        const isActive =
          normalized === item.href || normalized.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={`${
              'desktopOnly' in item && item.desktopOnly ? 'hidden lg:inline-block' : ''
            } rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
              isActive
                ? 'bg-kr-surface text-kr-accent underline decoration-kr-accent decoration-2 underline-offset-8'
                : 'text-kr-muted hover:bg-kr-surface hover:text-kr-text'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
