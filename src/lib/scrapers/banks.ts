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

const ALLOWED_CURRENCIES = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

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
    throw new Error(`PrivatBank Cash API returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as PrivatBankRow[];

  return data
    .filter((row) => row.base_ccy === 'UAH' && ALLOWED_CURRENCIES.has(row.ccy as CurrencyCode))
    .map((row) => ({
      providerKey: 'privatbank',
      providerName: 'ПриватБанк (готівка)',
      currencyCode: row.ccy as CurrencyCode,
      buyRate: Number(Number(row.buy).toFixed(4)),
      sellRate: Number(Number(row.sale).toFixed(4)),
    }))
    .filter((row) => row.buyRate > 0 && row.sellRate > 0);
}

export async function fetchPrivatBankCardRates(): Promise<BenchmarkRateInput[]> {
  const res = await fetch(
    'https://api.privatbank.ua/p24api/pubinfo?exchange&coursid=11',
    {
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    throw new Error(`PrivatBank Card API returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as PrivatBankRow[];

  return data
    .filter((row) => row.base_ccy === 'UAH' && ALLOWED_CURRENCIES.has(row.ccy as CurrencyCode))
    .map((row) => ({
      providerKey: 'privatbank_card',
      providerName: 'ПриватБанк (картка)',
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

/**
 * Офіційний готівковий курс ПУМБ (about.pumb.ua/info/currency_converter).
 */
export async function fetchPumbCashRates(): Promise<BenchmarkRateInput[]> {
  const res = await fetch('https://about.pumb.ua/info/currency_converter', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`PUMB returned HTTP ${res.status}`);
  }

  const html = await res.text();
  // Беремо перший блок (#single-page-rate-1 — готівковий обмін)
  const cashSection = html.split('id="single-page-rate-2"')[0] ?? html;
  const results: BenchmarkRateInput[] = [];

  for (const code of ALLOWED_CURRENCIES) {
    const buyMatch = cashSection.match(
      new RegExp(`data-currency-${code}Buy[^>]*>\\s*([0-9]+[.,][0-9]+)`, 'i')
    );
    const sellMatch = cashSection.match(
      new RegExp(`data-currency-${code}Sell[^>]*>\\s*([0-9]+[.,][0-9]+)`, 'i')
    );
    if (!buyMatch || !sellMatch) continue;

    const buyRate = Number(buyMatch[1].replace(',', '.'));
    const sellRate = Number(sellMatch[1].replace(',', '.'));
    if (!Number.isFinite(buyRate) || !Number.isFinite(sellRate) || buyRate <= 0 || buyRate > sellRate) {
      continue;
    }

    results.push({
      providerKey: 'pumb',
      providerName: 'ПУМБ (готівка)',
      currencyCode: code,
      buyRate: Number(buyRate.toFixed(4)),
      sellRate: Number(sellRate.toFixed(4)),
    });
  }

  if (results.length === 0) {
    throw new Error('PUMB: не вдалося розпарсити жодного курсу');
  }

  return results;
}

/**
 * Офіційні курси Райффайзен Банку (raiffeisen.ua/currency — готівка у відділеннях + MyRaif картка).
 */
export async function fetchRaiffeisenRates(): Promise<BenchmarkRateInput[]> {
  const res = await fetch('https://raiffeisen.ua/currency', {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'uk-UA,uk;q=0.9,en-US;q=0.8,en;q=0.7',
    },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Raiffeisen returned HTTP ${res.status}`);
  }

  const html = await res.text();
  const decoded = html.replace(/&quot;/g, '"').replace(/\\\//g, '/');
  const results: BenchmarkRateInput[] = [];
  const seenCash = new Set<CurrencyCode>();
  const seenCard = new Set<CurrencyCode>();

  for (const code of ALLOWED_CURRENCIES) {
    const idx = decoded.indexOf(`"currency":"${code}"`);
    if (idx === -1) continue;
    const chunk = decoded.slice(idx, idx + 1000);

    const bankMatch = chunk.match(
      /"bank":\{"rate_buy":"([0-9.]+)","rate_sell":"([0-9.]+)"/
    );
    if (bankMatch && !seenCash.has(code)) {
      const buyRate = Number(bankMatch[1]);
      const sellRate = Number(bankMatch[2]);
      if (Number.isFinite(buyRate) && Number.isFinite(sellRate) && buyRate > 0 && buyRate <= sellRate) {
        seenCash.add(code);
        results.push({
          providerKey: 'raiffeisen',
          providerName: 'Райффайзен Банк (готівка)',
          currencyCode: code,
          buyRate: Number(buyRate.toFixed(4)),
          sellRate: Number(sellRate.toFixed(4)),
        });
      }
    }

    const myRaifMatch = chunk.match(
      /"my_raif":\{"rate_buy":"([0-9.]+)","rate_sell":"([0-9.]+)"/
    );
    if (myRaifMatch && !seenCard.has(code)) {
      const buyRate = Number(myRaifMatch[1]);
      const sellRate = Number(myRaifMatch[2]);
      if (Number.isFinite(buyRate) && Number.isFinite(sellRate) && buyRate > 0 && buyRate <= sellRate) {
        seenCard.add(code);
        results.push({
          providerKey: 'raiffeisen_card',
          providerName: 'Райффайзен (MyRaif)',
          currencyCode: code,
          buyRate: Number(buyRate.toFixed(4)),
          sellRate: Number(sellRate.toFixed(4)),
        });
      }
    }
  }

  if (results.length === 0) {
    throw new Error('Raiffeisen: не вдалося розпарсити жодного курсу');
  }

  return results;
}

/**
 * Офіційний готівковий курс ОТП Банку (otpbank.com.ua).
 */
export async function fetchOtpBankCashRates(): Promise<BenchmarkRateInput[]> {
  const res = await fetch('https://www.otpbank.com.ua/', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0; +https://kursradar.com.ua)',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`OTP Bank returned HTTP ${res.status}`);
  }

  const html = await res.text();
  // Перший блок currency-list__body — готівковий курс у касі
  const bodyMatch = html.match(/<tbody class="currency-list__body">([\s\S]*?)<\/tbody>/i);
  if (!bodyMatch) {
    throw new Error('OTP Bank: таблиця курсів не знайдена');
  }

  const results: BenchmarkRateInput[] = [];
  const rowRegex =
    /<td class="currency-list__type">\s*([A-Z]{3})\s*<\/td>\s*<td class="currency-list__value">\s*([0-9]+[.,][0-9]+)\s*<\/td>\s*<td class="currency-list__value">\s*([0-9]+[.,][0-9]+)\s*<\/td>/gi;

  let m: RegExpExecArray | null;
  while ((m = rowRegex.exec(bodyMatch[1])) !== null) {
    const code = m[1].toUpperCase() as CurrencyCode;
    if (!ALLOWED_CURRENCIES.has(code)) continue;
    const buyRate = Number(m[2].replace(',', '.'));
    const sellRate = Number(m[3].replace(',', '.'));
    if (!Number.isFinite(buyRate) || !Number.isFinite(sellRate) || buyRate <= 0 || buyRate > sellRate) {
      continue;
    }
    results.push({
      providerKey: 'otpbank',
      providerName: 'ОТП Банк (готівка)',
      currencyCode: code,
      buyRate: Number(buyRate.toFixed(4)),
      sellRate: Number(sellRate.toFixed(4)),
    });
  }

  if (results.length === 0) {
    throw new Error('OTP Bank: не вдалося розпарсити жодного курсу');
  }

  return results;
}
