import type { CurrencyCode } from '@/db/seed-data';

export interface GoverlaRateRow {
  citySlug: 'lutsk';
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

const SUPPORTED = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

interface GoverlaGraphqlResponse {
  data?: {
    point?: {
      rates?: Array<{
        currency?: { codeAlpha?: string };
        bid?: { absolute?: number };
        ask?: { absolute?: number };
      }>;
    };
  };
}

/**
 * Офіційний GraphQL-адаптер мережі «Говерла» (Луцьк, просп. Волі, 14).
 * Джерело: https://api.goverla.ua/graphql
 * Примітка: у GraphQL API Говерли USD/EUR/GBP/CHF передаються у сотих (4525 = 45.25),
 * а PLN — у тисячних (10820 = 10.820).
 */
export async function fetchGoverlaRates(): Promise<GoverlaRateRow[]> {
  const res = await fetch('https://api.goverla.ua/graphql', {
    method: 'POST',
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
      'Content-Type': 'application/json',
      Origin: 'https://goverla.ua',
    },
    body: JSON.stringify({
      operationName: 'Point',
      variables: { alias: 'goverla-ua' },
      query:
        'query Point($alias: Alias!) { point(alias: $alias) { id name updatedAt rates { currency { codeAlpha } bid { absolute } ask { absolute } } } }',
    }),
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Goverla GraphQL returned HTTP ${res.status}`);
  }

  const json = (await res.json()) as GoverlaGraphqlResponse;
  const rawRates = json.data?.point?.rates ?? [];
  const results: GoverlaRateRow[] = [];

  for (const item of rawRates) {
    const code = item.currency?.codeAlpha?.toUpperCase() as CurrencyCode | undefined;
    if (!code || !SUPPORTED.has(code)) continue;

    const rawBid = item.bid?.absolute;
    const rawAsk = item.ask?.absolute;
    if (typeof rawBid !== 'number' || typeof rawAsk !== 'number' || rawBid <= 0 || rawAsk <= 0) {
      continue;
    }

    const divisor = code === 'PLN' ? 1000 : 100;
    const buyRate = Number((rawBid / divisor).toFixed(4));
    const sellRate = Number((rawAsk / divisor).toFixed(4));
    if (!Number.isFinite(buyRate) || !Number.isFinite(sellRate) || buyRate > sellRate) {
      continue;
    }

    results.push({
      citySlug: 'lutsk',
      currencyCode: code,
      buyRate,
      sellRate,
    });
  }

  if (results.length === 0) {
    throw new Error('Goverla: не вдалося витягти жодного валідного курсу');
  }

  return results;
}
