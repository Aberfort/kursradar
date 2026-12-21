import type { CurrencyCode } from '@/db/seed-data';

export interface GarantMoneyRateRow {
  citySlug: 'kyiv' | 'irpin';
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
  wholesaleBuyRate: number | null;
  wholesaleSellRate: number | null;
  wholesaleMinAmount: number;
}

const VALID_CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'PLN', 'GBP', 'CHF'];

const CITY_ENDPOINTS: Array<{ citySlug: 'kyiv' | 'irpin'; url: string }> = [
  { citySlug: 'kyiv', url: 'https://garant.money/uk-UA/gorod-kursov-valiut/kyiv/__data.json' },
  { citySlug: 'irpin', url: 'https://garant.money/uk-UA/gorod-kursov-valiut/irpen/__data.json' },
];

function resolveDevalue(arr: unknown[], idx: number, seen = new Set<number>()): unknown {
  if (typeof idx !== 'number' || idx < 0 || idx >= arr.length) return idx;
  if (seen.has(idx)) return null;
  const val = arr[idx];
  if (val === null || typeof val !== 'object') return val;
  const nextSeen = new Set(seen);
  nextSeen.add(idx);
  if (Array.isArray(val)) {
    return val.map((item) => (typeof item === 'number' ? resolveDevalue(arr, item, nextSeen) : item));
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    out[k] = typeof v === 'number' ? resolveDevalue(arr, v, nextSeen) : v;
  }
  return out;
}

interface TierRate {
  buy?: number;
  sell?: number;
}

/**
 * Офіційний JSON-адаптер мережі Garant Money (garant.money).
 * Повертає роздрібні та оптові (від 1000) курси по Києву та Ірпеню.
 */
export async function fetchGarantMoneyRates(): Promise<GarantMoneyRateRow[]> {
  const results: GarantMoneyRateRow[] = [];

  const settled = await Promise.allSettled(
    CITY_ENDPOINTS.map(async ({ citySlug, url }) => {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Garant Money ${citySlug} HTTP ${res.status}`);

      const json = (await res.json()) as { nodes?: Array<{ data?: unknown[] } | null> };
      const dataArr = json.nodes?.[2]?.data;
      if (!Array.isArray(dataArr)) {
        throw new Error(`Garant Money ${citySlug}: unexpected __data.json payload`);
      }

      const resolved = resolveDevalue(dataArr, 0) as {
        currentBestRates?: Record<string, Record<string, TierRate>>;
      };
      const bestRates = resolved?.currentBestRates;
      if (!bestRates) return [];

      const cityRows: GarantMoneyRateRow[] = [];
      for (const code of VALID_CURRENCIES) {
        const entry = bestRates[code];
        if (!entry) continue;

        const retail = entry['0'] ?? entry['500+'];
        const buyRate = Number(retail?.buy);
        const sellRate = Number(retail?.sell);
        if (!Number.isFinite(buyRate) || !Number.isFinite(sellRate) || buyRate <= 0 || buyRate > sellRate) {
          continue;
        }

        const opt = entry['1000+'] ?? entry['500+'];
        const optBuy = Number(opt?.buy);
        const optSell = Number(opt?.sell);
        const validOpt =
          Number.isFinite(optBuy) &&
          Number.isFinite(optSell) &&
          optBuy > 0 &&
          optBuy <= optSell &&
          (optBuy !== buyRate || optSell !== sellRate);

        cityRows.push({
          citySlug,
          currencyCode: code,
          buyRate: Number(buyRate.toFixed(4)),
          sellRate: Number(sellRate.toFixed(4)),
          wholesaleBuyRate: validOpt ? Number(optBuy.toFixed(4)) : null,
          wholesaleSellRate: validOpt ? Number(optSell.toFixed(4)) : null,
          wholesaleMinAmount: entry['1000+'] ? 1000 : 500,
        });
      }

      return cityRows;
    })
  );

  for (const r of settled) {
    if (r.status === 'fulfilled') results.push(...r.value);
  }

  if (results.length === 0) {
    throw new Error('Garant Money: не вдалося отримати жодного валідного курсу');
  }

  return results;
}
