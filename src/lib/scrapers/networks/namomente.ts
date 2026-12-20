import type { CurrencyCode } from '@/db/seed-data';

const VALID_CURRENCIES = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

export interface NamomenteParsedRate {
  citySlug: 'kyiv' | 'lviv' | 'poltava' | 'dnipro' | 'odesa' | 'kamianske' | 'kremenchuk';
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

const CITY_ENDPOINTS: Array<{
  citySlug: 'kyiv' | 'lviv' | 'poltava' | 'dnipro' | 'odesa' | 'kamianske' | 'kremenchuk';
  url: string;
}> = [
  { citySlug: 'kyiv', url: 'https://kyiv.namomente.ua' },
  { citySlug: 'lviv', url: 'https://lviv.namomente.ua' },
  { citySlug: 'poltava', url: 'https://poltava.namomente.ua' },
  { citySlug: 'dnipro', url: 'https://dnipro.namomente.ua' },
  { citySlug: 'odesa', url: 'https://odesa.namomente.ua' },
  { citySlug: 'kamianske', url: 'https://kamianske.namomente.ua' },
  { citySlug: 'kremenchuk', url: 'https://kremenchuk.namomente.ua' },
];

export async function fetchNamomenteRates(): Promise<NamomenteParsedRate[]> {
  const results: NamomenteParsedRate[] = [];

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
    const seen = new Set<CurrencyCode>();

    // Парсимо теги <option ...> незалежно від порядку атрибутів data-pair / data-rates
    const optionRegex = /<option\b[^>]*data-pair="(USD|EUR|PLN|GBP|CHF)\/UAH"[^>]*>/gi;

    let match: RegExpExecArray | null;
    while ((match = optionRegex.exec(html)) !== null) {
      const tag = match[0];
      const code = match[1].toUpperCase() as CurrencyCode;
      if (!VALID_CURRENCIES.has(code) || seen.has(code)) continue;

      const ratesMatch = tag.match(/data-rates="\[([0-9.]+),\s*([0-9.]+)\]"/i);
      if (!ratesMatch) continue;

      const buy = Number(ratesMatch[1]);
      const sell = Number(ratesMatch[2]);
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
