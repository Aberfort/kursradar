import type { CurrencyCode } from '@/db/seed-data';

export interface Obmen24RateRow {
  citySlug: string;
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

const CITY_ID_MAP: Array<{ citySlug: string; cityId: string }> = [
  { citySlug: 'kharkiv', cityId: '050' },
  { citySlug: 'kyiv', cityId: '004' },
  { citySlug: 'odesa', cityId: '005' },
  { citySlug: 'lviv', cityId: '011' },
  { citySlug: 'dnipro', cityId: '002' },
  { citySlug: 'cherkasy', cityId: '058' },
  { citySlug: 'mykolaiv', cityId: '60' },
  { citySlug: 'ivano-frankivsk', cityId: '50' },
  { citySlug: 'uzhhorod', cityId: '025' },
  { citySlug: 'lutsk', cityId: '0015' },
  { citySlug: 'kremenchuk', cityId: '0014' },
  { citySlug: 'kamianske', cityId: '001' },
  { citySlug: 'kryvyi-rih', cityId: '003' },
];

const ISO_TO_CODE: Record<string, CurrencyCode> = {
  '840': 'USD',
  '978': 'EUR',
  '985': 'PLN',
  '826': 'GBP',
  '756': 'CHF',
};

interface Obmen24ApiResponse {
  city?: {
    exchange_rates?: Array<{
      code_currency?: string;
      code_currency_main?: string;
      buy?: string | number;
      sell?: string | number;
    }>;
  };
}

/**
 * Офіційний JSON-адаптер мережі Obmen24 (obmen24.com.ua).
 * Отримує реальні готівкові курси по 7 містах України (включно з Харковом, Києвом, Одесою, Львовом).
 */
export async function fetchObmen24Rates(): Promise<Obmen24RateRow[]> {
  const results: Obmen24RateRow[] = [];

  const settled = await Promise.allSettled(
    CITY_ID_MAP.map(async ({ citySlug, cityId }) => {
      const url = `https://obmen24.com.ua/wp-content/themes/obmen24/inc/live-currencies/index.php?city_id=${cityId}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Obmen24 ${citySlug} HTTP ${res.status}`);
      const json = (await res.json()) as Obmen24ApiResponse;
      const list = json.city?.exchange_rates ?? [];
      const cityRows: Obmen24RateRow[] = [];

      for (const item of list) {
        if (item.code_currency_main !== '980') continue;
        const code = item.code_currency ? ISO_TO_CODE[item.code_currency] : undefined;
        if (!code) continue;

        const buyRate = Number(String(item.buy ?? '').replace(',', '.'));
        const sellRate = Number(String(item.sell ?? '').replace(',', '.'));
        if (!Number.isFinite(buyRate) || !Number.isFinite(sellRate) || buyRate <= 0 || sellRate <= 0) {
          continue;
        }
        if (buyRate > sellRate) continue;

        cityRows.push({
          citySlug,
          currencyCode: code,
          buyRate,
          sellRate,
        });
      }
      return cityRows;
    })
  );

  for (const r of settled) {
    if (r.status === 'fulfilled') {
      results.push(...r.value);
    }
  }

  if (results.length === 0) {
    throw new Error('Obmen24: не вдалося отримати жодного валідного курсу');
  }

  return results;
}
