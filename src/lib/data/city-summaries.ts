import {
  getAllActiveBranchesWithRates,
  getCities,
  type BranchWithRatesDTO,
  type CityDTO,
} from './repository';

export interface CityMarketSummary {
  city: CityDTO;
  bestUsdBuy: number | null;
  bestUsdSell: number | null;
  bestUsdWholesaleSell: number | null;
  bestEurBuy: number | null;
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
  const [rawCities, allBranches] = await Promise.all([
    getCities(),
    getAllActiveBranchesWithRates(),
  ]);
  const cities = [...rawCities].sort(
    (a, b) => b.branchCount - a.branchCount || b.population - a.population
  );

  const branchesByCity: Record<string, BranchWithRatesDTO[]> = {};
  for (const city of cities) {
    branchesByCity[city.slug] = [];
  }
  for (const branch of allBranches) {
    if (!branchesByCity[branch.citySlug]) {
      branchesByCity[branch.citySlug] = [];
    }
    branchesByCity[branch.citySlug].push(branch);
  }

  const summaries = cities.map((city) => {
    const branches = branchesByCity[city.slug] ?? [];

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
      // Опт показуємо лише тоді, коли він реально вигідніший за роздріб того ж відділення і кращий за кращий роздріб міста
      const validWholesaleSells = usdRates
        .filter(
          (r) =>
            typeof r.wholesaleSellRate === 'number' &&
            r.wholesaleSellRate < r.sellRate &&
            (bestUsdSell === null || r.wholesaleSellRate < bestUsdSell)
        )
        .map((r) => r.wholesaleSellRate as number);
      const bestUsdWholesaleSell = validWholesaleSells.length
        ? Math.min(...validWholesaleSells)
        : null;
      const bestEurBuy = eurRates.length
        ? Math.max(...eurRates.map((r) => r.buyRate))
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
        bestEurBuy,
        bestEurSell,
        bestPlnSell,
      spread:
        bestUsdBuy != null && bestUsdSell != null
          ? Math.max(0, bestUsdSell - bestUsdBuy)
          : null,
      generatorCount: branches.filter((b) => b.features.generator).length,
    };
  });

  return { cities, summaries, branchesByCity };
}
