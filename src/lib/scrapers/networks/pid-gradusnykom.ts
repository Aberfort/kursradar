import type { CurrencyCode } from '@/db/seed-data';

export interface PidGradusnykomRateRow {
  citySlug: 'kharkiv';
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
  wholesaleBuyRate?: number;
  wholesaleSellRate?: number;
  wholesaleMinAmount?: number;
}

const SUPPORTED = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

/**
 * Офіційний HTML-адаптер пункту обміну «Під Градусником» (Харків, пл. Конституції, 21).
 * Джерело: https://obmen-valut.kharkov.ua/ (опт від 1000 + роздріб).
 */
export async function fetchPidGradusnykomRates(): Promise<PidGradusnykomRateRow[]> {
  const res = await fetch('https://obmen-valut.kharkov.ua/', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`obmen-valut.kharkov.ua returned HTTP ${res.status}`);
  }

  const html = await res.text();
  const rowRegex =
    /<td[^>]*class="buy"[^>]*>\s*([0-9.,]+)\s*<\/td>\s*<td[^>]*class="cn"[^>]*>[\s\S]*?<span[^>]*class="nm"[^>]*>([A-Z]{3})<\/span><\/span>(?:<span[^>]*class="city"[^>]*>([^<]*)<\/span>)?<\/td>\s*<td[^>]*class="sell"[^>]*>\s*([0-9.,]+)\s*<\/td>/gi;

  const wholesale = new Map<CurrencyCode, { buy: number; sell: number }>();
  const retail = new Map<CurrencyCode, { buy: number; sell: number }>();

  let m: RegExpExecArray | null;
  while ((m = rowRegex.exec(html)) !== null) {
    const buy = Number(m[1].replace(',', '.'));
    const code = m[2].toUpperCase() as CurrencyCode;
    const note = (m[3] ?? '').trim().toLowerCase();
    const sell = Number(m[4].replace(',', '.'));

    if (!SUPPORTED.has(code)) continue;
    if (!Number.isFinite(buy) || !Number.isFinite(sell) || buy <= 0 || sell <= 0) continue;
    if (buy > sell) continue;
    // Для USD беремо нові купюри як основний курс (старі вказуємо через фічу old_bills)
    if (code === 'USD' && note.includes('стар')) continue;

    // Перша поява валюти на сторінці — оптовий блок, друга — роздрібний
    if (!wholesale.has(code)) {
      wholesale.set(code, { buy, sell });
    } else if (!retail.has(code)) {
      retail.set(code, { buy, sell });
    }
  }

  const results: PidGradusnykomRateRow[] = [];
  for (const code of SUPPORTED) {
    const opt = wholesale.get(code);
    const ret = retail.get(code);
    if (!opt && !ret) continue;

    const base = ret ?? opt!;
    const hasDistinctOpt =
      opt &&
      ret &&
      opt.buy <= opt.sell &&
      (opt.buy >= ret.buy || opt.sell <= ret.sell);

    results.push({
      citySlug: 'kharkiv',
      currencyCode: code,
      buyRate: Number(base.buy.toFixed(4)),
      sellRate: Number(base.sell.toFixed(4)),
      wholesaleBuyRate: hasDistinctOpt ? Number(opt!.buy.toFixed(4)) : undefined,
      wholesaleSellRate: hasDistinctOpt ? Number(opt!.sell.toFixed(4)) : undefined,
      wholesaleMinAmount: hasDistinctOpt ? 1000 : undefined,
    });
  }

  if (results.length === 0) {
    throw new Error('obmen-valut.kharkov.ua: не вдалося витягти жодного валідного курсу');
  }

  return results;
}
