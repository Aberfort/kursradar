import type { CurrencyCode } from '@/db/seed-data';
import { getBenchmarks, getCurrencies } from './repository';
import { getCityMarketSummaries } from './city-summaries';
import type { CityRatePreview } from '@/components/converter/CurrencyConverterClient';

export const CONVERTER_PAIRS: Array<{
  slug: string;
  code: CurrencyCode;
  labelUk: string;
}> = [
  { slug: 'usd-to-uah', code: 'USD', labelUk: 'Долар США → Гривня' },
  { slug: 'eur-to-uah', code: 'EUR', labelUk: 'Євро → Гривня' },
  { slug: 'pln-to-uah', code: 'PLN', labelUk: 'Злотий → Гривня' },
  { slug: 'gbp-to-uah', code: 'GBP', labelUk: 'Фунт стерлінгів → Гривня' },
  { slug: 'chf-to-uah', code: 'CHF', labelUk: 'Швейцарський франк → Гривня' },
];

export async function getConverterPageData() {
  const [{ cities, branchesByCity }, currencies, benchmarks] = await Promise.all([
    getCityMarketSummaries(),
    getCurrencies(),
    getBenchmarks(),
  ]);

  const codes: CurrencyCode[] = ['USD', 'EUR', 'PLN', 'GBP', 'CHF'];
  const cityRates = {} as Record<CurrencyCode, CityRatePreview[]>;

  for (const code of codes) {
    cityRates[code] = cities.map((city) => {
      const list = branchesByCity[city.slug] ?? [];
      const rates = list
        .map((b) => b.rates.find((r) => r.currencyCode === code))
        .filter((r): r is NonNullable<typeof r> => Boolean(r));
      return {
        citySlug: city.slug,
        cityNameUk: city.nameUk,
        branchCount: city.branchCount,
        bestBuy: rates.length ? Math.max(...rates.map((r) => r.buyRate)) : null,
        bestSell: rates.length ? Math.min(...rates.map((r) => r.sellRate)) : null,
      };
    });
  }

  return { currencies, benchmarks, cityRates };
}
