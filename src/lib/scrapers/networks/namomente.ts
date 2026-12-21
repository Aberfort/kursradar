import type { CurrencyCode } from '@/db/seed-data';

const VALID_CURRENCIES = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

export interface NamomenteParsedRate {
  citySlug: string;
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

const CITY_ENDPOINTS: Array<{
  citySlug: string;
  url: string;
}> = [
  { citySlug: 'kyiv', url: 'https://kyiv.namomente.ua' },
  { citySlug: 'lviv', url: 'https://lviv.namomente.ua' },
  { citySlug: 'poltava', url: 'https://poltava.namomente.ua' },
  { citySlug: 'dnipro', url: 'https://dnipro.namomente.ua' },
  { citySlug: 'odesa', url: 'https://odesa.namomente.ua' },
  { citySlug: 'kamianske', url: 'https://kamianske.namomente.ua' },
  { citySlug: 'kremenchuk', url: 'https://kremenchuk.namomente.ua' },
  { citySlug: 'zhytomyr', url: 'https://zhytomyr.namomente.ua' },
  { citySlug: 'zaporizhzhia', url: 'https://zaporizhzhia.namomente.ua' },
  { citySlug: 'ivano-frankivsk', url: 'https://ivano-frankivsk.namomente.ua' },
  { citySlug: 'uzhhorod', url: 'https://uzhhorod.namomente.ua' },
  { citySlug: 'khmelnytskyi', url: 'https://khmelnytskyi.namomente.ua' },
  { citySlug: 'chernivtsi', url: 'https://chernivtsi.namomente.ua' },
];

export async function fetchNamomenteRates(): Promise<NamomenteParsedRate[]> {
  const results: NamomenteParsedRate[] = [];

  // Фетчимо батчами по 3 піддомени з короткою паузою, щоб не спрацьовував rate-limit / anti-DDoS Namomente
  const BATCH_SIZE = 3;
  for (let i = 0; i < CITY_ENDPOINTS.length; i += BATCH_SIZE) {
    const batch = CITY_ENDPOINTS.slice(i, i + BATCH_SIZE);
    const settled = await Promise.allSettled(
      batch.map(async (endpoint) => {
        const res = await fetch(endpoint.url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
            Accept: 'text/html',
          },
          signal: AbortSignal.timeout(12_000),
          cache: 'no-store',
        });

        if (!res.ok) {
          throw new Error(`${endpoint.url} returned HTTP ${res.status}`);
        }

        const html = await res.text();
        const seen = new Set<CurrencyCode>();
        const cityRows: NamomenteParsedRate[] = [];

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
          if (!Number.isFinite(buy) || !Number.isFinite(sell) || buy <= 0 || sell <= 0 || buy > sell) {
            continue;
          }

          seen.add(code);
          cityRows.push({
            citySlug: endpoint.citySlug,
            currencyCode: code,
            buyRate: Number(buy.toFixed(4)),
            sellRate: Number(sell.toFixed(4)),
          });
        }

        return cityRows;
      })
    );

    for (const r of settled) {
      if (r.status === 'fulfilled') results.push(...r.value);
    }

    if (i + BATCH_SIZE < CITY_ENDPOINTS.length) {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  if (results.length === 0) {
    throw new Error('Namomente: не вдалося отримати жодного валідного курсу');
  }

  return results;
}
