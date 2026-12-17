import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';
import type {
  BenchmarkDTO,
  BranchWithRatesDTO,
  CityDTO,
  CurrencyDTO,
  DistrictDTO,
} from '@/lib/data/repository';
import { CityExchangeExplorer } from './CityExchangeExplorer';
import { CitySeoInsights } from './CitySeoInsights';
import { RateHistorySection } from './RateHistorySection';

interface CityPageShellProps {
  city: CityDTO;
  districts: DistrictDTO[];
  activeDistrict?: DistrictDTO | null;
  currencies: CurrencyDTO[];
  activeCurrency: CurrencyDTO;
  branches: BranchWithRatesDTO[];
  benchmarks: BenchmarkDTO[];
}

export function CityPageShell({
  city,
  districts,
  activeDistrict,
  currencies,
  activeCurrency,
  branches,
  benchmarks,
}: CityPageShellProps) {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
  ).replace(/\/$/, '');

  const isDefaultUsd = activeCurrency.code === 'USD';
  const currencySlug = activeCurrency.code.toLowerCase();

  const breadcrumbItems = [
    { name: 'Головна', url: `${siteUrl}/` },
    { name: 'Міста', url: `${siteUrl}/cities` },
    ...(isDefaultUsd
      ? [
          {
            name: `${city.nameUk} (${activeCurrency.code})`,
            url: `${siteUrl}/${city.slug}/usd`,
          },
        ]
      : [
          { name: city.nameUk, url: `${siteUrl}/${city.slug}/usd` },
          {
            name: `Курс ${activeCurrency.nameGenitiveUk} (${activeCurrency.code})`,
            url: `${siteUrl}/${city.slug}/${currencySlug}`,
          },
        ]),
  ];

  if (activeDistrict) {
    breadcrumbItems.push({
      name: activeDistrict.nameUk,
      url: `${siteUrl}/${city.slug}/${currencySlug}/${activeDistrict.slug}`,
    });
  }

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };

  return (
    <div className="space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-[#5A6560]">
        <Link href="/" className="hover:text-emerald-700">
          Головна
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
        <Link href="/cities" className="hover:text-emerald-700">
          Міста
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
        {isDefaultUsd ? (
          <Link
            href={`/${city.slug}/usd`}
            className={activeDistrict ? 'hover:text-emerald-700' : 'font-medium text-slate-800'}
          >
            {city.nameUk} ({activeCurrency.code})
          </Link>
        ) : (
          <>
            <Link href={`/${city.slug}/usd`} className="hover:text-emerald-700">
              {city.nameUk}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <Link
              href={`/${city.slug}/${currencySlug}`}
              className={activeDistrict ? 'hover:text-emerald-700' : 'font-medium text-slate-800'}
            >
              {activeCurrency.code}
            </Link>
          </>
        )}
        {activeDistrict && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-medium text-slate-800">{activeDistrict.nameUk}</span>
          </>
        )}
      </nav>

      {/* SEO Heading */}
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0E1A16] sm:text-3xl">
          Курс {activeCurrency.nameGenitiveUk} ({activeCurrency.code}) в обмінниках{' '}
          {city.nameLocativeUk}
          {activeDistrict ? ` — ${activeDistrict.nameUk}` : ''}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Актуальні готівкові курси купівлі та продажу (роздріб і опт), інтерактивна карта
          та індекс актуальності пунктів обміну.
        </p>
      </div>

      <CityExchangeExplorer
        city={city}
        districts={districts}
        activeDistrictSlug={activeDistrict?.slug}
        currencies={currencies}
        initialCurrency={activeCurrency.code as CurrencyCode}
        initialBranches={branches}
        benchmarks={benchmarks}
      />

      <RateHistorySection
        citySlug={city.slug}
        currencyCode={activeCurrency.code}
        locationLabel={city.nameLocativeUk}
      />

      <CitySeoInsights
        city={city}
        districts={districts}
        currencies={currencies}
        activeDistrict={activeDistrict}
        activeCurrency={activeCurrency}
        branches={branches}
        benchmarks={benchmarks}
      />
    </div>
  );
}
