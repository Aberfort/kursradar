import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getBenchmarks,
  getBranchesForCity,
  getCityBySlug,
  getCurrencies,
  getDistrictsByCity,
} from '@/lib/data/repository';
import { CityPageShell } from '@/components/exchange/CityPageShell';
import { formatRate } from '@/lib/utils';

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>;
}): Promise<Metadata> {
  const { city: citySlug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) return {};

  const branches = await getBranchesForCity({ citySlug: city.slug });
  const bestSell = branches
    .map((b) => b.rates.find((r) => r.currencyCode === 'USD')?.sellRate)
    .filter((v): v is number => typeof v === 'number');
  const minSell = bestSell.length ? Math.min(...bestSell) : null;

  return {
    title: minSell
      ? `Обмінники ${city.nameLocativeUk} — курс долара від ${formatRate(minSell)} ₴ на карті`
      : `Обмінники та курс валют ${city.nameLocativeUk} на карті`,
    description: `Найближчі легальні обмінники валют ${city.nameLocativeUk}. Порівняння актуальних курсів USD, EUR, PLN, GBP, CHF (роздріб та опт) на карті.`,
    alternates: {
      canonical: `/${city.slug}`,
    },
  };
}

export default async function CityPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city: citySlug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) notFound();

  const [districts, currencies, branches, benchmarks] = await Promise.all([
    getDistrictsByCity(city.slug),
    getCurrencies(),
    getBranchesForCity({ citySlug: city.slug }),
    getBenchmarks(),
  ]);

  const usd = currencies.find((c) => c.code === 'USD') ?? currencies[0];

  return (
    <CityPageShell
      city={city}
      districts={districts}
      currencies={currencies}
      activeCurrency={usd}
      branches={branches}
      benchmarks={benchmarks}
    />
  );
}
