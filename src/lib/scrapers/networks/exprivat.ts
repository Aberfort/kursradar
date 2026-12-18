import type { CurrencyCode } from '@/db/seed-data';

export interface ExprivatRateRow {
  citySlug: 'odesa';
  addressMatch: string;
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

interface ExprivatApiItem {
  address?: string;
  code?: string;
  buy?: string | number;
  sell?: string | number;
}

/**
 * Офіційний JSON-адаптер мережі Exprivat в Одесі (https://exprivat.com.ua/api/rates).
 * Повертає реальні курси по кожному відділенню (USD новий -> USD, EUR -> EUR).
 */
export async function fetchExprivatRates(): Promise<ExprivatRateRow[]> {
  const res = await fetch('https://exprivat.com.ua/api/rates', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Exprivat API returned HTTP ${res.status}`);
  }

  const items = (await res.json()) as ExprivatApiItem[];
  if (!Array.isArray(items)) {
    throw new Error('Exprivat API returned unexpected payload');
  }

  const results: ExprivatRateRow[] = [];
  const seen = new Set<string>();

  // Пріоритет usdnew (стандартний синій USD), фолбек на usd якщо usdnew немає
  const ordered = [...items].sort((a, b) => {
    const score = (c?: string) => (c === 'usdnew' ? 0 : c === 'eur' ? 1 : 2);
    return score(a.code) - score(b.code);
  });

  for (const item of ordered) {
    const rawCode = (item.code ?? '').toLowerCase();
    let currencyCode: CurrencyCode | null = null;
    if (rawCode === 'usdnew' || rawCode === 'usd') currencyCode = 'USD';
    else if (rawCode === 'eur') currencyCode = 'EUR';
    else if (rawCode === 'pln') currencyCode = 'PLN';
    else if (rawCode === 'gbp') currencyCode = 'GBP';
    else if (rawCode === 'chf') currencyCode = 'CHF';

    if (!currencyCode || !item.address) continue;

    const addressMatch = item.address.trim();
    const key = `${addressMatch}|${currencyCode}`;
    if (seen.has(key)) continue;

    const buyRate = Number(String(item.buy ?? '').replace(',', '.'));
    const sellRate = Number(String(item.sell ?? '').replace(',', '.'));
    if (!Number.isFinite(buyRate) || !Number.isFinite(sellRate) || buyRate <= 0 || sellRate <= 0) {
      continue;
    }
    if (buyRate > sellRate) continue;

    seen.add(key);
    results.push({
      citySlug: 'odesa',
      addressMatch,
      currencyCode,
      buyRate: Number(buyRate.toFixed(4)),
      sellRate: Number(sellRate.toFixed(4)),
    });
  }

  if (results.length === 0) {
    throw new Error('Exprivat: не вдалося отримати жодного валідного курсу');
  }

  return results;
}
