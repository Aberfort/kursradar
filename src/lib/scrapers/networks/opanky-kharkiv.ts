import type { CurrencyCode } from '@/db/seed-data';

export interface OpankyKharkivRateRow {
  citySlug: 'kharkiv';
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

const SUPPORTED = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

/**
 * Офіційний HTML-адаптер пункту обміну «Опаньки» (Харків, вул. Полтавський Шлях, 113).
 * Джерело: https://obmen-valut.kh.ua/
 */
export async function fetchOpankyKharkivRates(): Promise<OpankyKharkivRateRow[]> {
  const res = await fetch('https://obmen-valut.kh.ua/', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`obmen-valut.kh.ua returned HTTP ${res.status}`);
  }

  const html = await res.text();
  const rowRegex =
    /<b>([A-Z]{3})\s*\/\s*UAH<\/b>[\s\S]*?<span[^>]*class="opt"[^>]*>\s*([0-9.,]+)\s*<\/span>[\s\S]*?<span[^>]*class="opt"[^>]*>\s*([0-9.,]+)\s*<\/span>/gi;

  const seen = new Set<CurrencyCode>();
  const results: OpankyKharkivRateRow[] = [];

  let m: RegExpExecArray | null;
  while ((m = rowRegex.exec(html)) !== null) {
    const code = m[1].toUpperCase() as CurrencyCode;
    if (!SUPPORTED.has(code) || seen.has(code)) continue;

    const buyRate = Number(m[2].replace(',', '.'));
    const sellRate = Number(m[3].replace(',', '.'));
    if (!Number.isFinite(buyRate) || !Number.isFinite(sellRate) || buyRate <= 0 || sellRate <= 0) {
      continue;
    }
    if (buyRate > sellRate) continue;

    seen.add(code);
    results.push({
      citySlug: 'kharkiv',
      currencyCode: code,
      buyRate: Number(buyRate.toFixed(4)),
      sellRate: Number(sellRate.toFixed(4)),
    });
  }

  if (results.length === 0) {
    throw new Error('obmen-valut.kh.ua: не вдалося витягти жодного валідного курсу');
  }

  return results;
}
