'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, TrendingDown } from 'lucide-react';
import type { BenchmarkDTO } from '@/lib/data/repository';
import type { CityMarketSummary } from '@/lib/data/city-summaries';
import { formatRate, formatUah } from '@/lib/utils';

interface MarketAdvantageBarProps {
  benchmarks: BenchmarkDTO[];
  summaries: CityMarketSummary[];
}

const AMOUNTS = [500, 1000, 5000] as const;

export function MarketAdvantageBar({ benchmarks, summaries }: MarketAdvantageBarProps) {
  const topSummaries = useMemo(
    () => summaries.filter((s) => s.bestUsdSell != null).slice(0, 5),
    [summaries]
  );

  const [ccy, setCcy] = useState<'USD' | 'EUR'>('USD');
  const [amount, setAmount] = useState<number>(1000);
  const [citySlug, setCitySlug] = useState<string>(
    summaries.find((s) => s.city.slug === 'kyiv')?.city.slug ??
      summaries[0]?.city.slug ??
      'kyiv'
  );

  const refCity =
    summaries.find((s) => s.city.slug === citySlug) ??
    summaries.find((s) => s.city.slug === 'kyiv') ??
    summaries[0] ??
    null;

  const nbu = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === ccy);
  const pb = benchmarks.find(
    (b) => b.providerKey === 'privatbank' && b.currencyCode === ccy
  );
  const mono = benchmarks.find(
    (b) => b.providerKey === 'monobank' && b.currencyCode === ccy
  );

  const bestCashBuy =
    ccy === 'USD' ? (refCity?.bestUsdBuy ?? null) : (refCity?.bestEurBuy ?? null);
  const bestCashSell =
    ccy === 'USD' ? (refCity?.bestUsdSell ?? null) : (refCity?.bestEurSell ?? null);

  const spread =
    bestCashBuy != null && bestCashSell != null
      ? Math.max(0, bestCashSell - bestCashBuy)
      : null;

  const bankRefSell = pb?.sellRate ?? mono?.sellRate ?? null;
  const diffOnAmount =
    bankRefSell != null && bestCashSell != null && bankRefSell > bestCashSell
      ? Math.round((bankRefSell - bestCashSell) * amount)
      : null;

  const symbol = ccy === 'USD' ? '$' : '€';

  return (
    <section className="kr-reveal">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-kr-accent">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="kr-live-ping absolute inline-flex h-full w-full rounded-full bg-kr-accent" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-kr-accent" />
            </span>
            <span>Живе порівняння • {refCity?.city.nameUk ?? 'Київ'}</span>
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-kr-text">
            Каси обмінників проти банків
          </h2>
        </div>

        {/* Interactive Controls: Unified active pill style across City + Currency + Sample Amount */}
        <div className="flex flex-wrap items-center gap-2">
          {topSummaries.length > 1 && (
            <div className="inline-flex flex-wrap rounded-xl bg-kr-surface-muted p-1">
              {topSummaries.map((s) => {
                const active = s.city.slug === refCity?.city.slug;
                return (
                  <button
                    key={s.city.slug}
                    type="button"
                    onClick={() => setCitySlug(s.city.slug)}
                    className={`kr-press cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      active
                        ? 'border-kr-accent/40 bg-kr-accent-soft text-kr-accent shadow-2xs'
                        : 'border-transparent text-kr-muted hover:text-kr-text'
                    }`}
                  >
                    {s.city.nameUk}
                  </button>
                );
              })}
            </div>
          )}

          <div className="inline-flex rounded-xl bg-kr-surface-muted p-1">
            {(['USD', 'EUR'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setCcy(code)}
                className={`kr-press cursor-pointer rounded-lg border px-3 py-1 font-mono text-xs font-bold ${
                  ccy === code
                    ? 'border-kr-accent/40 bg-kr-accent-soft text-kr-accent shadow-2xs'
                    : 'border-transparent text-kr-muted hover:text-kr-text'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xl bg-kr-surface-muted p-1">
            {AMOUNTS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAmount(a)}
                className={`kr-press cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
                  amount === a
                    ? 'border-kr-accent/40 bg-kr-accent-soft text-kr-accent shadow-2xs'
                    : 'border-transparent text-kr-muted hover:text-kr-text'
                }`}
              >
                {symbol}
                {a.toLocaleString('uk-UA')}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Best Exchanger (Level 3 Spotlight) */}
        <Link
          href={`/${refCity?.city.slug ?? 'kyiv'}/${ccy.toLowerCase()}`}
          className="kr-card-spotlight group relative overflow-hidden rounded-2xl p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-kr-accent">
              Найкраща каса ({refCity?.city.nameUk ?? 'Київ'})
            </span>
            <ArrowUpRight className="h-4 w-4 text-kr-accent transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <p
            key={`${citySlug}-${ccy}-cash`}
            className="kr-pop mt-2 font-mono text-2xl font-bold tabular-nums text-kr-accent"
          >
            {bestCashBuy ? formatRate(bestCashBuy) : '—'} /{' '}
            {bestCashSell ? formatRate(bestCashSell) : '—'}{' '}
            <span className="text-[0.76em] font-medium opacity-75">₴</span>
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {diffOnAmount != null && diffOnAmount > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-kr-surface px-2.5 py-1 text-xs font-semibold text-kr-accent shadow-2xs">
                <TrendingDown className="h-3.5 w-3.5" />
                Економія {formatUah(diffOnAmount)} ₴ на {symbol}
                {amount.toLocaleString('uk-UA')}
              </span>
            ) : spread != null ? (
              <span className="text-xs font-medium text-kr-muted">
                Вузький спред: <strong className="font-mono text-kr-text">{spread.toFixed(2)} ₴</strong>
              </span>
            ) : null}
          </div>
        </Link>

        {/* Card 2: Official NBU */}
        <div className="kr-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-kr-muted">
              Офіційний НБУ
            </span>
            <span className="rounded-full bg-kr-surface-muted px-2 py-0.5 font-mono text-[10px] font-semibold text-kr-muted">
              {ccy}
            </span>
          </div>
          <p
            key={`${ccy}-nbu`}
            className="kr-pop mt-2 font-mono text-2xl font-bold tabular-nums text-kr-text"
          >
            {nbu ? (
              <>
                {formatRate(nbu.buyRate)}{' '}
                <span className="text-[0.76em] font-medium opacity-70">₴</span>
              </>
            ) : (
              '—'
            )}
          </p>
          <span className="mt-3 block text-xs text-kr-muted">
            {nbu && bestCashSell != null
              ? `Різниця з готівкою: ${(bestCashSell - nbu.buyRate) >= 0 ? '+' : ''}${(bestCashSell - nbu.buyRate).toFixed(2)} ₴`
              : 'Офіційний курс Нацбанку'}
          </span>
        </div>

        {/* Card 3: PrivatBank */}
        <Link
          href="/banks"
          className="kr-card-interactive group rounded-2xl p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-kr-muted">
              ПриватБанк (каса)
            </span>
            <ArrowUpRight className="h-4 w-4 text-kr-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-kr-accent" />
          </div>
          <p
            key={`${ccy}-pb`}
            className="kr-pop mt-2 font-mono text-2xl font-bold tabular-nums text-kr-text"
          >
            {pb ? (
              <>
                {formatRate(pb.buyRate)} / {formatRate(pb.sellRate)}{' '}
                <span className="text-[0.76em] font-medium opacity-70">₴</span>
              </>
            ) : (
              '—'
            )}
          </p>
          <div className="mt-3">
            {pb && bestCashSell != null && pb.sellRate > bestCashSell ? (
              <span className="inline-flex items-center rounded-full bg-kr-danger/10 px-2.5 py-1 text-xs font-semibold text-kr-danger">
                +{formatUah(Math.round((pb.sellRate - bestCashSell) * amount))} ₴ дорожче на{' '}
                {symbol}
                {amount.toLocaleString('uk-UA')}
              </span>
            ) : (
              <span className="block text-xs text-kr-muted">Касовий курс банку</span>
            )}
          </div>
        </Link>

        {/* Card 4: Monobank */}
        <Link
          href={`/converter/${ccy.toLowerCase()}-to-uah`}
          className="kr-card-interactive group rounded-2xl p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-kr-muted">
              Monobank (картка)
            </span>
            <ArrowUpRight className="h-4 w-4 text-kr-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-kr-text" />
          </div>
          <p
            key={`${ccy}-mono`}
            className="kr-pop mt-2 font-mono text-2xl font-bold tabular-nums text-kr-text"
          >
            {mono ? (
              <>
                {formatRate(mono.buyRate)} / {formatRate(mono.sellRate)}{' '}
                <span className="text-[0.76em] font-medium opacity-70">₴</span>
              </>
            ) : (
              '—'
            )}
          </p>
          <span className="mt-3 inline-block text-xs font-semibold text-kr-muted transition-colors group-hover:text-kr-text group-hover:underline">
            Порівняти в конвертері →
          </span>
        </Link>
      </div>
    </section>
  );
}
