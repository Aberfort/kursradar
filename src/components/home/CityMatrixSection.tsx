'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown, ChevronUp, Search, X } from 'lucide-react';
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
  heading = 'Кращі готівкові курси зараз',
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
          <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
            {eyebrow}
          </span>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0E1A16] sm:text-3xl">
            {heading}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Пошук по містах */}
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7F8D87]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Фільтр міст..."
              className="w-full rounded-xl border border-[#E4E2D9] bg-white py-2 pr-8 pl-9 text-xs font-semibold text-[#0E1A16] outline-none placeholder:text-[#7F8D87] focus:border-[#0E1A16]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Очистити фільтр"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#7F8D87] hover:text-[#0E1A16]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {currencies.length > 0 && (
            <div className="hidden flex-wrap gap-1.5 lg:flex">
              {currencies.map((c) => (
                <Link
                  key={c.code}
                  href={`/kyiv/${c.code.toLowerCase()}`}
                  className="rounded-lg border border-[#E4E2D9] bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#0E1A16] transition hover:border-[#0E1A16]"
                >
                  {c.symbol} {c.code}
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
              { id: 'alpha', label: 'За алфавітом (А–Я)' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortMode(opt.id)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                sortMode === opt.id
                  ? 'bg-[#0E1A16] text-[#C8F169]'
                  : 'border border-[#E4E2D9] bg-white text-[#3F4A45] hover:border-[#0E1A16] hover:text-[#0E1A16]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-[#D8D5C9] bg-white px-6 py-10 text-center">
          <p className="text-sm font-bold text-[#0E1A16]">
            За запитом «{query}» міст не знайдено
          </p>
          <p className="mt-1 text-xs text-[#5A6560]">
            Спробуйте іншу назву або очистіть фільтр, щоб побачити всі {summaries.length} міст.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visible.map(
            ({
              city,
              bestUsdBuy,
              bestUsdSell,
              bestUsdWholesaleSell,
              bestEurSell,
              bestPlnSell,
              spread,
              generatorCount,
            }) => (
              <Link
                key={city.slug}
                href={`/${city.slug}/usd`}
                className="group flex flex-col justify-between rounded-2xl border border-[#E4E2D9] bg-white p-6 transition duration-200 hover:-translate-y-0.5 hover:border-[#0E1A16] hover:shadow-[0_12px_30px_rgba(14,26,22,0.08)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xl font-extrabold tracking-tight text-[#0E1A16] group-hover:text-[#0F4C3A]">
                        {city.nameUk}
                      </h3>
                      <span className="text-xs text-[#5A6560]">
                        {city.branchCount} пунктів обміну • {generatorCount} з генератором
                      </span>
                    </div>
                    {spread != null && (
                      <span className="rounded-full bg-[#EFECE3] px-2.5 py-1 font-mono text-[11px] font-bold text-[#0E1A16]">
                        спред {spread.toFixed(2)} ₴
                      </span>
                    )}
                  </div>

                  {/* USD Retail */}
                  <div className="mt-5 grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-[#EFECE3] bg-[#F6F5F0] p-3">
                      <span className="block text-[11px] font-semibold text-[#5A6560]">
                        Купівля USD до
                      </span>
                      <span className="mt-1 block font-mono text-xl font-extrabold tabular-nums text-[#0E1A16]">
                        {bestUsdBuy ? formatRate(bestUsdBuy) : '—'}
                        <span className="ml-0.5 text-xs font-semibold text-[#5A6560]">₴</span>
                      </span>
                    </div>
                    <div className="rounded-xl border border-[#0F4C3A]/15 bg-[#0F4C3A]/6 p-3">
                      <span className="block text-[11px] font-semibold text-[#0F4C3A]">
                        Продаж USD від
                      </span>
                      <span className="mt-1 block font-mono text-xl font-extrabold tabular-nums text-[#0F4C3A]">
                        {bestUsdSell ? formatRate(bestUsdSell) : '—'}
                        <span className="ml-0.5 text-xs font-semibold">₴</span>
                      </span>
                    </div>
                  </div>

                  {/* Secondary currencies row */}
                  <div className="mt-3.5 space-y-1.5 border-t border-[#EFECE3] pt-3 text-xs">
                    {bestUsdWholesaleSell && (
                      <div className="flex items-center justify-between">
                        <span className="text-[#5A6560]">Опт USD (продаж від)</span>
                        <span className="font-mono font-bold tabular-nums text-[#0F4C3A]">
                          {formatRate(bestUsdWholesaleSell)} ₴
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-[#5A6560]">Євро EUR (продаж від)</span>
                      <span className="font-mono font-bold tabular-nums text-[#0E1A16]">
                        {bestEurSell ? `${formatRate(bestEurSell)} ₴` : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#5A6560]">Злотий PLN (продаж від)</span>
                      <span className="font-mono font-bold tabular-nums text-[#0E1A16]">
                        {bestPlnSell ? `${formatRate(bestPlnSell)} ₴` : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#EFECE3] pt-4 text-sm font-bold text-[#0E1A16] group-hover:text-[#0F4C3A]">
                  <span>Відкрити карту й список</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F6F5F0] transition group-hover:bg-[#0E1A16] group-hover:text-[#C8F169]">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            )
          )}
        </div>
      )}

      {/* Нижня панель розгортання / переходу в каталог */}
      {initialLimit !== null && !isSearching && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#D8D5C9] bg-white px-4 py-2.5 text-sm font-bold text-[#0E1A16] transition hover:border-[#0E1A16]"
            >
              {expanded ? (
                <>
                  Згорнути до Топ-{initialLimit}
                  <ChevronUp className="h-4 w-4" />
                </>
              ) : (
                <>
                  Показати ще ({hiddenCount})
                  <ChevronDown className="h-4 w-4" />
                </>
              )}
            </button>
          )}

          <Link
            href="/cities"
            className="ml-auto inline-flex items-center gap-2 rounded-xl bg-[#0E1A16] px-4 py-2.5 text-sm font-extrabold text-[#C8F169] transition hover:bg-[#13231E]"
          >
            Каталог усіх міст ({summaries.length})
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </section>
  );
}
