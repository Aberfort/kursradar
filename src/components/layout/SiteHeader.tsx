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

export function SiteHeader({
  cities,
  benchmarks = [],
}: SiteHeaderProps) {
  const nbuUsd = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'USD');
  const nbuEur = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'EUR');
  const nbuPln = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'PLN');
  const pbUsd = benchmarks.find(
    (b) => b.providerKey === 'privatbank' && b.currencyCode === 'USD'
  );
  const monoUsd = benchmarks.find(
    (b) => b.providerKey === 'monobank' && b.currencyCode === 'USD'
  );

  return (
    <header className="sticky top-0 z-40">
      {/* Live Market Ticker Strip */}
      <div className="border-b border-white/10 bg-[#0E1A16] text-[#F6F5F0]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 overflow-x-auto px-4 py-1.5 text-[11px] whitespace-nowrap sm:px-6">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#C8F169]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C8F169] animate-pulse" />
              РИНОК LIVE
            </span>

            {nbuUsd && (
              <span className="text-[#A8B5AF]">
                НБУ USD{' '}
                <strong className="font-mono tabular-nums text-white">
                  {formatRate(nbuUsd.buyRate)}
                </strong>
              </span>
            )}
            {nbuEur && (
              <span className="text-[#A8B5AF]">
                НБУ EUR{' '}
                <strong className="font-mono tabular-nums text-white">
                  {formatRate(nbuEur.buyRate)}
                </strong>
              </span>
            )}
            {nbuPln && (
              <span className="hidden text-[#A8B5AF] sm:inline">
                НБУ PLN{' '}
                <strong className="font-mono tabular-nums text-white">
                  {formatRate(nbuPln.buyRate)}
                </strong>
              </span>
            )}
            {pbUsd && (
              <span className="hidden text-[#A8B5AF] md:inline">
                Приват USD{' '}
                <strong className="font-mono tabular-nums text-white">
                  {formatRate(pbUsd.buyRate)}/{formatRate(pbUsd.sellRate)}
                </strong>
              </span>
            )}
            {monoUsd && (
              <span className="hidden text-[#A8B5AF] lg:inline">
                Mono USD{' '}
                <strong className="font-mono tabular-nums text-white">
                  {formatRate(monoUsd.buyRate)}/{formatRate(monoUsd.sellRate)}
                </strong>
              </span>
            )}
          </div>

          <Link
            href="/about"
            className="hidden text-[#A8B5AF] transition hover:text-[#C8F169] sm:inline"
          >
            Методологія та НБУ
          </Link>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="border-b border-[#E4E2D9] bg-[#F6F5F0]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="group flex items-center gap-2.5">
            <KursRadarLogo className="h-9 w-9 transition-transform duration-200 group-hover:scale-105" />
            <div className="leading-tight">
              <span className="block text-[17px] font-extrabold tracking-tight text-[#0E1A16]">
                КурсРадар
              </span>
              <span className="hidden text-[11px] font-medium text-[#5A6560] sm:block">
                Валютний радар України
              </span>
            </div>
          </Link>

          <CityPickerNav cities={cities} />

          <div className="hidden items-center gap-2 md:flex">
            <Link
              href="/news"
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#5A6560] transition hover:bg-white hover:text-[#0E1A16]"
            >
              Новини
            </Link>
            <Link
              href="/converter"
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#5A6560] transition hover:bg-white hover:text-[#0E1A16]"
            >
              Конвертер
            </Link>
            <Link
              href="/cross-rates"
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#5A6560] transition hover:bg-white hover:text-[#0E1A16]"
            >
              Крос-курси
            </Link>
            <Link
              href="/old-dollars"
              className="hidden rounded-lg px-3 py-1.5 text-xs font-semibold text-[#5A6560] transition hover:bg-white hover:text-[#0E1A16] lg:inline-block"
            >
              Старі купюри
            </Link>
            <Link
              href="/about"
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#5A6560] transition hover:bg-white hover:text-[#0E1A16]"
            >
              Про сервіс
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
