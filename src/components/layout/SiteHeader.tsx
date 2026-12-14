import Link from 'next/link';
import { MapPin, Radar, ShieldCheck } from 'lucide-react';
import type { CityDTO } from '@/lib/data/repository';

interface SiteHeaderProps {
  cities: CityDTO[];
  activeCitySlug?: string;
}

export function SiteHeader({ cities, activeCitySlug }: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm transition group-hover:bg-emerald-700">
            <Radar className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-slate-900">
              КурсРадар
            </span>
            <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
              Обмінники України на карті
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 overflow-x-auto py-1">
          {cities.map((city) => {
            const isActive = city.slug === activeCitySlug;
            return (
              <Link
                key={city.slug}
                href={`/${city.slug}/usd`}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap transition ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                {city.nameUk}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Адмінка
          </Link>
        </div>
      </div>
    </header>
  );
}
