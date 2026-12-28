'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export interface FooterNavItem {
  href: string;
  label: string;
  nofollow?: boolean;
}

const LEGAL_LINKS: FooterNavItem[] = [
  { href: '/terms', label: 'Умови' },
  { href: '/privacy', label: 'Конфіденційність' },
];

function useNormalizedPath() {
  const pathname = usePathname() || '/';
  return pathname.replace(/^\/uk(?=\/|$)/, '') || '/';
}

export function FooterLinkList({
  items,
  ariaLabel,
}: {
  items: readonly FooterNavItem[];
  ariaLabel: string;
}) {
  const normalized = useNormalizedPath();

  return (
    <nav aria-label={ariaLabel} className="mt-3">
      <ul className="space-y-2 text-xs">
        {items.map((item) => {
          const isActive =
            normalized === item.href || normalized.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                rel={item.nofollow ? 'nofollow' : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`transition ${
                  isActive
                    ? 'font-semibold text-kr-accent underline decoration-kr-accent underline-offset-4'
                    : 'text-kr-muted hover:text-kr-text'
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function FooterNavLinks() {
  const normalized = useNormalizedPath();

  return (
    <nav aria-label="Правова інформація" className="flex flex-wrap items-center gap-5">
      {LEGAL_LINKS.map((item) => {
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
