import type { CurrencyCode } from '@/db/seed-data';

const ISO_TO_CURRENCY: Record<string, CurrencyCode> = {
  '840': 'USD',
  '978': 'EUR',
  '985': 'PLN',
  '826': 'GBP',
  '756': 'CHF',
};

interface XChangeRawRate {
  code_currency: string;
  code_currency_main: string;
  buy: string;
  sell: string;
}

export interface XChangeParsedRate {
  citySlug: 'kyiv' | 'poltava' | 'vinnytsia';
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

const CITY_ENDPOINTS: Array<{
  citySlug: 'kyiv' | 'poltava' | 'vinnytsia';
  url: string;
}> = [
  { citySlug: 'kyiv', url: 'https://x-change-x.com/kyiv/' },
  { citySlug: 'poltava', url: 'https://x-change-x.com/poltava/' },
  { citySlug: 'vinnytsia', url: 'https://x-change-x.com/vinnitsa/' },
];

export async function fetchXChangeRates(): Promise<XChangeParsedRate[]> {
  const results: XChangeParsedRate[] = [];

  for (const endpoint of CITY_ENDPOINTS) {
    const res = await fetch(endpoint.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0)',
        Accept: 'text/html',
      },
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    });

    if (!res.ok) {
      throw new Error(`${endpoint.url} returned HTTP ${res.status}`);
    }

    const html = await res.text();
    const match = html.match(
      /class="js-city-rates"[^>]*?value='(\[[^\]]+\])'/i
    );
    if (!match) {
      throw new Error(`Не знайдено JSON js-city-rates на ${endpoint.url}`);
    }

    const raw = JSON.parse(match[1]) as XChangeRawRate[];
    const seen = new Set<CurrencyCode>();

    for (const item of raw) {
      if (item.code_currency_main !== '980') continue;
      const code = ISO_TO_CURRENCY[item.code_currency];
      if (!code || seen.has(code)) continue;

      const buy = Number(item.buy);
      const sell = Number(item.sell);
      if (!Number.isFinite(buy) || !Number.isFinite(sell) || buy <= 0 || sell <= 0) {
        continue;
      }

      seen.add(code);
      results.push({
        citySlug: endpoint.citySlug,
        currencyCode: code,
        buyRate: Number(buy.toFixed(4)),
        sellRate: Number(sell.toFixed(4)),
      });
    }
  }

  return results;
}
