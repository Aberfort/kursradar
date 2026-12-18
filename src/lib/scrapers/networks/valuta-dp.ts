import type { CurrencyCode } from '@/db/seed-data';

export interface ValutaDpRateRow {
  citySlug: 'dnipro';
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

const SUPPORTED = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

/**
 * Офіційний HTML-адаптер пункту обміну Valuta.dp.ua (Дніпро, просп. Дмитра Яворницького, 53).
 */
export async function fetchValutaDpRates(): Promise<ValutaDpRateRow[]> {
  const res = await fetch('https://valuta.dp.ua/', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`valuta.dp.ua returned HTTP ${res.status}`);
  }

  const html = await res.text();
  const tableMatch = html.match(/<table[^>]*>[\s\S]*?<\/table>/i);
  if (!tableMatch) {
    throw new Error('valuta.dp.ua: таблицю курсів не знайдено');
  }

  const tableHtml = tableMatch[0];
  const codes: string[] = [];
  const codeRegex = /<span[^>]*class="[^"]*eng-name[^"]*"[^>]*>([A-Z]{3})<\/span>/gi;
  let m: RegExpExecArray | null;
  while ((m = codeRegex.exec(tableHtml)) !== null) {
    codes.push(m[1].toUpperCase());
  }

  const rowMatches = [...tableHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  const buyRow = rowMatches.find((r) => /купівля|покупка/i.test(r[1]));
  const sellRow = rowMatches.find((r) => /продаж/i.test(r[1]));

  if (!buyRow || !sellRow || codes.length === 0) {
    throw new Error('valuta.dp.ua: не вдалося розпізнати рядки купівлі/продажу');
  }

  const extractValues = (rowHtml: string): number[] => {
    const vals: number[] = [];
    const valRegex = /<span[^>]*class="[^"]*currency-value[^"]*"[^>]*>([0-9.,]+)<\/span>/gi;
    let vm: RegExpExecArray | null;
    while ((vm = valRegex.exec(rowHtml)) !== null) {
      vals.push(Number(vm[1].replace(',', '.')));
    }
    return vals;
  };

  const buyVals = extractValues(buyRow[1]);
  const sellVals = extractValues(sellRow[1]);
  const results: ValutaDpRateRow[] = [];

  for (let i = 0; i < Math.min(codes.length, buyVals.length, sellVals.length); i++) {
    const code = codes[i] as CurrencyCode;
    if (!SUPPORTED.has(code)) continue;
    const buyRate = buyVals[i];
    const sellRate = sellVals[i];
    if (!Number.isFinite(buyRate) || !Number.isFinite(sellRate) || buyRate <= 0 || sellRate <= 0) {
      continue;
    }
    if (buyRate > sellRate) continue;
    // Пропускаємо нульовий спред (індикатив без реального продажу)
    if (buyRate === sellRate) continue;

    results.push({
      citySlug: 'dnipro',
      currencyCode: code,
      buyRate: Number(buyRate.toFixed(4)),
      sellRate: Number(sellRate.toFixed(4)),
    });
  }

  if (results.length === 0) {
    throw new Error('valuta.dp.ua: не вдалося витягти жодного валідного курсу');
  }

  return results;
}
