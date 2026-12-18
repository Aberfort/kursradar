import type { CurrencyCode } from '@/db/seed-data';

export interface SwapsRateRow {
  citySlug: string;
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
  wholesaleBuyRate: number | null;
  wholesaleSellRate: number | null;
  wholesaleMinAmount: number;
}

const SUPPORTED: Set<string> = new Set(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

const SWAPS_CITY_URLS: Array<{ citySlug: string; url: string }> = [
  { citySlug: 'kyiv', url: 'https://swaps.com.ua/' },
  { citySlug: 'kharkiv', url: 'https://swaps.com.ua/kharkiv/' },
];

interface SwapsCurrencyItem {
  code?: string;
  buy?: number | string;
  sell?: number | string;
  buy_opt?: number | string;
  sell_opt?: number | string;
}

/**
 * Офіційний адаптер мережі Swaps (swaps.com.ua) — роздріб та опт (Київ, Харків).
 */
export async function fetchSwapsRates(): Promise<SwapsRateRow[]> {
  const results: SwapsRateRow[] = [];

  const settled = await Promise.allSettled(
    SWAPS_CITY_URLS.map(async ({ citySlug, url }) => {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
          Accept: 'text/html',
        },
        signal: AbortSignal.timeout(12_000),
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Swaps ${citySlug} HTTP ${res.status}`);
      const html = await res.text();

      const m = html.match(/"data":(\[\{"title":"Ukrainian hryvnia"[\s\S]*?\}\])/);
      if (!m) throw new Error(`Swaps ${citySlug}: JSON block not found`);

      const parsed = JSON.parse(m[1]) as SwapsCurrencyItem[];
      const rows: SwapsRateRow[] = [];

      for (const item of parsed) {
        const code = item.code?.toUpperCase();
        if (!code || !SUPPORTED.has(code)) continue;

        const buyRate = Number(Number(item.buy).toFixed(2));
        const sellRate = Number(Number(item.sell).toFixed(2));
        if (!Number.isFinite(buyRate) || !Number.isFinite(sellRate) || buyRate <= 0 || buyRate > sellRate) {
          continue;
        }

        const optBuyRaw = Number(Number(item.buy_opt).toFixed(2));
        const optSellRaw = Number(Number(item.sell_opt).toFixed(2));
        const validOpt =
          Number.isFinite(optBuyRaw) &&
          Number.isFinite(optSellRaw) &&
          optBuyRaw > 0 &&
          optBuyRaw <= optSellRaw;

        rows.push({
          citySlug,
          currencyCode: code as CurrencyCode,
          buyRate,
          sellRate,
          wholesaleBuyRate: validOpt ? optBuyRaw : null,
          wholesaleSellRate: validOpt ? optSellRaw : null,
          wholesaleMinAmount: 1000,
        });
      }

      return rows;
    })
  );

  for (const r of settled) {
    if (r.status === 'fulfilled') results.push(...r.value);
  }

  if (results.length === 0) {
    throw new Error('Swaps: не вдалося отримати жодного валідного курсу');
  }

  return results;
}
