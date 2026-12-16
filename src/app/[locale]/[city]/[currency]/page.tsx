import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import {
  getBenchmarks,
  getBranchesForCity,
  getCityBySlug,
  getCurrencies,
  getDistrictsByCity,
} from '@/lib/data/repository';
import { CityPageShell } from '@/components/exchange/CityPageShell';
import { buildPageMetadata } from '@/lib/seo';
import { formatRate } from '@/lib/utils';

export const revalidate = 300;
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string; currency: string }>;
}): Promise<Metadata> {
  const { city: citySlug, currency: currencyParam } = await params;
  const [city, currencies] = await Promise.all([
    getCityBySlug(citySlug),
    getCurrencies(),
  ]);
  const currency = currencies.find(
    (c) => c.code.toLowerCase() === currencyParam.toLowerCase()
  );
  if (!city || !currency) return {};

  const branches = await getBranchesForCity({ citySlug: city.slug });
  const sellRates = branches
    .map((b) => b.rates.find((r) => r.currencyCode === currency.code)?.sellRate)
    .filter((v): v is number => typeof v === 'number');
  const minSell = sellRates.length ? Math.min(...sellRates) : null;

  return buildPageMetadata({
    title: minSell
      ? `Курс ${currency.nameGenitiveUk} (${currency.code}) ${city.nameLocativeUk} сьогодні — від ${formatRate(minSell)} ₴`
      : `Курс ${currency.nameGenitiveUk} (${currency.code}) в обмінниках ${city.nameLocativeUk}`,
    description: `Актуальний готівковий курс ${currency.nameGenitiveUk} ${city.nameLocativeUk}: роздріб та опт, обмінники поруч на карті, час перевірки та індекс актуальності.`,
    path: `/${city.slug}/${currency.code.toLowerCase()}`,
  });
}

export default async function CityCurrencyPage({
  params,
}: {
  params: Promise<{ locale: string; city: string; currency: string }>;
}) {
  const { locale, city: citySlug, currency: currencyParam } = await params;
  setRequestLocale(locale);
  const [city, currencies] = await Promise.all([
    getCityBySlug(citySlug),
    getCurrencies(),
  ]);

  const activeCurrency = currencies.find(
    (c) => c.code.toLowerCase() === currencyParam.toLowerCase()
  );

  if (!city || !activeCurrency) notFound();

  const [districts, branches, benchmarks] = await Promise.all([
    getDistrictsByCity(city.slug),
    getBranchesForCity({ citySlug: city.slug }),
    getBenchmarks(),
  ]);

  return (
    <CityPageShell
      city={city}
      districts={districts}
      currencies={currencies}
      activeCurrency={activeCurrency}
      branches={branches}
      benchmarks={benchmarks}
    />
  );
}
