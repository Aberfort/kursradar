import {
  getBranchesForCity,
  getCities,
  type BranchWithRatesDTO,
  type CityDTO,
} from './repository';

export interface CityMarketSummary {
  city: CityDTO;
  bestUsdBuy: number | null;
  bestUsdSell: number | null;
  bestUsdWholesaleSell: number | null;
  bestEurSell: number | null;
  bestPlnSell: number | null;
  spread: number | null;
  generatorCount: number;
}

export async function getCityMarketSummaries(): Promise<{
  cities: CityDTO[];
  summaries: CityMarketSummary[];
  branchesByCity: Record<string, BranchWithRatesDTO[]>;
}> {
  const rawCities = await getCities();
  const cities = [...rawCities].sort(
    (a, b) => b.branchCount - a.branchCount || b.population - a.population
  );

  const branchesByCity: Record<string, BranchWithRatesDTO[]> = {};
  const summaries = await Promise.all(
    cities.map(async (city) => {
      const branches = await getBranchesForCity({ citySlug: city.slug });
      branchesByCity[city.slug] = branches;

      const usdRates = branches
        .map((b) => b.rates.find((r) => r.currencyCode === 'USD'))
        .filter((v): v is NonNullable<typeof v> => Boolean(v));
      const eurRates = branches
        .map((b) => b.rates.find((r) => r.currencyCode === 'EUR'))
        .filter((v): v is NonNullable<typeof v> => Boolean(v));
      const plnRates = branches
        .map((b) => b.rates.find((r) => r.currencyCode === 'PLN'))
        .filter((v): v is NonNullable<typeof v> => Boolean(v));

      const bestUsdBuy = usdRates.length
        ? Math.max(...usdRates.map((r) => r.buyRate))
        : null;
      const bestUsdSell = usdRates.length
        ? Math.min(...usdRates.map((r) => r.sellRate))
        : null;
      const bestUsdWholesaleSell = usdRates.some((r) => r.wholesaleSellRate != null)
        ? Math.min(
            ...usdRates
              .map((r) => r.wholesaleSellRate)
              .filter((v): v is number => typeof v === 'number')
          )
        : null;
      const bestEurSell = eurRates.length
        ? Math.min(...eurRates.map((r) => r.sellRate))
        : null;
      const bestPlnSell = plnRates.length
        ? Math.min(...plnRates.map((r) => r.sellRate))
        : null;

      return {
        city,
        bestUsdBuy,
        bestUsdSell,
        bestUsdWholesaleSell,
        bestEurSell,
        bestPlnSell,
        spread:
          bestUsdBuy != null && bestUsdSell != null
            ? Math.max(0, bestUsdSell - bestUsdBuy)
            : null,
        generatorCount: branches.filter((b) => b.features.generator).length,
      };
    })
  );

  return { cities, summaries, branchesByCity };
}
