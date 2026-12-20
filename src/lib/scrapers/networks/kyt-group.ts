import type { CurrencyCode } from '@/db/seed-data';

const VALID_CURRENCIES = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

interface KytRawRate {
  deskID: number | null;
  currencyBase: string;
  currencyQuoted: string;
  currencyAmountOpt?: string;
  rateBid?: string;
  rateAsk?: string;
  rateBidOpt?: string;
  rateAskOpt?: string;
}

export type KytCitySlug = string;

export interface KytParsedRate {
  citySlug: KytCitySlug;
  deskId: number | null;
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
  wholesaleBuyRate: number | null;
  wholesaleSellRate: number | null;
  wholesaleMinAmount: number;
}

const CITY_ENDPOINTS: Array<{
  citySlug: KytCitySlug;
  url: string;
}> = [
  { citySlug: 'kyiv', url: 'https://obmenka24.kiev.ua' },
  { citySlug: 'lviv', url: 'https://kyt-obmin.lviv.ua' },
  { citySlug: 'poltava', url: 'https://kyt-obmin.pl.ua' },
  { citySlug: 'odesa', url: 'https://kyt-obmin.od.ua' },
  { citySlug: 'dnipro', url: 'https://kyt-obmin.dp.ua' },
  { citySlug: 'kharkiv', url: 'https://kyt-obmin.kh.ua' },
  { citySlug: 'vinnytsia', url: 'https://kyt-obmin.vn.ua' },
  { citySlug: 'zaporizhzhia', url: 'https://kyt-obmin.zp.ua' },
  { citySlug: 'mykolaiv', url: 'https://kyt-obmin.mk.ua' },
  { citySlug: 'chernihiv', url: 'https://kyt-obmin.cn.ua' },
  { citySlug: 'cherkasy', url: 'https://kyt-obmin.ck.ua' },
  { citySlug: 'khmelnytskyi', url: 'https://kyt-obmin.km.ua' },
  { citySlug: 'chernivtsi', url: 'https://kyt-obmin.cv.ua' },
  { citySlug: 'zhytomyr', url: 'https://kyt-obmin.zt.ua' },
  { citySlug: 'rivne', url: 'https://kyt-obmin.rv.ua' },
  { citySlug: 'ivano-frankivsk', url: 'https://kyt-obmin.if.ua' },
  { citySlug: 'ternopil', url: 'https://kyt-obmin.te.ua' },
  { citySlug: 'kropyvnytskyi', url: 'https://kyt-obmin.kr.ua' },
  { citySlug: 'lutsk', url: 'https://kyt-obmin.lt.ua' },
  { citySlug: 'uzhhorod', url: 'https://kyt-obmin.uz.ua' },
  // Розширення бази міст України (обласні + великі районні/супутники)
  { citySlug: 'kryvyi-rih', url: 'https://kyt-obmin-kr.com.ua' },
  { citySlug: 'sumy', url: 'https://kyt-obmin.sm.ua' },
  { citySlug: 'kamianske', url: 'https://kyt-obmin-kmn.com.ua' },
  { citySlug: 'kremenchuk', url: 'https://kyt-obmin-krm.com.ua' },
  { citySlug: 'bila-tserkva', url: 'https://kyt-obmin-bc.com.ua' },
  { citySlug: 'mukachevo', url: 'https://kyt-obmin-mkc.com.ua' },
  { citySlug: 'uman', url: 'https://kyt-obmin-uman.com.ua' },
  { citySlug: 'irpin', url: 'https://kyt-obmin-irpn.com.ua' },
  { citySlug: 'zviahel', url: 'https://kyt-obmin-zvh.com.ua' },
  { citySlug: 'vyshneve', url: 'https://kyt-obmin-vshnv.com.ua' },
];

/**
 * Безпечно вирізає JSON-масив після ключа `"rates":[` з HTML-сторінки.
 */
function extractJsonArrayAfterKey(html: string, key: string): string | null {
  const marker = `"${key}":[`;
  const idx = html.indexOf(marker);
  if (idx === -1) return null;

  const start = idx + marker.length - 1;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) {
        return html.slice(start, i + 1);
      }
    }
  }

  return null;
}

export async function fetchKytGroupRates(): Promise<KytParsedRate[]> {
  const settled = await Promise.allSettled(
    CITY_ENDPOINTS.map(async (endpoint) => {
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
      const rawArray = extractJsonArrayAfterKey(html, 'rates');
      if (!rawArray) {
        throw new Error(`Не знайдено JSON "rates" на ${endpoint.url}`);
      }

      const parsed = JSON.parse(rawArray) as KytRawRate[];
      const cityResults: KytParsedRate[] = [];

      for (const r of parsed) {
        if (r.currencyQuoted !== 'UAH') continue;
        if (!VALID_CURRENCIES.has(r.currencyBase as CurrencyCode)) continue;

        const buy = Number(r.rateBid);
        const sell = Number(r.rateAsk);
        if (!Number.isFinite(buy) || !Number.isFinite(sell) || buy <= 0 || sell <= 0) {
          continue;
        }

        const wBuy = r.rateBidOpt ? Number(r.rateBidOpt) : null;
        const wSell = r.rateAskOpt ? Number(r.rateAskOpt) : null;
        const minOpt = r.currencyAmountOpt ? Math.round(Number(r.currencyAmountOpt)) : 500;

        cityResults.push({
          citySlug: endpoint.citySlug,
          deskId: r.deskID ?? null,
          currencyCode: r.currencyBase as CurrencyCode,
          buyRate: Number(buy.toFixed(4)),
          sellRate: Number(sell.toFixed(4)),
          wholesaleBuyRate: wBuy && Number.isFinite(wBuy) ? Number(wBuy.toFixed(4)) : null,
          wholesaleSellRate: wSell && Number.isFinite(wSell) ? Number(wSell.toFixed(4)) : null,
          wholesaleMinAmount: Number.isFinite(minOpt) && minOpt > 0 ? minOpt : 500,
        });
      }

      return cityResults;
    })
  );

  const results: KytParsedRate[] = [];
  const errors: string[] = [];
  for (const item of settled) {
    if (item.status === 'fulfilled') {
      results.push(...item.value);
    } else {
      errors.push(item.reason instanceof Error ? item.reason.message : String(item.reason));
    }
  }

  if (results.length === 0 && errors.length > 0) {
    throw new Error(errors.join('; '));
  }

  return results;
}
