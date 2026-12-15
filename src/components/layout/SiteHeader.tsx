import Link from 'next/link';
import { MapPin, ShieldCheck } from 'lucide-react';
import type { BenchmarkDTO, CityDTO } from '@/lib/data/repository';
import { KursRadarLogo } from '@/components/brand/KursRadarLogo';
import { formatRate } from '@/lib/utils';

interface SiteHeaderProps {
  cities: CityDTO[];
  benchmarks?: BenchmarkDTO[];
  activeCitySlug?: string;
}

export function SiteHeader({
  cities,
  benchmarks = [],
  activeCitySlug,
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

          <nav className="flex items-center gap-1 overflow-x-auto rounded-full border border-[#E4E2D9] bg-white p-1 shadow-[0_1px_2px_rgba(14,26,22,0.04)]">
            {cities.map((city) => {
              const isActive = city.slug === activeCitySlug;
              return (
                <Link
                  key={city.slug}
                  href={`/${city.slug}/usd`}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition sm:text-sm ${
                    isActive
                      ? 'bg-[#0E1A16] text-[#C8F169]'
                      : 'text-[#3F4A45] hover:bg-[#F6F5F0] hover:text-[#0E1A16]'
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5 opacity-75" />
                  {city.nameUk}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <Link
              href="/about"
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#5A6560] transition hover:bg-white hover:text-[#0E1A16]"
            >
              Про сервіс
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D5C9] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E1A16] transition hover:border-[#0E1A16]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#0F4C3A]" />
              Адмінка
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
