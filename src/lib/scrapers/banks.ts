import type { CurrencyCode } from '@/db/seed-data';

interface PrivatBankRow {
  ccy: string;
  base_ccy: string;
  buy: string;
  sale: string;
}

interface MonobankRow {
  currencyCodeA: number;
  currencyCodeB: number;
  date: number;
  rateBuy?: number;
  rateSell?: number;
  rateCross?: number;
}

export interface BenchmarkRateInput {
  providerKey: string;
  providerName: string;
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

const ISO_TO_CURRENCY: Record<number, CurrencyCode> = {
  840: 'USD',
  978: 'EUR',
  985: 'PLN',
  826: 'GBP',
  756: 'CHF',
};

export async function fetchPrivatBankCashRates(): Promise<BenchmarkRateInput[]> {
  const res = await fetch(
    'https://api.privatbank.ua/p24api/pubinfo?exchange&coursid=5',
    {
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    throw new Error(`PrivatBank API returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as PrivatBankRow[];
  const allowed = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

  return data
    .filter((row) => row.base_ccy === 'UAH' && allowed.has(row.ccy as CurrencyCode))
    .map((row) => ({
      providerKey: 'privatbank',
      providerName: 'ПриватБанк (готівка)',
      currencyCode: row.ccy as CurrencyCode,
      buyRate: Number(Number(row.buy).toFixed(4)),
      sellRate: Number(Number(row.sale).toFixed(4)),
    }))
    .filter((row) => row.buyRate > 0 && row.sellRate > 0);
}

export async function fetchMonobankRates(): Promise<BenchmarkRateInput[]> {
  const res = await fetch('https://api.monobank.ua/bank/currency', {
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Monobank API returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as MonobankRow[];
  const results: BenchmarkRateInput[] = [];

  for (const row of data) {
    if (row.currencyCodeB !== 980) continue;
    const code = ISO_TO_CURRENCY[row.currencyCodeA];
    if (!code) continue;

    const buy = row.rateBuy ?? row.rateCross;
    const sell = row.rateSell ?? row.rateCross;
    if (!buy || !sell || buy <= 0 || sell <= 0) continue;

    results.push({
      providerKey: 'monobank',
      providerName: 'Monobank (картковий)',
      currencyCode: code,
      buyRate: Number(buy.toFixed(4)),
      sellRate: Number(sell.toFixed(4)),
    });
  }

  return results;
}
