export interface AnomalyCheckResult {
  isAnomaly: boolean;
  deviationPercent: number;
  reason?: string;
}

export function calculateMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Перевіряє коректність роздрібного й оптового курсу (купівля <= продаж)
 * та відхилення від медіани міста або офіційного орієнтира НБУ (для малих міст).
 */
export function detectRateAnomaly(params: {
  buyRate: number;
  sellRate: number;
  wholesaleBuyRate?: number | null;
  wholesaleSellRate?: number | null;
  marketMedianBuy: number | null;
  marketMedianSell: number | null;
  nbuReferenceRate?: number | null;
  maxDeviationPercent?: number;
  maxSpreadPercent?: number;
}): AnomalyCheckResult {
  const maxDev = params.maxDeviationPercent ?? 1.2;
  const maxSpread = params.maxSpreadPercent ?? 2.8;

  if (!Number.isFinite(params.buyRate) || !Number.isFinite(params.sellRate)) {
    return { isAnomaly: true, deviationPercent: 100, reason: 'Некоректні числові значення курсу' };
  }

  if (params.buyRate <= 0 || params.sellRate <= 0) {
    return { isAnomaly: true, deviationPercent: 100, reason: 'Курс має бути більшим за 0' };
  }

  if (params.buyRate > params.sellRate) {
    return {
      isAnomaly: true,
      deviationPercent: 100,
      reason: `Курс купівлі (${params.buyRate}) вищий за продаж (${params.sellRate})`,
    };
  }

  const spreadPct = Number(
    (((params.sellRate - params.buyRate) / params.buyRate) * 100).toFixed(2)
  );
  if (spreadPct > maxSpread) {
    return {
      isAnomaly: true,
      deviationPercent: spreadPct,
      reason: `Аномальний спред ${spreadPct}% (${params.buyRate}/${params.sellRate}) перевищує ліміт ${maxSpread}%`,
    };
  }

  if (
    params.wholesaleBuyRate != null &&
    params.wholesaleSellRate != null &&
    params.wholesaleBuyRate > params.wholesaleSellRate
  ) {
    return {
      isAnomaly: true,
      deviationPercent: 100,
      reason: `Інверсія оптового курсу (${params.wholesaleBuyRate} > ${params.wholesaleSellRate})`,
    };
  }

  const refBuy = params.marketMedianBuy ?? params.nbuReferenceRate ?? null;
  const refSell = params.marketMedianSell ?? params.nbuReferenceRate ?? null;

  const buyDev =
    refBuy && refBuy > 0
      ? (Math.abs(params.buyRate - refBuy) / refBuy) * 100
      : 0;

  const sellDev =
    refSell && refSell > 0
      ? (Math.abs(params.sellRate - refSell) / refSell) * 100
      : 0;

  const maxObserved = Number(Math.max(buyDev, sellDev).toFixed(2));

  if (maxObserved > maxDev) {
    return {
      isAnomaly: true,
      deviationPercent: maxObserved,
      reason: `Відхилення ${maxObserved}% перевищує поріг ${maxDev}% від ринкового орієнтира`,
    };
  }

  return { isAnomaly: false, deviationPercent: maxObserved };
}
