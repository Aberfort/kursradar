import Link from 'next/link';
import type { CityDTO } from '@/lib/data/repository';
import { KursRadarLogo } from '@/components/brand/KursRadarLogo';
import { FooterLinkList, FooterNavLinks } from './FooterNavLinks';

interface SiteFooterProps {
  cities: CityDTO[];
}

const SERVICE_LINKS = [
  { href: '/banks', label: 'Курс у банках' },
  { href: '/networks', label: 'Мережі обмінників' },
  { href: '/converter', label: 'Конвертер валют' },
  { href: '/cross-rates', label: 'Крос-курси' },
  { href: '/old-dollars', label: 'Старі купюри' },
  { href: '/border-exchange', label: 'Курс на кордоні' },
  { href: '/guides', label: 'Гайди з обміну' },
  { href: '/news', label: 'Новини ринку', nofollow: true },
] as const;

const PARTNER_LINKS = [
  { href: '/for-exchanges', label: 'Для обмінників' },
  { href: '/informer', label: 'Інформер на сайт' },
  { href: '/cities', label: 'Каталог 30 міст' },
  { href: '/about', label: 'Про сервіс' },
] as const;

const CONVERTER_QUICK_LINKS = [
  { href: '/converter/usd-to-uah', code: 'USD', label: '1 USD в грн' },
  { href: '/converter/eur-to-uah', code: 'EUR', label: '1 EUR в грн' },
  { href: '/converter/pln-to-uah', code: 'PLN', label: '1 PLN в грн' },
  { href: '/converter/gbp-to-uah', code: 'GBP', label: '1 GBP в грн' },
  { href: '/converter/chf-to-uah', code: 'CHF', label: '1 CHF в грн' },
] as const;

export function SiteFooter({ cities }: SiteFooterProps) {
  const topCities = [...cities]
    .filter((c) => c.branchCount > 0)
    .sort((a, b) => b.population - a.population || b.branchCount - a.branchCount)
    .slice(0, 6);

  return (
    <footer className="mt-16 border-t border-kr-border bg-kr-surface text-kr-muted">
      <div className="mx-auto max-w-7xl px-4 pt-12 pb-8 sm:px-6">
        {/* Main 4-column Swiss Grid */}
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Brand + Community */}
          <div className="sm:col-span-2 lg:col-span-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <KursRadarLogo className="h-8 w-8" />
              <div>
                <span className="block text-sm font-bold tracking-tight text-kr-text">
                  КурсРадар
                </span>
                <span className="block font-mono text-[11px] text-kr-accent">
                  kursradar.com.ua
                </span>
              </div>
            </Link>
            <p className="mt-3.5 max-w-sm text-xs leading-relaxed text-kr-muted">
              Незалежний радар готівкових курсів валют в Україні. Актуальні роздрібні та
              оптові курси в ліцензованих пунктах обміну (ПОВ НБУ) поруч із вами.
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium">
              <a
                href="https://t.me/kursradar_ua"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-kr-border bg-kr-bg px-3 py-1.5 text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
              >
                Telegram
              </a>
              <a
                href="https://t.me/kursradar_ua_bot"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-kr-accent/40 bg-kr-accent/10 px-3 py-1.5 font-semibold text-kr-accent transition hover:bg-kr-accent hover:text-kr-accent-ink"
              >
                Бот алертів
              </a>
              <a
                href="https://www.threads.net/@kursradar_ua"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-kr-border bg-kr-bg px-3 py-1.5 text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
              >
                Threads
              </a>
            </div>
          </div>

          {/* Column 2: Top Cities */}
          <div className="lg:col-span-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-kr-text">
              Міста та валюти
            </p>
            <ul className="mt-3 space-y-2 text-xs">
              {topCities.map((city) => (
                <li key={city.slug} className="flex items-center gap-2">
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
              className="mt-3.5 inline-block font-mono text-[11px] font-semibold text-kr-accent underline-offset-4 hover:underline"
            >
              Усі міста ({cities.length}) →
            </Link>
          </div>

          {/* Column 3: Services & Guides */}
          <div className="lg:col-span-2">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-kr-text">
              Сервіси
            </p>
            <FooterLinkList items={SERVICE_LINKS} ariaLabel="Сервіси та інструменти" />
          </div>

          {/* Column 4: Partners & Quick Converter */}
          <div className="lg:col-span-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-kr-text">
              Партнерам і проєкт
            </p>
            <FooterLinkList items={PARTNER_LINKS} ariaLabel="Партнерам та про проєкт" />

            <div className="mt-5 border-t border-kr-border pt-4">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-kr-muted">
                Швидкий конвертер → UAH
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CONVERTER_QUICK_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-label={item.label}
                    className="rounded-md border border-kr-border bg-kr-bg px-2 py-1 font-mono text-[11px] font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
                  >
                    {item.code}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Legal disclaimer + Slim copyright & legal links row */}
        <div className="mt-10 border-t border-kr-border pt-6">
          <p className="max-w-4xl text-[11px] leading-relaxed text-kr-muted">
            Сервіс має інформаційно-довідковий характер, не є фінансовою установою та не
            здійснює валютно-обмінних операцій. Курси встановлюються безпосередньо
            ліцензованими НБУ установами та можуть змінюватися протягом дня.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-kr-border/60 pt-4 text-xs text-kr-muted">
            <span>© {new Date().getFullYear()} КурсРадар — Моніторинг обмінників України</span>
            <FooterNavLinks />
          </div>
        </div>
      </div>
    </footer>
  );
}
