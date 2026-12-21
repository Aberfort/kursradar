'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const FOOTER_LINKS = [
  { href: '/banks', label: 'Курс у банках' },
  { href: '/news', label: 'Новини' },
  { href: '/converter', label: 'Конвертер' },
  { href: '/cross-rates', label: 'Крос-курси' },
  { href: '/old-dollars', label: 'Старі купюри' },
  { href: '/border-exchange', label: 'Курс на кордоні' },
  { href: '/informer', label: 'Інформер' },
  { href: '/for-exchanges', label: 'Для обмінників' },
  { href: '/about', label: 'Про сервіс' },
  { href: '/terms', label: 'Умови' },
  { href: '/privacy', label: 'Конфіденційність' },
] as const;

export function FooterNavLinks() {
  const pathname = usePathname() || '/';
  const normalized = pathname.replace(/^\/uk(?=\/|$)/, '') || '/';

  return (
    <nav aria-label="Навігація у футері" className="flex flex-wrap items-center gap-4">
      {FOOTER_LINKS.map((item) => {
        const isActive =
          normalized === item.href || normalized.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={`transition ${
              isActive
                ? 'font-semibold text-kr-accent underline decoration-kr-accent underline-offset-4'
                : 'text-kr-muted hover:text-kr-text'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event('kursradar:open-cookie-consent'))}
        className="cursor-pointer text-kr-muted transition hover:text-kr-text"
      >
        Cookies
      </button>
    </nav>
  );
}
