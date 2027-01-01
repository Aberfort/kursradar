'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, X, Zap } from 'lucide-react';
import type { CityMarketSummary } from '@/lib/data/city-summaries';
import type { CurrencyDTO } from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';

type SortMode = 'branches' | 'population' | 'best_usd' | 'alpha';

interface CityMatrixSectionProps {
  summaries: CityMarketSummary[];
  currencies?: CurrencyDTO[];
  initialLimit?: number | null;
  showSortControls?: boolean;
  eyebrow?: string;
  heading?: string;
}

export function CityMatrixSection({
  summaries,
  currencies = [],
  initialLimit = 6,
  showSortControls = false,
  eyebrow = 'Зведення по містах',
  heading = 'Найкращі готівкові курси зараз',
}: CityMatrixSectionProps) {
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('branches');
  const [expanded, setExpanded] = useState(initialLimit === null);

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? summaries.filter(
          (s) =>
            s.city.nameUk.toLowerCase().includes(q) ||
            s.city.slug.toLowerCase().includes(q)
        )
      : [...summaries];

    list.sort((a, b) => {
      if (sortMode === 'alpha') {
        return a.city.nameUk.localeCompare(b.city.nameUk, 'uk');
      }
      if (sortMode === 'population') {
        return b.city.population - a.city.population;
      }
      if (sortMode === 'best_usd') {
        const aRate = a.bestUsdSell ?? Number.POSITIVE_INFINITY;
        const bRate = b.bestUsdSell ?? Number.POSITIVE_INFINITY;
        return aRate - bRate;
      }
      return (
        b.city.branchCount - a.city.branchCount || b.city.population - a.city.population
      );
    });

    return list;
  }, [summaries, query, sortMode]);

  const isSearching = query.trim().length > 0;
  const visible =
    isSearching || expanded || initialLimit === null
      ? filteredAndSorted
      : filteredAndSorted.slice(0, initialLimit);

  const hiddenCount =
    !isSearching && initialLimit !== null
      ? Math.max(0, filteredAndSorted.length - initialLimit)
      : 0;

    const globalBestUsdSell = useMemo(() => {
      const sells = summaries
        .map((s) => s.bestUsdSell)
        .filter((v): v is number => v != null);
      return sells.length > 0 ? Math.min(...sells) : null;
    }, [summaries]);

  return (
    <section className="kr-reveal">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-kr-muted">
            {eyebrow}
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-kr-text">
            {heading}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-kr-muted" />
            <input
              type="text"
              aria-label="Фільтр міст"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Фільтр міст..."
              className="w-full rounded-xl border border-kr-border bg-kr-surface py-2 pr-9 pl-10 text-sm text-kr-text outline-none transition placeholder:text-kr-muted focus:border-kr-accent"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Очистити фільтр"
                className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-kr-muted hover:text-kr-text"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {currencies.length > 0 && (
            <div className="hidden flex-wrap gap-1.5 lg:flex">
              {currencies.map((c) => (
                <Link
                  key={c.code}
                  href={`/kyiv/${c.code.toLowerCase()}`}
                  className="rounded-xl border border-kr-border bg-kr-surface px-3 py-2 font-mono text-xs font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
                >
                  {c.code}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {showSortControls && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'branches', label: 'За кількістю кас' },
              { id: 'population', label: 'За населенням' },
              { id: 'best_usd', label: 'Кращий курс USD' },
              { id: 'alpha', label: 'За алфавітом' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortMode(opt.id)}
              className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-sm font-semibold transition ${
                sortMode === opt.id
                  ? 'border-kr-primary bg-kr-primary text-kr-primary-ink'
                  : 'border-kr-border bg-kr-surface text-kr-muted hover:text-kr-text'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="kr-card mt-6 rounded-2xl px-6 py-12 text-center">
          <p className="text-base font-semibold text-kr-text">
            За запитом «{query}» міст не знайдено
          </p>
          <p className="mt-1.5 text-sm text-kr-muted">
            Очистіть фільтр, щоб побачити всі {summaries.length} міст.
          </p>
        </div>
      ) : (
        <div className="kr-card relative mt-6 overflow-hidden rounded-2xl">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 bottom-0 z-10 w-8 bg-gradient-to-l from-kr-surface to-transparent md:hidden"
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[580px] text-left md:min-w-[700px]">
              <thead>
                <tr className="border-b border-kr-border bg-kr-surface-muted/60 text-xs font-semibold uppercase tracking-wider text-kr-muted">
                  <th className="py-3.5 pr-4 pl-5">Місто</th>
                  <th className="px-3 py-3.5 text-right">USD купівля</th>
                  <th className="px-3 py-3.5 text-right">USD продаж</th>
                  <th className="hidden px-3 py-3.5 text-right md:table-cell">Опт USD</th>
                  <th className="px-3 py-3.5 text-right">EUR продаж</th>
                  <th className="px-3 py-3.5 text-right">PLN продаж</th>
                  <th className="px-3 py-3.5 text-right">Спред</th>
                  <th className="py-3.5 pr-5 pl-3 text-right">Каси</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kr-border">
                {visible.map(
                  (
                    {
                      city,
                      bestUsdBuy,
                      bestUsdSell,
                      bestUsdWholesaleSell,
                      bestEurSell,
                      bestPlnSell,
                      spread,
                    },
                    idx
                  ) => {
                    const isNewlyRevealed =
                      expanded && !isSearching && initialLimit !== null && idx >= initialLimit;
                    const revealDelay = isNewlyRevealed
                      ? `${Math.min((idx - initialLimit) * 20, 200)}ms`
                      : undefined;

                    return (
                    <tr
                      key={city.slug}
                      style={revealDelay ? { animationDelay: revealDelay } : undefined}
                      className={`group transition hover:bg-kr-surface-hover ${
                        isNewlyRevealed ? 'kr-enter' : ''
                      }`}
                    >
                      <td className="py-4 pr-4 pl-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/${city.slug}/usd`}
                            className="text-base font-bold text-kr-text transition-colors group-hover:text-kr-accent"
                          >
                            {city.nameUk}
                          </Link>
                          <span className="rounded-full bg-kr-surface-muted px-2 py-0.5 font-mono text-xs tabular-nums text-kr-muted">
                            {city.branchCount} т.
                          </span>
                          {summaries.find((s) => s.city.slug === city.slug)?.generatorCount ? (
                            <span
                              title="Відділення з генератором"
                              className="inline-flex items-center gap-0.5 rounded-full bg-kr-surface-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-kr-muted"
                            >
                              <Zap className="h-3 w-3 text-amber-500" />
                              {summaries.find((s) => s.city.slug === city.slug)?.generatorCount}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-4 text-right font-mono text-base font-semibold tabular-nums text-kr-text">
                        {bestUsdBuy ? formatRate(bestUsdBuy) : '—'}
                      </td>
                      <td className="px-3 py-4 text-right">
                        <span
                          className={`inline-flex items-center gap-1.5 font-mono text-base font-bold tabular-nums ${
                            globalBestUsdSell != null && bestUsdSell === globalBestUsdSell
                              ? 'rounded-lg bg-kr-accent-soft px-2.5 py-1 text-kr-accent'
                              : 'text-kr-accent'
                          }`}
                        >
                          {bestUsdSell ? formatRate(bestUsdSell) : '—'}
                        </span>
                      </td>
                      <td className="hidden px-3 py-4 text-right font-mono text-sm tabular-nums text-kr-muted md:table-cell">
                        {bestUsdWholesaleSell ? formatRate(bestUsdWholesaleSell) : '—'}
                      </td>
                      <td className="px-3 py-4 text-right font-mono text-base tabular-nums text-kr-text">
                        <Link href={`/${city.slug}/eur`} className="hover:text-kr-accent">
                          {bestEurSell ? formatRate(bestEurSell) : '—'}
                        </Link>
                      </td>
                      <td className="px-3 py-4 text-right font-mono text-sm tabular-nums text-kr-muted">
                        <Link href={`/${city.slug}/pln`} className="hover:text-kr-accent">
                          {bestPlnSell ? formatRate(bestPlnSell) : '—'}
                        </Link>
                      </td>
                      <td className="px-3 py-4 text-right">
                        {spread != null ? (
                          <div className="inline-flex flex-col items-end gap-1">
                            <span className="font-mono text-sm tabular-nums text-kr-muted">
                              {spread.toFixed(2)} ₴
                            </span>
                            <span className="h-1 w-12 overflow-hidden rounded-full bg-kr-surface-muted">
                              <span
                                style={{
                                  width: `${Math.max(18, Math.min(100, 100 - spread * 90))}%`,
                                }}
                                className="block h-full rounded-full bg-kr-accent"
                              />
                            </span>
                          </div>
                        ) : (
                          <span className="font-mono text-sm text-kr-muted">—</span>
                        )}
                      </td>
                      <td className="py-4 pr-5 pl-3 text-right">
                        <Link
                          href={`/${city.slug}/usd`}
                          className="kr-press inline-flex items-center gap-1 rounded-xl bg-kr-surface-muted px-3 py-1.5 text-xs font-semibold text-kr-text group-hover:bg-kr-primary group-hover:text-kr-primary-ink"
                        >
                          <span>Відкрити</span>
                          <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
                        </Link>
                      </td>
                    </tr>
                  );
                  }
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {hiddenCount > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="cursor-pointer rounded-xl border border-kr-border bg-kr-surface px-4 py-2.5 text-sm font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
          >
            {expanded ? 'Згорнути список' : `Показати ще ${hiddenCount} міст`}
          </button>
          <Link
            href="/cities"
            className="text-sm font-semibold text-kr-accent underline-offset-4 hover:underline"
          >
            Усі {summaries.length} міст →
          </Link>
        </div>
      )}
    </section>
  );
}
