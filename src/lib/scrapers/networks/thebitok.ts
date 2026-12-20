import type { CurrencyCode } from '@/db/seed-data';

export interface TheBitokRateRow {
  citySlug: 'bila-tserkva';
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

const SUPPORTED = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

/**
 * Офіційний адаптер мережі TheBitok (Біла Церква, https://thebitok.com/).
 * Витягує актуальні курси з вбудованого JSON payload (тільки is_active=1).
 */
export async function fetchTheBitokRates(): Promise<TheBitokRateRow[]> {
  const res = await fetch('https://thebitok.com/', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`thebitok.com returned HTTP ${res.status}`);
  }

  const html = await res.text();
  // У Next.js RSC payload JSON екранований як \"currency_code\":\"USD\",...,\"buy_rate\":45.05,\"sell_rate\":45.5,\"is_active\":1
  const regex =
    /\\?"currency_code\\?":\\?"([A-Z]{3})\\?",[^}]{0,120}\\?"buy_rate\\?":([0-9.]+),\\?"sell_rate\\?":([0-9.]+),\\?"is_active\\?":1/gi;

  const seen = new Set<CurrencyCode>();
  const results: TheBitokRateRow[] = [];

  let m: RegExpExecArray | null;
  while ((m = regex.exec(html)) !== null) {
    const code = m[1].toUpperCase() as CurrencyCode;
    if (!SUPPORTED.has(code) || seen.has(code)) continue;

    const buyRate = Number(m[2]);
    const sellRate = Number(m[3]);
    if (!Number.isFinite(buyRate) || !Number.isFinite(sellRate) || buyRate <= 0 || sellRate <= 0) {
      continue;
    }
    if (buyRate > sellRate) continue;

    seen.add(code);
    results.push({
      citySlug: 'bila-tserkva',
      currencyCode: code,
      buyRate: Number(buyRate.toFixed(4)),
      sellRate: Number(sellRate.toFixed(4)),
    });
  }

  if (results.length === 0) {
    throw new Error('TheBitok: не вдалося витягти жодного активного курсу');
  }

  return results;
}
