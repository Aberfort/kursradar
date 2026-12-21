import type { CurrencyCode } from '@/db/seed-data';

export interface Money24RateRow {
  citySlug: 'uzhhorod' | 'mukachevo' | 'lutsk';
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

const CODE_MAP: Record<string, CurrencyCode> = {
  usdg: 'USD',
  usd: 'USD',
  eur: 'EUR',
  pln: 'PLN',
  gbp: 'GBP',
  chf: 'CHF',
};

const CITY_REGIONS: Array<{ citySlug: 'uzhhorod' | 'mukachevo' | 'lutsk'; regionId: number }> = [
  { citySlug: 'uzhhorod', regionId: 1 },
  { citySlug: 'mukachevo', regionId: 2 },
  { citySlug: 'lutsk', regionId: 54 },
];

interface Money24RawRate {
  currCode?: string;
  type?: string; // 'buy' | 'sal'
  rate?: number | string;
  status?: string;
}

/**
 * Офіційний REST API адаптер мережі Money24 (money24.com.ua).
 * Повертає актуальні готівкові курси для Ужгорода, Мукачева та Луцька.
 */
export async function fetchMoney24Rates(): Promise<Money24RateRow[]> {
  const results: Money24RateRow[] = [];

  const settled = await Promise.allSettled(
    CITY_REGIONS.map(async ({ citySlug, regionId }) => {
      const url = `https://money24.com.ua/rest/v-1/rates/department-and-region-v2/${regionId}/1`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Money24 ${citySlug} HTTP ${res.status}`);

      const json = (await res.json()) as { result?: { rates?: Money24RawRate[] } };
      const rawRates = json.result?.rates ?? [];

      const map = new Map<CurrencyCode, { buy?: number; sell?: number }>();
      for (const item of rawRates) {
        if (item.status && item.status !== 'on') continue;
        const code = item.currCode ? CODE_MAP[item.currCode.toLowerCase()] : undefined;
        if (!code) continue;

        const num = Number(item.rate);
        if (!Number.isFinite(num) || num <= 0) continue;

        const entry = map.get(code) ?? {};
        if (item.type === 'buy') entry.buy = num;
        else if (item.type === 'sal' || item.type === 'sell') entry.sell = num;
        map.set(code, entry);
      }

      const cityRows: Money24RateRow[] = [];
      for (const [currencyCode, pair] of map.entries()) {
        if (!pair.buy || !pair.sell || pair.buy > pair.sell) continue;
        cityRows.push({
          citySlug,
          currencyCode,
          buyRate: Number(pair.buy.toFixed(4)),
          sellRate: Number(pair.sell.toFixed(4)),
        });
      }
      return cityRows;
    })
  );

  for (const r of settled) {
    if (r.status === 'fulfilled') results.push(...r.value);
  }

  if (results.length === 0) {
    throw new Error('Money24: не вдалося отримати жодного валідного курсу');
  }

  return results;
}
