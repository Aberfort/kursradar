import type { CurrencyCode } from '@/db/seed-data';

export interface ChangeKyivRateRow {
  citySlug: 'kyiv';
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

const PAIR_MAP: Array<{ attr: string; code: CurrencyCode }> = [
  { attr: 'usd_uah', code: 'USD' },
  { attr: 'eur_uah', code: 'EUR' },
  { attr: 'pln_uah', code: 'PLN' },
  { attr: 'gbp_uah', code: 'GBP' },
  { attr: 'chf_uah', code: 'CHF' },
];

/**
 * Офіційний HTML-адаптер мережі Change Kyiv (change.kiev.ua).
 */
export async function fetchChangeKyivRates(): Promise<ChangeKyivRateRow[]> {
  const res = await fetch('https://change.kiev.ua/', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Change Kyiv HTTP ${res.status}`);
  }
  const html = await res.text();
  const rows: ChangeKyivRateRow[] = [];

  for (const { attr, code } of PAIR_MAP) {
    const startIdx = html.search(new RegExp(`data-valutes=["']${attr}["']`, 'i'));
    if (startIdx === -1) continue;
    const nextIdx = html.indexOf('data-valutes=', startIdx + 20);
    const snippet = html.slice(
      startIdx,
      nextIdx !== -1 ? Math.min(nextIdx, startIdx + 2500) : startIdx + 2500
    );
    const sellMatch = snippet.match(/class=["']sell["'][^>]*>\s*([0-9]+[.,][0-9]+)/i);
    const buyMatch = snippet.match(/class=["']buy["'][^>]*>\s*([0-9]+[.,][0-9]+)/i);
    if (!sellMatch || !buyMatch) continue;

    // На сайті change.kiev.ua: .sell = клієнт продає (купівля каси), .buy = клієнт купує (продаж каси)
    const buyRate = Number(sellMatch[1].replace(',', '.'));
    const sellRate = Number(buyMatch[1].replace(',', '.'));
    if (!Number.isFinite(buyRate) || !Number.isFinite(sellRate) || buyRate <= 0 || buyRate > sellRate) {
      continue;
    }
    rows.push({
      citySlug: 'kyiv',
      currencyCode: code,
      buyRate,
      sellRate,
    });
  }

  if (rows.length === 0) {
    throw new Error('Change Kyiv: не вдалося розпарсити жодної валютної пари');
  }

  return rows;
}
