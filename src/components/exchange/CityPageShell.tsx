import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';
import {
  getBankBranchesForCity,
  type BenchmarkDTO,
  type BranchWithRatesDTO,
  type CityDTO,
  type CurrencyDTO,
  type DistrictDTO,
} from '@/lib/data/repository';
import { CityExchangeExplorer } from './CityExchangeExplorer';
import { CitySeoInsights } from './CitySeoInsights';
import { RateHistorySection } from './RateHistorySection';
import { safeJsonLd } from '@/lib/seo';

interface CityPageShellProps {
 city: CityDTO;
 districts: DistrictDTO[];
 activeDistrict?: DistrictDTO | null;
 currencies: CurrencyDTO[];
 activeCurrency: CurrencyDTO;
 branches: BranchWithRatesDTO[];
 benchmarks: BenchmarkDTO[];
}

export async function CityPageShell({
 city,
 districts,
 activeDistrict,
 currencies,
 activeCurrency,
 branches,
 benchmarks,
}: CityPageShellProps) {
 const bankBranches = await getBankBranchesForCity(city.slug).catch(() => []);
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
 <div className="space-y-8">
 <script
 type="application/ld+json"
 dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
 />

 {/* Breadcrumbs */}
 <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-kr-muted">
 <Link href="/" className="transition hover:text-kr-accent">
 Головна
 </Link>
 <ChevronRight className="h-4 w-4 text-kr-muted" />
 <Link href="/cities" className="transition hover:text-kr-accent">
 Міста
 </Link>
 <ChevronRight className="h-4 w-4 text-kr-muted" />
 {isDefaultUsd ? (
 <Link
 href={`/${city.slug}/usd`}
 className={activeDistrict ? 'transition hover:text-kr-accent' : 'font-semibold text-kr-text'}
 >
 {city.nameUk} ({activeCurrency.code})
 </Link>
 ) : (
 <>
 <Link href={`/${city.slug}/usd`} className="transition hover:text-kr-accent">
 {city.nameUk}
 </Link>
 <ChevronRight className="h-4 w-4 text-kr-muted" />
 <Link
 href={`/${city.slug}/${currencySlug}`}
 className={activeDistrict ? 'transition hover:text-kr-accent' : 'font-semibold text-kr-text'}
 >
 {activeCurrency.code}
 </Link>
 </>
 )}
 {activeDistrict && (
 <>
 <ChevronRight className="h-4 w-4 text-kr-muted" />
 <span className="font-semibold text-kr-text">{activeDistrict.nameUk}</span>
 </>
 )}
 </nav>

 {/* SEO Heading */}
 <div>
 <h1 className="text-3xl font-bold leading-tight tracking-tight text-kr-text sm:text-4xl">
 Курс {activeCurrency.nameGenitiveUk} ({activeCurrency.code}) в обмінниках{' '}
 {city.nameLocativeUk}
 {activeDistrict ? ` — ${activeDistrict.nameUk}` : ''}
 </h1>
 <p className="mt-2.5 max-w-3xl text-base text-kr-muted">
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
 bankBranches={bankBranches}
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
