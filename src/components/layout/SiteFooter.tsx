import Link from 'next/link';
import type { CityDTO } from '@/lib/data/repository';
import { KursRadarLogo } from '@/components/brand/KursRadarLogo';
import { FooterNavLinks } from './FooterNavLinks';

interface SiteFooterProps {
  cities: CityDTO[];
}

export function SiteFooter({ cities }: SiteFooterProps) {
  return (
    <footer className="mt-16 border-t border-kr-border bg-kr-surface text-kr-muted">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <KursRadarLogo className="h-8 w-8" />
              <div>
                <span className="block text-sm font-bold tracking-tight text-kr-text">
                  КурсРадар
                </span>
                <span className="block font-mono text-[11px] text-kr-accent">
                  kursradar.com.ua
                </span>
              </div>
            </div>
            <p className="mt-3 max-w-md text-xs leading-relaxed text-kr-muted">
              Незалежний радар готівкових курсів валют в Україні. Порівнюйте актуальні роздрібні
              та оптові курси в ліцензованих пунктах обміну (ПОВ НБУ) поруч із вами.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium">
              <a
                href="https://t.me/kursradar_ua"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-kr-border bg-kr-bg px-3 py-1.5 text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
              >
                Telegram @kursradar_ua
              </a>
              <a
                href="https://www.threads.net/@kursradar_ua"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-kr-border bg-kr-bg px-3 py-1.5 text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
              >
                Threads @kursradar_ua
              </a>
              <a
                href="https://t.me/kursradar_ua_bot"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-kr-border bg-kr-bg px-3 py-1.5 text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
              >
                Бот алертів
              </a>
            </div>
          </div>

          <div className="md:col-span-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-kr-text">
              Міста та валюти
            </p>
            <ul className="mt-3 space-y-1.5 text-xs">
              {[...cities]
                .sort((a, b) => b.branchCount - a.branchCount || b.population - a.population)
                .slice(0, 6)
                .map((city) => (
                  <li key={city.slug} className="flex items-center gap-2.5">
                    <Link
                      href={`/${city.slug}/usd`}
                      className="text-kr-text transition hover:text-kr-accent"
                    >
                      Долар {city.nameLocativeUk}
                    </Link>
                    <span className="text-kr-border">/</span>
                    <Link
                      href={`/${city.slug}/eur`}
                      className="text-kr-muted transition hover:text-kr-accent"
                    >
                      Євро
                    </Link>
                  </li>
                ))}
            </ul>
            <Link
              href="/cities"
              className="mt-3 inline-block font-mono text-[11px] font-semibold text-kr-accent underline-offset-4 hover:underline"
            >
              Усі міста ({cities.length}) →
            </Link>
          </div>

          <div className="md:col-span-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-kr-text">
              Конвертер валют
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
              {[
                { href: '/converter/usd-to-uah', label: '1 USD в грн' },
                { href: '/converter/eur-to-uah', label: '1 EUR в грн' },
                { href: '/converter/pln-to-uah', label: '1 PLN в грн' },
                { href: '/converter/gbp-to-uah', label: '1 GBP в грн' },
                { href: '/converter/chf-to-uah', label: '1 CHF в грн' },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md border border-kr-border bg-kr-bg px-2.5 py-1 font-mono text-[11px] font-medium text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <p className="mt-5 font-mono text-[11px] font-semibold uppercase tracking-widest text-kr-text">
              Правовий статус
            </p>
            <p className="mt-2 text-xs leading-relaxed text-kr-muted">
              Сервіс має інформаційно-довідковий характер, не є фінансовою установою та не
              здійснює валютно-обмінних операцій. Курси встановлюються безпосередньо
              ліцензованими НБУ установами та можуть змінюватися протягом дня.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-kr-border pt-5 text-xs text-kr-muted">
          <span>© {new Date().getFullYear()} КурсРадар — Моніторинг обмінників України</span>
          <FooterNavLinks />
        </div>
      </div>
    </footer>
  );
}
