'use client';

import { useMemo, useState } from 'react';
import { LineChart, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import type { RateHistoryPointDTO } from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';

interface RateHistoryChartProps {
  currencyCode: string;
  locationLabel: string;
  history7: RateHistoryPointDTO[];
  history30: RateHistoryPointDTO[];
}

const W = 720;
const H = 240;
const PAD = { top: 16, right: 16, bottom: 28, left: 52 };

function formatDate(iso: string, withTime: boolean) {
  const d = new Date(iso);
  const date = d.toLocaleDateString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Europe/Kyiv',
  });
  if (!withTime) return date;
  return `${date} ${d.toLocaleTimeString('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Kyiv',
  })}`;
}

export function RateHistoryChart({
  currencyCode,
  locationLabel,
  history7,
  history30,
}: RateHistoryChartProps) {
  const [range, setRange] = useState<7 | 30>(7);
  const [hover, setHover] = useState<number | null>(null);

  const data = range === 7 ? history7 : history30;
  const hasData = data.length >= 2;

  const chart = useMemo(() => {
    if (!hasData) return null;

    const values = data.flatMap((p) => [p.bestBuy, p.bestSell, p.avgSell]);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const span = Math.max(rawMax - rawMin, 0.05);
    const min = rawMin - span * 0.15;
    const max = rawMax + span * 0.15;

    const t0 = new Date(data[0].capturedAt).getTime();
    const t1 = new Date(data[data.length - 1].capturedAt).getTime();
    const tSpan = Math.max(t1 - t0, 1);

    const x = (iso: string) =>
      PAD.left + ((new Date(iso).getTime() - t0) / tSpan) * (W - PAD.left - PAD.right);
    const y = (v: number) =>
      PAD.top + (1 - (v - min) / (max - min)) * (H - PAD.top - PAD.bottom);

    const path = (key: 'bestBuy' | 'bestSell' | 'avgSell') =>
      data.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.capturedAt).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ');

    const ticks = Array.from({ length: 4 }, (_, i) => min + ((max - min) * i) / 3);

    return {
      x,
      y,
      ticks,
      sellPath: path('bestSell'),
      buyPath: path('bestBuy'),
      avgPath: path('avgSell'),
    };
  }, [data, hasData]);

  const first = data[0];
  const last = data[data.length - 1];
  const sellDelta = hasData ? last.bestSell - first.bestSell : 0;
  const lowestSell = hasData ? Math.min(...data.map((p) => p.bestSell)) : 0;
  const highestSell = hasData ? Math.max(...data.map((p) => p.bestSell)) : 0;
  const active = hover != null ? data[hover] : null;

  const DeltaIcon = sellDelta > 0.005 ? TrendingUp : sellDelta < -0.005 ? TrendingDown : Minus;
  const deltaTone =
    sellDelta > 0.005 ? 'text-rose-700' : sellDelta < -0.005 ? 'text-[#0F4C3A]' : 'text-[#5A6560]';

  return (
    <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
            <LineChart className="h-3.5 w-3.5" />
            Динаміка курсу
          </span>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#0E1A16] sm:text-2xl">
            Історія курсу {currencyCode} {locationLabel}
          </h2>
        </div>

        <div className="inline-flex rounded-full border border-[#E4E2D9] bg-[#F6F5F0] p-1">
          {([7, 30] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setRange(d);
                setHover(null);
              }}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                range === d ? 'bg-[#0E1A16] text-[#C8F169]' : 'text-[#3F4A45] hover:text-[#0E1A16]'
              }`}
            >
              {d} днів
            </button>
          ))}
        </div>
      </div>

      {!hasData || !chart ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[#E4E2D9] bg-[#F6F5F0] px-5 py-10 text-center">
          <p className="text-sm font-bold text-[#0E1A16]">Накопичуємо історію курсів</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#5A6560]">
            Знімок найкращих курсів по місту записується кожні 30 хвилин. Графік з’явиться,
            щойно набереться достатньо точок.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#EFECE3] bg-[#F6F5F0] p-3">
              <span className="block text-[11px] font-semibold text-[#5A6560]">Зараз (продаж від)</span>
              <span className="mt-1 block font-mono text-lg font-extrabold tabular-nums text-[#0E1A16]">
                {formatRate(last.bestSell)} ₴
              </span>
            </div>
            <div className="rounded-xl border border-[#EFECE3] bg-[#F6F5F0] p-3">
              <span className="block text-[11px] font-semibold text-[#5A6560]">Зміна за період</span>
              <span className={`mt-1 inline-flex items-center gap-1 font-mono text-lg font-extrabold tabular-nums ${deltaTone}`}>
                <DeltaIcon className="h-4 w-4" />
                {sellDelta > 0 ? '+' : ''}
                {sellDelta.toFixed(2)} ₴
              </span>
            </div>
            <div className="rounded-xl border border-[#EFECE3] bg-[#F6F5F0] p-3">
              <span className="block text-[11px] font-semibold text-[#5A6560]">Мінімум продажу</span>
              <span className="mt-1 block font-mono text-lg font-extrabold tabular-nums text-[#0F4C3A]">
                {formatRate(lowestSell)} ₴
              </span>
            </div>
            <div className="rounded-xl border border-[#EFECE3] bg-[#F6F5F0] p-3">
              <span className="block text-[11px] font-semibold text-[#5A6560]">Максимум продажу</span>
              <span className="mt-1 block font-mono text-lg font-extrabold tabular-nums text-[#0E1A16]">
                {formatRate(highestSell)} ₴
              </span>
            </div>
          </div>

          <div className="relative mt-5">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-auto w-full"
              role="img"
              aria-label={`Графік зміни курсу ${currencyCode} за ${range} днів`}
              onMouseLeave={() => setHover(null)}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const px = ((e.clientX - rect.left) / rect.width) * W;
                let best = 0;
                let bestDist = Infinity;
                data.forEach((p, i) => {
                  const dist = Math.abs(chart.x(p.capturedAt) - px);
                  if (dist < bestDist) {
                    bestDist = dist;
                    best = i;
                  }
                });
                setHover(best);
              }}
            >
              {chart.ticks.map((t) => (
                <g key={t}>
                  <line
                    x1={PAD.left}
                    x2={W - PAD.right}
                    y1={chart.y(t)}
                    y2={chart.y(t)}
                    stroke="#EFECE3"
                    strokeWidth="1"
                  />
                  <text
                    x={PAD.left - 8}
                    y={chart.y(t) + 4}
                    textAnchor="end"
                    className="fill-[#5A6560] font-mono"
                    fontSize="11"
                  >
                    {t.toFixed(2)}
                  </text>
                </g>
              ))}

              <path d={chart.avgPath} fill="none" stroke="#9BA8A2" strokeWidth="1.5" strokeDasharray="4 4" />
              <path d={chart.buyPath} fill="none" stroke="#0E1A16" strokeWidth="2" strokeLinejoin="round" />
              <path d={chart.sellPath} fill="none" stroke="#0F4C3A" strokeWidth="2.5" strokeLinejoin="round" />

              <text x={PAD.left} y={H - 8} className="fill-[#5A6560] font-mono" fontSize="11">
                {formatDate(first.capturedAt, false)}
              </text>
              <text
                x={W - PAD.right}
                y={H - 8}
                textAnchor="end"
                className="fill-[#5A6560] font-mono"
                fontSize="11"
              >
                {formatDate(last.capturedAt, false)}
              </text>

              {active && (
                <g>
                  <line
                    x1={chart.x(active.capturedAt)}
                    x2={chart.x(active.capturedAt)}
                    y1={PAD.top}
                    y2={H - PAD.bottom}
                    stroke="#C8F169"
                    strokeWidth="2"
                  />
                  <circle cx={chart.x(active.capturedAt)} cy={chart.y(active.bestSell)} r="4.5" fill="#0F4C3A" stroke="#C8F169" strokeWidth="2" />
                  <circle cx={chart.x(active.capturedAt)} cy={chart.y(active.bestBuy)} r="4" fill="#0E1A16" />
                </g>
              )}
            </svg>

            {active && (
              <div className="pointer-events-none absolute top-2 right-2 rounded-xl border border-white/10 bg-[#0E1A16] px-3 py-2 text-[11px] text-[#F6F5F0] shadow-lg">
                <span className="block font-mono text-[#C8F169]">{formatDate(active.capturedAt, true)}</span>
                <span className="block font-mono">Продаж від {formatRate(active.bestSell)} ₴</span>
                <span className="block font-mono">Купівля до {formatRate(active.bestBuy)} ₴</span>
                <span className="block text-[#9BA8A2]">{active.branchCount} пунктів</span>
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-[#5A6560]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-[#0F4C3A]" /> Найкращий продаж
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-[#0E1A16]" /> Найкраща купівля
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t border-dashed border-[#9BA8A2]" /> Середній продаж
            </span>
          </div>
        </>
      )}
    </section>
  );
}
