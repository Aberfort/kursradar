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
import { buildPageMetadata, truncateAtWord } from '@/lib/seo';
import { formatRate } from '@/lib/utils';

export const revalidate = 1800;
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
  const activeRates = branches
    .map((b) => b.rates.find((r) => r.currencyCode === currency.code && !r.isQuarantined))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));
  const buyRates = activeRates.map((r) => r.buyRate);
  const sellRates = activeRates.map((r) => r.sellRate);
  const maxBuy = buyRates.length ? Math.max(...buyRates) : null;
  const minSell = sellRates.length ? Math.min(...sellRates) : null;

  const rawTitle =
    maxBuy && minSell
      ? `Курс ${currency.nameGenitiveUk} ${city.nameLocativeUk} сьогодні: ${formatRate(maxBuy)}/${formatRate(minSell)} ₴`
      : minSell
        ? `Курс ${currency.nameGenitiveUk} ${city.nameLocativeUk} сьогодні — від ${formatRate(minSell)} ₴`
        : `Курс ${currency.nameGenitiveUk} (${currency.code}) ${city.nameLocativeUk} сьогодні`;

  const rawDesc =
    maxBuy && minSell
      ? `Обмінники ${city.nameLocativeUk} сьогодні: здати ${currency.code} до ${formatRate(maxBuy)} ₴, купити від ${formatRate(minSell)} ₴. Порівняйте ${activeRates.length} кас на карті, оптові курси та графік роботи.`
      : `Актуальний готівковий курс ${currency.nameGenitiveUk} (${currency.code}) в обмінниках ${city.nameLocativeUk} сьогодні: роздріб та опт, пункти обміну поруч на карті та час перевірки.`;

  return buildPageMetadata({
    title: truncateAtWord(rawTitle, 58),
    description: truncateAtWord(rawDesc, 158),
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
