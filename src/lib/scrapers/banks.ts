import type { CurrencyCode } from '@/db/seed-data';

interface PrivatBankRow {
  ccy: string;
  base_ccy: string;
  buy: string;
  sale: string;
}

export async function fetchPrivatBankCashRates(): Promise<
  Array<{
    providerKey: 'privatbank';
    providerName: string;
    currencyCode: CurrencyCode;
    buyRate: number;
    sellRate: number;
  }>
> {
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
      providerKey: 'privatbank' as const,
      providerName: 'ПриватБанк (готівка)',
      currencyCode: row.ccy as CurrencyCode,
      buyRate: Number(Number(row.buy).toFixed(4)),
      sellRate: Number(Number(row.sale).toFixed(4)),
    }))
    .filter((row) => row.buyRate > 0 && row.sellRate > 0);
}
