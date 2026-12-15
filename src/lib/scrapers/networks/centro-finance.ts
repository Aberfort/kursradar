import type { CurrencyCode } from '@/db/seed-data';

const VALID_CURRENCIES = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

export interface CentroFinanceParsedRate {
  citySlug: 'lviv';
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

export async function fetchCentroFinanceRates(): Promise<CentroFinanceParsedRate[]> {
  const url = 'https://centro-finance.com.ua';
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0)',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`${url} returned HTTP ${res.status}`);
  }

  const html = await res.text();
  const seen = new Set<CurrencyCode>();
  const results: CentroFinanceParsedRate[] = [];

  const rowRegex =
    /<tr>\s*<td>(USD|EUR|PLN|GBP|CHF)<\/td>\s*<td>([0-9.]+)<\/td>\s*<td>([0-9.]+)<\/td>/gi;

  let match: RegExpExecArray | null;
  while ((match = rowRegex.exec(html)) !== null) {
    const code = match[1].toUpperCase() as CurrencyCode;
    if (!VALID_CURRENCIES.has(code) || seen.has(code)) continue;

    const buy = Number(match[2]);
    const sell = Number(match[3]);
    if (!Number.isFinite(buy) || !Number.isFinite(sell) || buy <= 0 || sell <= 0) {
      continue;
    }

    seen.add(code);
    results.push({
      citySlug: 'lviv',
      currencyCode: code,
      buyRate: Number(buy.toFixed(4)),
      sellRate: Number(sell.toFixed(4)),
    });
  }

  return results;
}
