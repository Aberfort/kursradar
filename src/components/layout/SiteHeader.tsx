import Link from 'next/link';
import type { BenchmarkDTO, CityDTO } from '@/lib/data/repository';
import { KursRadarLogo } from '@/components/brand/KursRadarLogo';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { CityPickerNav } from './CityPickerNav';
import { HeaderNavLinks } from './HeaderNavLinks';

interface SiteHeaderProps {
  cities: CityDTO[];
  benchmarks?: BenchmarkDTO[];
  activeCitySlug?: string;
}

export function SiteHeader({ cities }: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-kr-border bg-kr-surface shadow-xs">
      <div className="relative mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="group flex shrink-0 items-center gap-2.5">
          <KursRadarLogo className="h-9 w-9 shrink-0 transition-transform duration-300 group-hover:scale-105" />
          <div className="leading-tight whitespace-nowrap">
            <span className="block text-[17px] font-bold tracking-tight text-kr-text transition-colors group-hover:text-kr-accent">
              КурсРадар
            </span>
            <span className="hidden text-[11px] font-medium text-kr-muted sm:block">
              Курси валют України
            </span>
          </div>
        </Link>

        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <CityPickerNav cities={cities} />
          <HeaderNavLinks />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
