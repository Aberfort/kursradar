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
  params: Promise<{ city: string; currency: string; district: string }>;
}): Promise<Metadata> {
  const { city: citySlug, currency: currencyParam, district: districtSlug } = await params;
  const [city, currencies, districts] = await Promise.all([
    getCityBySlug(citySlug),
    getCurrencies(),
    getDistrictsByCity(citySlug),
  ]);

  const currency = currencies.find(
    (c) => c.code.toLowerCase() === currencyParam.toLowerCase()
  );
  const district = districts.find((d) => d.slug === districtSlug.toLowerCase());
  if (!city || !currency || !district) return {};

  const branches = await getBranchesForCity({
    citySlug: city.slug,
    districtSlug: district.slug,
  });
  const activeRates = branches
    .map((b) => b.rates.find((r) => r.currencyCode === currency.code && !r.isQuarantined))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));
  const buyRates = activeRates.map((r) => r.buyRate);
  const sellRates = activeRates.map((r) => r.sellRate);
  const maxBuy = buyRates.length ? Math.max(...buyRates) : null;
  const minSell = sellRates.length ? Math.min(...sellRates) : null;

  const branchesWithCurrency = branches.filter((b) =>
    b.rates.some((r) => r.currencyCode === currency.code)
  );
  const isThinDistrict = branchesWithCurrency.length < 3;
  const cityCurrencyPath = `/${city.slug}/${currency.code.toLowerCase()}`;
  const districtPath = `${cityCurrencyPath}/${district.slug}`;

  const rawTitle =
    maxBuy && minSell
      ? `Курс ${currency.nameGenitiveUk} ${city.nameLocativeUk} (${district.nameUk}) — ${formatRate(maxBuy)}/${formatRate(minSell)} ₴`
      : minSell
        ? `Курс ${currency.nameGenitiveUk} ${city.nameLocativeUk} (${district.nameUk}) — від ${formatRate(minSell)} ₴`
        : `Обмінники ${city.nameLocativeUk} (${district.nameUk}) — курс ${currency.nameGenitiveUk}`;
  const rawDesc =
    maxBuy && minSell
      ? `Обмінники валют у районі ${district.nameUk} (${city.nameUk}): курс ${currency.nameGenitiveUk} (${currency.code}) сьогодні — купівля до ${formatRate(maxBuy)} ₴, продаж від ${formatRate(minSell)} ₴. Роздріб і опт на карті.`
      : `Обмінники валют у районі ${district.nameUk} (${city.nameUk}): актуальний курс ${currency.nameGenitiveUk} (${currency.code}) на карті, роздріб та опт.`;

  return buildPageMetadata({
    title: truncateAtWord(rawTitle, 55),
    description: truncateAtWord(rawDesc, 158),
    path: districtPath,
    canonicalPath: districtPath,
    robots: isThinDistrict ? { index: false, follow: true } : undefined,
  });
}

export default async function CityCurrencyDistrictPage({
  params,
}: {
  params: Promise<{ locale: string; city: string; currency: string; district: string }>;
}) {
  const { locale, city: citySlug, currency: currencyParam, district: districtSlug } = await params;
  setRequestLocale(locale);
  const [city, currencies, districts] = await Promise.all([
    getCityBySlug(citySlug),
    getCurrencies(),
    getDistrictsByCity(citySlug),
  ]);

  const activeCurrency = currencies.find(
    (c) => c.code.toLowerCase() === currencyParam.toLowerCase()
  );
  const activeDistrict = districts.find((d) => d.slug === districtSlug.toLowerCase());

  if (!city || !activeCurrency || !activeDistrict) notFound();

  const [districtBranches, allCityBranches, benchmarks] = await Promise.all([
    getBranchesForCity({ citySlug: city.slug, districtSlug: activeDistrict.slug }),
    getBranchesForCity({ citySlug: city.slug }),
    getBenchmarks(),
  ]);

  const branches = districtBranches.length > 0 ? districtBranches : allCityBranches;

  return (
    <CityPageShell
      city={{
        ...city,
        centerLat: activeDistrict.lat,
        centerLng: activeDistrict.lng,
        defaultZoom: 14,
      }}
      districts={districts}
      activeDistrict={activeDistrict}
      currencies={currencies}
      activeCurrency={activeCurrency}
      branches={branches}
      benchmarks={benchmarks}
    />
  );
}
