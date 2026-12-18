'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, X } from 'lucide-react';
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

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
            {eyebrow}
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-kr-text sm:text-2xl">
            {heading}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-kr-muted" />
            <input
              type="text"
              aria-label="Фільтр міст"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Фільтр міст..."
              className="w-full rounded-md border border-kr-border bg-kr-surface py-1.5 pr-8 pl-8 text-xs text-kr-text outline-none placeholder:text-kr-muted focus:border-kr-accent"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Очистити фільтр"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-kr-muted hover:text-kr-text"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {currencies.length > 0 && (
            <div className="hidden flex-wrap gap-1 lg:flex">
              {currencies.map((c) => (
                <Link
                  key={c.code}
                  href={`/kyiv/${c.code.toLowerCase()}`}
                  className="rounded-md border border-kr-border bg-kr-surface px-2.5 py-1.5 font-mono text-xs font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
                >
                  {c.code}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {showSortControls && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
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
              className={`cursor-pointer rounded-md border px-3 py-1 text-xs font-semibold transition ${
                sortMode === opt.id
                  ? 'border-kr-accent bg-kr-accent text-kr-accent-ink'
                  : 'border-kr-border bg-kr-surface text-kr-muted hover:text-kr-text'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="mt-5 border border-kr-border bg-kr-surface px-6 py-10 text-center">
          <p className="text-sm font-semibold text-kr-text">
            За запитом «{query}» міст не знайдено
          </p>
          <p className="mt-1 text-xs text-kr-muted">
            Очистіть фільтр, щоб побачити всі {summaries.length} міст.
          </p>
        </div>
      ) : (
        /* Відкрита швейцарська таблиця замість 3 карток у ряд */
        <div className="mt-5 overflow-x-auto border-t border-kr-border">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-kr-border font-mono text-[11px] uppercase tracking-wider text-kr-muted">
                <th className="py-3 pr-4">Місто</th>
                <th className="px-3 py-3 text-right">USD купівля</th>
                <th className="px-3 py-3 text-right">USD продаж</th>
                <th className="px-3 py-3 text-right">Опт USD</th>
                <th className="px-3 py-3 text-right">EUR продаж</th>
                <th className="px-3 py-3 text-right">PLN продаж</th>
                <th className="px-3 py-3 text-right">Спред</th>
                <th className="py-3 pl-3 text-right">Каси</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-kr-border">
              {visible.map(
                ({
                  city,
                  bestUsdBuy,
                  bestUsdSell,
                  bestUsdWholesaleSell,
                  bestEurSell,
                  bestPlnSell,
                  spread,
                }) => (
                  <tr
                    key={city.slug}
                    className="group transition hover:bg-kr-surface-hover"
                  >
                    <td className="py-3.5 pr-4">
                      <Link
                        href={`/${city.slug}/usd`}
                        className="font-bold text-kr-text group-hover:text-kr-accent"
                      >
                        {city.nameUk}
                      </Link>
                      <span className="ml-2 font-mono text-[11px] tabular-nums text-kr-muted">
                        {city.branchCount} т.
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono font-semibold tabular-nums text-kr-text">
                      {bestUsdBuy ? formatRate(bestUsdBuy) : '—'}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono font-bold tabular-nums text-kr-accent">
                      {bestUsdSell ? formatRate(bestUsdSell) : '—'}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-kr-muted">
                      {bestUsdWholesaleSell ? formatRate(bestUsdWholesaleSell) : '—'}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-kr-text">
                      <Link href={`/${city.slug}/eur`} className="hover:text-kr-accent">
                        {bestEurSell ? formatRate(bestEurSell) : '—'}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-kr-muted">
                      <Link href={`/${city.slug}/pln`} className="hover:text-kr-accent">
                        {bestPlnSell ? formatRate(bestPlnSell) : '—'}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-kr-muted">
                      {spread != null ? `${spread.toFixed(2)} ₴` : '—'}
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <Link
                        href={`/${city.slug}/usd`}
                        className="font-mono text-xs font-semibold text-kr-accent hover:underline"
                      >
                        Відкрити →
                      </Link>
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>
      )}

      {hiddenCount > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="cursor-pointer rounded-md border border-kr-border bg-kr-surface px-4 py-2 font-mono text-xs font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
          >
            {expanded ? 'Згорнути список' : `Показати ще ${hiddenCount} міст`}
          </button>
          <Link
            href="/cities"
            className="font-mono text-xs font-semibold text-kr-accent underline-offset-4 hover:underline"
          >
            Усі {summaries.length} міст →
          </Link>
        </div>
      )}
    </section>
  );
}
