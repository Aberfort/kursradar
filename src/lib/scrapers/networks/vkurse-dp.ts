import type { CurrencyCode } from '@/db/seed-data';

export interface VkurseDpRateRow {
  citySlug: 'dnipro';
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

const PAIRS: Array<{ code: CurrencyCode; buyId: string; sellId: string }> = [
  { code: 'USD', buyId: 'dollarBuy', sellId: 'dollarSale' },
  { code: 'EUR', buyId: 'euroBuy', sellId: 'euroSale' },
  { code: 'PLN', buyId: 'plnBuy', sellId: 'plnSale' },
];

/**
 * Офіційний HTML-адаптер пункту обміну Vkurse.dp.ua (Дніпро, вул. Успенська, 7).
 */
export async function fetchVkurseDpRates(): Promise<VkurseDpRateRow[]> {
  const res = await fetch('https://vkurse.dp.ua/', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`vkurse.dp.ua returned HTTP ${res.status}`);
  }

  const html = await res.text();
  const results: VkurseDpRateRow[] = [];

  for (const { code, buyId, sellId } of PAIRS) {
    const buyMatch = html.match(new RegExp(`id="${buyId}"[^>]*>\\s*([0-9.,]+)\\s*<`, 'i'));
    const sellMatch = html.match(new RegExp(`id="${sellId}"[^>]*>\\s*([0-9.,]+)\\s*<`, 'i'));
    if (!buyMatch || !sellMatch) continue;

    const buyRate = Number(buyMatch[1].replace(',', '.'));
    const sellRate = Number(sellMatch[1].replace(',', '.'));
    if (!Number.isFinite(buyRate) || !Number.isFinite(sellRate) || buyRate <= 0 || sellRate <= 0) {
      continue;
    }
    if (buyRate > sellRate) continue;

    results.push({
      citySlug: 'dnipro',
      currencyCode: code,
      buyRate: Number(buyRate.toFixed(4)),
      sellRate: Number(sellRate.toFixed(4)),
    });
  }

  if (results.length === 0) {
    throw new Error('vkurse.dp.ua: не вдалося витягти жодного валідного курсу');
  }

  return results;
}
