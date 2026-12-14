import type { CurrencyCode } from '@/db/seed-data';

const TARGET_CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'PLN', 'GBP', 'CHF'];

interface NbuApiRow {
  cc: string;
  rate: number;
  exchangedate: string;
}

export async function fetchNbuOfficialRates(): Promise<
  Array<{
    providerKey: 'nbu';
    providerName: string;
    currencyCode: CurrencyCode;
    buyRate: number;
    sellRate: number;
  }>
> {
  const res = await fetch(
    'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json',
    {
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    throw new Error(`NBU API returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as NbuApiRow[];
  const results: Array<{
    providerKey: 'nbu';
    providerName: string;
    currencyCode: CurrencyCode;
    buyRate: number;
    sellRate: number;
  }> = [];

  for (const code of TARGET_CURRENCIES) {
    const match = data.find((item) => item.cc === code);
    if (match && Number.isFinite(match.rate) && match.rate > 0) {
      const rounded = Number(match.rate.toFixed(4));
      results.push({
        providerKey: 'nbu',
        providerName: 'НБУ (офіційний)',
        currencyCode: code,
        buyRate: rounded,
        sellRate: rounded,
      });
    }
  }

  return results;
}
