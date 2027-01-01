'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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

const DEFAULT_W = 1080;
const H = 260;
const PAD = { top: 24, right: 56, bottom: 34, left: 10 };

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
    Math.min(
      11,
      Number(parts.find((p) => p.type === 'month')?.value ?? d.getUTCMonth() + 1) - 1
    )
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
  const [chartWidth, setChartWidth] = useState<number>(DEFAULT_W);
  const chartContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.max(320, Math.round(el.clientWidth));
      if (next > 0) setChartWidth(next);
    };

    updateWidth();

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => updateWidth());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const W = chartWidth;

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
    const buyArea = `${buyPath} L${buyPts[buyPts.length - 1].x.toFixed(1)},${baseLineY} L${buyPts[0].x.toFixed(1)},${baseLineY} Z`;

    const yTicks = [max - span * 0.05, (min + max) / 2, min + span * 0.05];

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
      buyArea,
      yTicks,
      xTickIndices,
      baseLineY,
    };
  }, [data, hasData, W]);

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
    <section className="kr-card rounded-2xl p-5 sm:p-7">
      {/* Top Header: Big rate + delta on left, Currency + Range on right */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-kr-muted">
            Інтерактивна динаміка {currencyCode} • {locationLabel}
          </p>
          <div className="mt-2 flex flex-wrap items-baseline gap-3">
            <span className="font-mono text-3xl font-bold tabular-nums text-kr-text sm:text-4xl">
              {active ? `${formatRate(active.bestSell)} ₴` : '—'}
            </span>
            {hasData && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums ${
                  sellDelta > 0.005
                    ? 'bg-kr-danger/10 text-kr-danger'
                    : sellDelta < -0.005
                      ? 'bg-kr-accent-soft text-kr-accent'
                      : 'bg-kr-surface-muted text-kr-muted'
                }`}
              >
                {sellDelta > 0.005 ? '▲' : sellDelta < -0.005 ? '▼' : '•'}{' '}
                {Math.abs(sellDelta).toFixed(2)} ₴ ({sellDeltaPct >= 0 ? '+' : ''}
                {sellDeltaPct.toFixed(2)}%)
              </span>
            )}
          </div>
          {active && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-kr-muted">
              <span className="rounded-md bg-kr-surface-muted px-2 py-0.5 font-mono font-semibold text-kr-text">
                {hoverIdx != null ? formatFullDateTimeUk(active.capturedAt) : `За ${rangeLabel}`}
              </span>
              <span>
                Купівля <strong className="font-mono text-kr-accent">{formatRate(active.bestBuy)}</strong>
              </span>
              <span>•</span>
              <span>
                Продаж <strong className="font-mono text-kr-danger">{formatRate(active.bestSell)}</strong>
              </span>
              {activeSpread != null && (
                <>
                  <span>•</span>
                  <span>
                    Спред <strong className="font-mono text-kr-text">{activeSpread.toFixed(2)} ₴</strong>
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden rounded-lg bg-kr-surface-muted px-2.5 py-1 font-mono text-xs font-bold text-kr-text sm:inline-block">
            {symbol} {currencyCode}
          </span>
          <div className="inline-flex rounded-xl bg-kr-surface-muted p-1">
            {(
              [
                { days: 7 as const, label: '7 дн' },
                { days: 30 as const, label: '30 дн' },
                { days: 90 as const, label: '90 дн' },
                { days: 365 as const, label: '1 рік' },
              ]
            ).map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => {
                  setRange(opt.days);
                  setHoverIdx(null);
                }}
                className={`kr-press cursor-pointer rounded-lg px-3 py-1.5 font-mono text-xs font-semibold ${
                  range === opt.days
                    ? 'bg-kr-primary text-kr-primary-ink shadow-2xs'
                    : 'text-kr-muted hover:text-kr-text'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Smooth Spline Chart (Theme-Adaptive SVG) */}
      {!hasData || !chart ? (
        <div className="mt-6 rounded-xl border border-dashed border-kr-border bg-kr-bg px-4 py-12 text-center text-sm text-kr-muted">
          Історія курсу ще накопичується. Зрізи зберігаються автоматично кожні 30 хвилин.
        </div>
      ) : (
        <div ref={chartContainerRef} className="mt-5 w-full min-w-0">
          <svg
            width="100%"
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="xMidYMid meet"
            className="block h-[230px] w-full cursor-crosshair select-none sm:h-[260px]"
            role="img"
            aria-label={`Графік динаміки курсу ${currencyCode} ${locationLabel}`}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id={`buyAreaGrad-${currencyCode}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--kr-accent)" stopOpacity="0.2" />
                <stop offset="75%" stopColor="var(--kr-accent)" stopOpacity="0.04" />
                <stop offset="100%" stopColor="var(--kr-accent)" stopOpacity="0" />
              </linearGradient>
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
                    stroke="var(--kr-border)"
                    strokeWidth="1"
                    strokeDasharray="3 5"
                  />
                  <text
                    x={W - PAD.right + 8}
                    y={py + 4}
                    fill="var(--kr-muted)"
                    fontSize="11"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {formatRate(tick)}
                  </text>
                </g>
              );
            })}

            {/* Soft area fill under Buy curve (delayed fade-in 250ms) */}
            <path
              key={`area-${range}`}
              d={chart.buyArea}
              fill={`url(#buyAreaGrad-${currencyCode})`}
              className="kr-chart-area"
            />

            {/* Average dotted line */}
            <path
              d={chart.avgPath}
              fill="none"
              stroke="var(--kr-muted)"
              strokeOpacity="0.55"
              strokeWidth="1.35"
              strokeDasharray="3 4"
            />

            {/* Buy curve (emerald) */}
            <path
              key={`buy-${range}`}
              d={chart.buyPath}
              pathLength={1}
              fill="none"
              stroke="var(--kr-accent)"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="kr-chart-line"
            />

            {/* Sell curve (danger/coral) */}
            <path
              key={`sell-${range}`}
              d={chart.sellPath}
              pathLength={1}
              fill="none"
              stroke="var(--kr-danger)"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="kr-chart-line"
            />

            {/* End-point dots */}
            {(() => {
              const lastSell = chart.sellPts[chart.sellPts.length - 1];
              const lastBuy = chart.buyPts[chart.buyPts.length - 1];
              return (
                <>
                  <circle
                    cx={lastSell.x}
                    cy={lastSell.y}
                    r="4"
                    fill="var(--kr-danger)"
                    stroke="var(--kr-surface)"
                    strokeWidth="2"
                  />
                  <circle
                    cx={lastBuy.x}
                    cy={lastBuy.y}
                    r="4"
                    fill="var(--kr-accent)"
                    stroke="var(--kr-surface)"
                    strokeWidth="2"
                  />
                </>
              );
            })()}

            {/* Smooth Hover vertical guide & active dots */}
            {hoverIdx != null && (
              <g
                style={{
                  transition: 'opacity 140ms ease',
                }}
              >
                <line
                  x1={0}
                  x2={0}
                  y1={PAD.top}
                  y2={chart.baseLineY}
                  stroke="var(--kr-text)"
                  strokeOpacity="0.32"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                  style={{
                    transform: `translateX(${chart.sellPts[hoverIdx].x}px)`,
                    transition: 'transform 110ms var(--kr-ease-out)',
                  }}
                />
                <circle
                  cx={0}
                  cy={0}
                  r="5.5"
                  fill="var(--kr-danger)"
                  stroke="var(--kr-surface)"
                  strokeWidth="2"
                  style={{
                    transform: `translate(${chart.sellPts[hoverIdx].x}px, ${chart.sellPts[hoverIdx].y}px)`,
                    transition: 'transform 110ms var(--kr-ease-out)',
                  }}
                />
                <circle
                  cx={0}
                  cy={0}
                  r="5.5"
                  fill="var(--kr-accent)"
                  stroke="var(--kr-surface)"
                  strokeWidth="2"
                  style={{
                    transform: `translate(${chart.buyPts[hoverIdx].x}px, ${chart.buyPts[hoverIdx].y}px)`,
                    transition: 'transform 110ms var(--kr-ease-out)',
                  }}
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
                fill="var(--kr-muted)"
                fontSize="11"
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
              const bandW = Math.max(
                4,
                (i === data.length - 1 ? W - PAD.right : (currX + nextX) / 2) - bandX
              );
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
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4 border-t border-kr-border pt-3.5 text-xs text-kr-muted">
            <div className="flex flex-wrap items-center gap-5 font-medium">
              <span className="inline-flex items-center gap-2">
                <span className="h-1 w-4 rounded-full bg-kr-danger" />
                Найкращий продаж
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-1 w-4 rounded-full bg-kr-accent" />
                Найкраща купівля
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-kr-muted" />
                Середній ринок
              </span>
            </div>
            <span className="text-[11px] text-kr-muted">
              Наведіть курсор на графік для перегляду точного часу
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
