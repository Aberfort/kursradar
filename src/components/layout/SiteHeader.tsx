import Link from 'next/link';
import type { BenchmarkDTO, CityDTO } from '@/lib/data/repository';
import { KursRadarLogo } from '@/components/brand/KursRadarLogo';
import { formatRate } from '@/lib/utils';
import { CityPickerNav } from './CityPickerNav';

interface SiteHeaderProps {
  cities: CityDTO[];
  benchmarks?: BenchmarkDTO[];
  activeCitySlug?: string;
}

export function SiteHeader({ cities, benchmarks = [] }: SiteHeaderProps) {
  const nbuUsd = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'USD');
  const nbuEur = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'EUR');
  const nbuPln = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'PLN');
  const pbUsd = benchmarks.find((b) => b.providerKey === 'privatbank' && b.currencyCode === 'USD');
  const monoUsd = benchmarks.find((b) => b.providerKey === 'monobank' && b.currencyCode === 'USD');

  const nbuDate = nbuUsd?.updatedAt
    ? new Date(nbuUsd.updatedAt).toLocaleDateString('uk-UA', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'Europe/Kyiv',
      })
    : null;

  return (
    <header className="sticky top-0 z-40 bg-kr-bg">
      {/* Terminal Market Reference Strip — без пульсуючої точки LIVE */}
      <div className="border-b border-kr-border bg-kr-surface text-kr-text">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 overflow-x-auto px-4 py-1.5 text-[11px] whitespace-nowrap sm:px-6">
          <div className="flex items-center gap-5">
            <span className="font-mono font-semibold uppercase tracking-wider text-kr-muted">
              Орієнтири
            </span>

            {nbuUsd && (
              <span className="text-kr-muted">
                НБУ USD{' '}
                <strong className="font-mono tabular-nums text-kr-text">
                  {formatRate(nbuUsd.buyRate)}
                </strong>
              </span>
            )}
            {nbuEur && (
              <span className="text-kr-muted">
                НБУ EUR{' '}
                <strong className="font-mono tabular-nums text-kr-text">
                  {formatRate(nbuEur.buyRate)}
                </strong>
              </span>
            )}
            {nbuPln && (
              <span className="hidden text-kr-muted sm:inline">
                НБУ PLN{' '}
                <strong className="font-mono tabular-nums text-kr-text">
                  {formatRate(nbuPln.buyRate)}
                </strong>
              </span>
            )}
            {pbUsd && (
              <span className="hidden text-kr-muted md:inline">
                Приват USD{' '}
                <strong className="font-mono tabular-nums text-kr-text">
                  {formatRate(pbUsd.buyRate)}/{formatRate(pbUsd.sellRate)}
                </strong>
              </span>
            )}
            {monoUsd && (
              <span className="hidden text-kr-muted lg:inline">
                Mono USD{' '}
                <strong className="font-mono tabular-nums text-kr-text">
                  {formatRate(monoUsd.buyRate)}/{formatRate(monoUsd.sellRate)}
                </strong>
              </span>
            )}
          </div>

          <Link
            href="/about"
            className="hidden font-mono text-[11px] text-kr-muted transition hover:text-kr-text sm:inline"
          >
            {nbuDate ? `Реєстр НБУ • ${nbuDate}` : 'Методологія та НБУ'}
          </Link>
        </div>
      </div>

      {/* Main Navigation Bar — без backdrop-blur, чиста 1px лінійка */}
      <div className="border-b border-kr-border bg-kr-bg">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="group flex items-center gap-2.5">
            <KursRadarLogo className="h-8 w-8" />
            <div className="leading-tight">
              <span className="block text-[16px] font-bold tracking-tight text-kr-text">
                КурсРадар
              </span>
              <span className="hidden font-mono text-[10px] uppercase tracking-wider text-kr-muted sm:block">
                Валютний термінал
              </span>
            </div>
          </Link>

          <CityPickerNav cities={cities} />

          <nav aria-label="Основна навігація" className="hidden items-center gap-1 md:flex">
            <Link
              href="/converter"
              className="rounded-md px-2.5 py-1.5 text-xs font-medium text-kr-muted transition hover:bg-kr-surface hover:text-kr-text"
            >
              Конвертер
            </Link>
            <Link
              href="/cross-rates"
              className="rounded-md px-2.5 py-1.5 text-xs font-medium text-kr-muted transition hover:bg-kr-surface hover:text-kr-text"
            >
              Крос-курси
            </Link>
            <Link
              href="/old-dollars"
              className="hidden rounded-md px-2.5 py-1.5 text-xs font-medium text-kr-muted transition hover:bg-kr-surface hover:text-kr-text lg:inline-block"
            >
              Старі купюри
            </Link>
            <Link
              href="/news"
              className="rounded-md px-2.5 py-1.5 text-xs font-medium text-kr-muted transition hover:bg-kr-surface hover:text-kr-text"
            >
              Новини
            </Link>
            <Link
              href="/about"
              className="rounded-md px-2.5 py-1.5 text-xs font-medium text-kr-muted transition hover:bg-kr-surface hover:text-kr-text"
            >
              Про сервіс
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
