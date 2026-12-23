'use client';

import { useMemo, useState } from 'react';
import type { RateHistoryPointDTO } from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';

interface RateHistoryChartProps {
  currencyCode: string;
  locationLabel: string;
  history7: RateHistoryPointDTO[];
  history30: RateHistoryPointDTO[];
  history90?: RateHistoryPointDTO[];
  history365?: RateHistoryPointDTO[];
}

const W = 760;
const H = 250;
const PAD = { top: 20, right: 56, bottom: 32, left: 10 };

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  PLN: 'zł',
  GBP: '£',
  CHF: '₣',
};

const UK_MONTHS_SHORT = [
  'СІЧ',
  'ЛЮТ',
  'БЕР',
  'КВІ',
  'ТРА',
  'ЧЕР',
  'ЛИП',
  'СЕР',
  'ВЕР',
  'ЖОВ',
  'ЛИС',
  'ГРУ',
];

function formatShortDateUk(iso: string) {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'numeric',
    timeZone: 'Europe/Kyiv',
  }).formatToParts(d);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? d.getUTCDate());
  const monthIdx = Math.max(
    0,
    Math.min(11, Number(parts.find((p) => p.type === 'month')?.value ?? d.getUTCMonth() + 1) - 1)
  );
  return `${day} ${UK_MONTHS_SHORT[monthIdx]}`;
}

function formatFullDateTimeUk(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('uk-UA', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Kyiv',
  });
}

/** Плавна крива Catmull-Rom → Cubic Bezier без різких зламів */
function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  if (points.length === 2) {
    return `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)} L${points[1].x.toFixed(1)},${points[1].y.toFixed(1)}`;
  }

  let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

export function RateHistoryChart({
  currencyCode,
  locationLabel,
  history7,
  history30,
  history90 = [],
  history365 = [],
}: RateHistoryChartProps) {
  const [range, setRange] = useState<7 | 30 | 90 | 365>(30);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const data = useMemo(() => {
    if (range === 7) return history7;
    if (range === 30) return history30.length >= 2 ? history30 : history7;
    if (range === 90) {
      if (history90.length >= 2) return history90;
      return history30.length >= 2 ? history30 : history7;
    }
    if (history365.length >= 2) return history365;
    if (history90.length >= 2) return history90;
    return history30.length >= 2 ? history30 : history7;
  }, [range, history7, history30, history90, history365]);
  const hasData = data.length >= 2;

  const chart = useMemo(() => {
    if (!hasData) return null;

    const values = data.flatMap((p) => [p.bestBuy, p.bestSell, p.avgSell]);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const span = Math.max(rawMax - rawMin, 0.08);
    const min = rawMin - span * 0.14;
    const max = rawMax + span * 0.14;

    const t0 = new Date(data[0].capturedAt).getTime();
    const t1 = new Date(data[data.length - 1].capturedAt).getTime();
    const tSpan = Math.max(t1 - t0, 1);

    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;

    const x = (iso: string) =>
      PAD.left + ((new Date(iso).getTime() - t0) / tSpan) * innerW;
    const y = (v: number) =>
      PAD.top + (1 - (v - min) / (max - min)) * innerH;

    const sellPts = data.map((p) => ({ x: x(p.capturedAt), y: y(p.bestSell) }));
    const buyPts = data.map((p) => ({ x: x(p.capturedAt), y: y(p.bestBuy) }));
    const avgPts = data.map((p) => ({ x: x(p.capturedAt), y: y(p.avgSell) }));

    const sellPath = buildSmoothPath(sellPts);
    const buyPath = buildSmoothPath(buyPts);
    const avgPath = buildSmoothPath(avgPts);

    const baseLineY = H - PAD.bottom;
    const sellArea = `${sellPath} L${sellPts[sellPts.length - 1].x.toFixed(1)},${baseLineY} L${sellPts[0].x.toFixed(1)},${baseLineY} Z`;

    const yTicks = [max - span * 0.05, (min + max) / 2, min + span * 0.05];

    // 5 рівномірних підписів дат знизу
    const xTickIndices = Array.from(
      new Set([
        0,
        Math.floor((data.length - 1) * 0.25),
        Math.floor((data.length - 1) * 0.5),
        Math.floor((data.length - 1) * 0.75),
        data.length - 1,
      ])
    );

    return {
      x,
      y,
      sellPts,
      buyPts,
      sellPath,
      buyPath,
      avgPath,
      sellArea,
      yTicks,
      xTickIndices,
      baseLineY,
    };
  }, [data, hasData]);

  const first = data[0];
  const last = data[data.length - 1];
  const active = hoverIdx != null ? data[hoverIdx] : last;
  const sellDelta = hasData ? active.bestSell - first.bestSell : 0;
  const sellDeltaPct =
    hasData && first.bestSell > 0 ? (sellDelta / first.bestSell) * 100 : 0;
  const activeSpread = active ? Math.max(0, active.bestSell - active.bestBuy) : null;
  const symbol = CURRENCY_SYMBOLS[currencyCode] ?? currencyCode;
  const rangeLabel = range === 365 ? '1 рік' : `${range} дн.`;

  return (
    <section className="rounded-md border border-kr-border bg-kr-surface p-5 sm:p-6">
      {/* Top Header: Big rate + delta on left, Currency + Range on right */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
            Динаміка {currencyCode} {locationLabel}
          </p>
          <div className="mt-1.5 flex items-baseline gap-3">
            <span className="font-mono text-3xl font-bold tabular-nums text-kr-text sm:text-4xl">
              {active ? formatRate(active.bestSell).replace('.', ',') : '—'}
            </span>
            {hasData && (
              <span
                className={`inline-flex items-center gap-1 font-mono text-sm font-bold tabular-nums ${
                  sellDelta > 0.005
                    ? 'text-kr-danger'
                    : sellDelta < -0.005
                      ? 'text-kr-accent'
                      : 'text-kr-muted'
                }`}
              >
                {sellDelta > 0.005 ? '▲' : sellDelta < -0.005 ? '▼' : '•'}{' '}
                {Math.abs(sellDelta).toFixed(2).replace('.', ',')} ₴ (
                {sellDeltaPct >= 0 ? '+' : ''}
                {sellDeltaPct.toFixed(2).replace('.', ',')}%)
              </span>
            )}
          </div>
          {active && (
            <p className="mt-1 font-mono text-[11px] text-kr-muted">
              {hoverIdx != null ? formatFullDateTimeUk(active.capturedAt) : `За ${rangeLabel}`}
              {' • '}
              Купівля <strong className="text-kr-text">{formatRate(active.bestBuy)}</strong>
              {' / '}
              Продаж <strong className="text-kr-accent">{formatRate(active.bestSell)}</strong>
              {activeSpread != null && (
                <>
                  {' • '}
                  Спред <strong className="text-kr-text">{activeSpread.toFixed(2)} ₴</strong>
                </>
              )}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <span className="font-mono text-xs font-bold tracking-wider text-kr-text">
            {currencyCode} / {symbol}
          </span>
          <div className="inline-flex rounded-md border border-kr-border bg-kr-bg p-0.5">
            {([
              { days: 7 as const, label: '7 дн' },
              { days: 30 as const, label: '30 дн' },
              { days: 90 as const, label: '90 дн' },
              { days: 365 as const, label: '1 рік' },
            ]).map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => {
                  setRange(opt.days);
                  setHoverIdx(null);
                }}
                className={`cursor-pointer rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  range === opt.days
                    ? 'bg-kr-accent text-kr-accent-ink'
                    : 'text-kr-muted hover:text-kr-text'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Smooth Spline Chart */}
      {!hasData || !chart ? (
        <div className="mt-6 border border-dashed border-kr-border bg-kr-bg px-4 py-12 text-center text-xs text-kr-muted">
          Історія курсу ще накопичується. Зрізи зберігаються автоматично кожні 30 хвилин.
        </div>
      ) : (
        <div className="mt-4">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-[220px] w-full select-none sm:h-[250px]"
            role="img"
            aria-label={`Графік динаміки курсу ${currencyCode} ${locationLabel}`}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id={`sellAreaGrad-${currencyCode}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#EF6C57" stopOpacity="0.22" />
                <stop offset="70%" stopColor="#EF6C57" stopOpacity="0.05" />
                <stop offset="100%" stopColor="#EF6C57" stopOpacity="0" />
              </linearGradient>
              <filter id="lineGlow" x="-10%" y="-10%" width="120%" height="120%">
                <feGaussianBlur stdDeviation="2.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Horizontal dotted grid + right-side Y labels */}
            {chart.yTicks.map((tick, idx) => {
              const py = chart.y(tick);
              return (
                <g key={idx}>
                  <line
                    x1={PAD.left}
                    x2={W - PAD.right}
                    y1={py}
                    y2={py}
                    stroke="#2A322E"
                    strokeWidth="1"
                    strokeDasharray="1 5"
                  />
                  <text
                    x={W - PAD.right + 8}
                    y={py + 4}
                    fill="#9FA6A2"
                    fontSize="11"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {formatRate(tick).replace('.', ',')}
                  </text>
                </g>
              );
            })}

            {/* Soft vertical area fill */}
            <path d={chart.sellArea} fill={`url(#sellAreaGrad-${currencyCode})`} />

            {/* Average dotted line */}
            <path
              d={chart.avgPath}
              fill="none"
              stroke="#6B7671"
              strokeWidth="1.25"
              strokeDasharray="2 4"
            />

            {/* Buy curve (green) */}
            <path
              d={chart.buyPath}
              fill="none"
              stroke="#22C55E"
              strokeWidth="2.2"
              strokeLinecap="round"
              filter="url(#lineGlow)"
            />

            {/* Sell curve (coral-red) */}
            <path
              d={chart.sellPath}
              fill="none"
              stroke="#EF6C57"
              strokeWidth="2.2"
              strokeLinecap="round"
              filter="url(#lineGlow)"
            />

            {/* End-point live dots */}
            {(() => {
              const lastSell = chart.sellPts[chart.sellPts.length - 1];
              const lastBuy = chart.buyPts[chart.buyPts.length - 1];
              return (
                <>
                  <circle cx={lastSell.x} cy={lastSell.y} r="3.5" fill="#EF6C57" stroke="#0D100F" strokeWidth="1.5" />
                  <circle cx={lastBuy.x} cy={lastBuy.y} r="3.5" fill="#22C55E" stroke="#0D100F" strokeWidth="1.5" />
                </>
              );
            })()}

            {/* Hover vertical guide & active dots */}
            {hoverIdx != null && (
              <g>
                <line
                  x1={chart.sellPts[hoverIdx].x}
                  x2={chart.sellPts[hoverIdx].x}
                  y1={PAD.top}
                  y2={chart.baseLineY}
                  stroke="#9FA6A2"
                  strokeOpacity="0.45"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={chart.sellPts[hoverIdx].x}
                  cy={chart.sellPts[hoverIdx].y}
                  r="4.5"
                  fill="#EF6C57"
                  stroke="#F4F5F3"
                  strokeWidth="1.5"
                />
                <circle
                  cx={chart.buyPts[hoverIdx].x}
                  cy={chart.buyPts[hoverIdx].y}
                  r="4.5"
                  fill="#22C55E"
                  stroke="#F4F5F3"
                  strokeWidth="1.5"
                />
              </g>
            )}

            {/* X-axis dates */}
            {chart.xTickIndices.map((i) => (
              <text
                key={i}
                x={chart.sellPts[i].x}
                y={H - 8}
                textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
                fill="#9FA6A2"
                fontSize="10"
                fontFamily="var(--font-jetbrains-mono), monospace"
              >
                {formatShortDateUk(data[i].capturedAt)}
              </text>
            ))}

            {/* Invisible interactive hover bands */}
            {data.map((_, i) => {
              const currX = chart.sellPts[i].x;
              const prevX = i > 0 ? chart.sellPts[i - 1].x : PAD.left;
              const nextX = i < data.length - 1 ? chart.sellPts[i + 1].x : W - PAD.right;
              const bandX = i === 0 ? PAD.left : (prevX + currX) / 2;
              const bandW = Math.max(4, (i === data.length - 1 ? W - PAD.right : (currX + nextX) / 2) - bandX);
              return (
                <rect
                  key={i}
                  x={bandX}
                  y={PAD.top}
                  width={bandW}
                  height={chart.baseLineY - PAD.top}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                  onClick={() => setHoverIdx(i)}
                />
              );
            })}
          </svg>

          {/* Compact Legend */}
          <div className="mt-2 flex flex-wrap items-center gap-5 border-t border-kr-border pt-3 font-mono text-[11px] text-kr-muted">
            <span className="inline-flex items-center gap-2">
              <span className="h-0.5 w-4 bg-[#EF6C57]" />
              Найкращий продаж
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-0.5 w-4 bg-[#22C55E]" />
              Найкраща купівля
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-0.5 w-4 border-t border-dashed border-kr-muted" />
              Середній ринок
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
