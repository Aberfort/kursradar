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
 * Перевіряє, чи не відхиляється новий курс від медіани ринку більш ніж на maxDeviationPercent (за замовч. 4%),
 * а також базову коректність (купівля <= продаж, додатні значення).
 */
export function detectRateAnomaly(params: {
  buyRate: number;
  sellRate: number;
  marketMedianBuy: number | null;
  marketMedianSell: number | null;
  maxDeviationPercent?: number;
}): AnomalyCheckResult {
  const maxDev = params.maxDeviationPercent ?? 4.0;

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

  const buyDev =
    params.marketMedianBuy && params.marketMedianBuy > 0
      ? (Math.abs(params.buyRate - params.marketMedianBuy) / params.marketMedianBuy) * 100
      : 0;

  const sellDev =
    params.marketMedianSell && params.marketMedianSell > 0
      ? (Math.abs(params.sellRate - params.marketMedianSell) / params.marketMedianSell) * 100
      : 0;

  const maxObserved = Number(Math.max(buyDev, sellDev).toFixed(2));

  if (maxObserved > maxDev) {
    return {
      isAnomaly: true,
      deviationPercent: maxObserved,
      reason: `Відхилення ${maxObserved}% перевищує поріг ${maxDev}% від медіани ринку`,
    };
  }

  return { isAnomaly: false, deviationPercent: maxObserved };
}
