'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { CurrencyCode } from '@/db/seed-data';
import type {
  BenchmarkDTO,
  CityDTO,
  CurrencyDTO,
} from '@/lib/data/repository';
import { RadarCrosshair } from '@/components/brand/KursRadarLogo';
import { formatRate, formatUah } from '@/lib/utils';

export interface HeroConverterBranchItem {
  citySlug: string;
  slug: string;
  networkName: string;
  addressUk: string;
  rates: Array<{
    currencyCode: CurrencyCode;
    buyRate: number;
    sellRate: number;
    wholesaleBuyRate: number | null;
    wholesaleSellRate: number | null;
    wholesaleMinAmount: number;
  }>;
}

interface HeroInstantConverterProps {
  cities: CityDTO[];
  currencies: CurrencyDTO[];
  branchesByCity: Record<string, HeroConverterBranchItem[]>;
  benchmarks: BenchmarkDTO[];
}

const PRESET_AMOUNTS = [100, 500, 1000, 5000];

export function HeroInstantConverter({
  cities,
  currencies,
  branchesByCity,
  benchmarks,
}: HeroInstantConverterProps) {
  const [citySlug, setCitySlug] = useState<string>(cities[0]?.slug ?? 'kyiv');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [operation, setOperation] = useState<'buy' | 'sell'>('buy');
  const [amountStr, setAmountStr] = useState<string>('1000');

  const amount = useMemo(() => {
    const v = Number(amountStr.replace(',', '.'));
    return Number.isFinite(v) && v > 0 ? v : 0;
  }, [amountStr]);

  const activeCity = cities.find((c) => c.slug === citySlug) ?? cities[0];
  const activeCurrency = currencies.find((c) => c.code === currency) ?? currencies[0];

  const bestOffer = useMemo(() => {
    const list = branchesByCity[citySlug] ?? [];
    let best: {
      branch: HeroConverterBranchItem;
      rate: number;
      isWholesale: boolean;
      minWholesale: number;
    } | null = null;

    for (const branch of list) {
      const r = branch.rates.find((x) => x.currencyCode === currency);
      if (!r) continue;
      const qualifiesWholesale =
        r.wholesaleBuyRate != null &&
        r.wholesaleSellRate != null &&
        amount >= (r.wholesaleMinAmount || 1000);

      const effectiveRate =
        operation === 'buy'
          ? qualifiesWholesale && r.wholesaleSellRate != null
            ? r.wholesaleSellRate
            : r.sellRate
          : qualifiesWholesale && r.wholesaleBuyRate != null
            ? r.wholesaleBuyRate
            : r.buyRate;

      if (
        !best ||
        (operation === 'buy' ? effectiveRate < best.rate : effectiveRate > best.rate)
      ) {
        best = {
          branch,
          rate: effectiveRate,
          isWholesale: qualifiesWholesale,
          minWholesale: r.wholesaleMinAmount || 1000,
        };
      }
    }
    return best;
  }, [branchesByCity, citySlug, currency, operation, amount]);

  const bankBenchmark = benchmarks.find(
    (b) => b.providerKey === 'privatbank' && b.currencyCode === currency
  );

  const totalUah = bestOffer && amount > 0 ? bestOffer.rate * amount : null;

  const diffVsBank = useMemo(() => {
    if (!bestOffer || !bankBenchmark || amount <= 0) return null;
    if (operation === 'buy') {
      const diff = (bankBenchmark.sellRate - bestOffer.rate) * amount;
      return diff >= 5 ? Math.round(diff) : null;
    }
    const diff = (bestOffer.rate - bankBenchmark.buyRate) * amount;
    return diff >= 5 ? Math.round(diff) : null;
  }, [bestOffer, bankBenchmark, amount, operation]);

  return (
    <div className="border border-kr-border bg-kr-surface p-5 text-kr-text">
      <div className="flex items-center justify-between gap-2 border-b border-kr-border pb-3.5">
        <div className="flex items-center gap-2">
          <RadarCrosshair className="h-4 w-4 text-kr-accent" />
          <h2 className="text-sm font-bold text-kr-text">Розрахунок на касі</h2>
        </div>

        <div className="inline-flex rounded-md border border-kr-border bg-kr-bg p-0.5">
          <button
            type="button"
            onClick={() => setOperation('buy')}
            className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              operation === 'buy'
                ? 'bg-kr-accent text-kr-accent-ink'
                : 'text-kr-muted hover:text-kr-text'
            }`}
          >
            Купити
          </button>
          <button
            type="button"
            onClick={() => setOperation('sell')}
            className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              operation === 'sell'
                ? 'bg-kr-accent text-kr-accent-ink'
                : 'text-kr-muted hover:text-kr-text'
            }`}
          >
            Продати
          </button>
        </div>
      </div>

      {/* City + Currency */}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="hero-city" className="block font-mono text-[11px] uppercase text-kr-muted">
            Місто
          </label>
          <select
            id="hero-city"
            value={citySlug}
            onChange={(e) => setCitySlug(e.target.value)}
            className="mt-1 w-full rounded-md border border-kr-border bg-kr-bg px-2.5 py-2 text-sm font-medium text-kr-text outline-none focus:border-kr-accent"
          >
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.nameUk} ({c.branchCount})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="hero-currency" className="block font-mono text-[11px] uppercase text-kr-muted">
            Валюта
          </label>
          <select
            id="hero-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="mt-1 w-full rounded-md border border-kr-border bg-kr-bg px-2.5 py-2 text-sm font-medium text-kr-text outline-none focus:border-kr-accent"
          >
            {currencies.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.nameUk}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Amount + Presets */}
      <div className="mt-3.5">
        <div className="flex items-center justify-between">
          <label htmlFor="hero-amount" className="font-mono text-[11px] uppercase text-kr-muted">
            Сума ({activeCurrency.code})
          </label>
          <div className="flex gap-1">
            {PRESET_AMOUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmountStr(String(preset))}
                className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums transition ${
                  amount === preset
                    ? 'border-kr-accent bg-kr-accent text-kr-accent-ink'
                    : 'border-kr-border bg-kr-bg text-kr-muted hover:text-kr-text'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
        <div className="relative mt-1.5">
          <input
            id="hero-amount"
            type="number"
            min={0}
            step={100}
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            className="w-full rounded-md border border-kr-border bg-kr-bg px-3 py-2.5 font-mono text-lg font-bold tabular-nums text-kr-text outline-none focus:border-kr-accent"
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-mono text-xs font-semibold text-kr-muted">
            {activeCurrency.code}
          </span>
        </div>
      </div>

      {/* Live Output Box */}
      {bestOffer && (
        <div className="mt-4 border-t border-b border-kr-border border-l-2 border-l-kr-accent bg-kr-bg px-3.5 py-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-kr-muted">
                {operation === 'buy' ? 'Орієнтовно до сплати' : 'Орієнтовно отримаєте'}
              </span>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-kr-accent">
                {totalUah != null ? `${formatUah(totalUah)} ₴` : '—'}
              </p>
            </div>
            <div className="text-right">
              <span className="block font-mono text-[10px] uppercase tracking-wider text-kr-muted">
                Кращий курс
              </span>
              <span className="mt-1 block font-mono text-lg font-bold tabular-nums text-kr-text">
                {formatRate(bestOffer.rate)} ₴
              </span>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-3 font-mono text-[11px]">
            {bestOffer.isWholesale && (
              <span className="text-kr-accent">
                Опт від {bestOffer.minWholesale} {currency}
              </span>
            )}
            {diffVsBank != null && (
              <span className="text-kr-muted">
                Різниця з ПриватБанком: +{diffVsBank} ₴
              </span>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-kr-border pt-2.5 text-xs">
            <div className="min-w-0">
              <span className="block truncate font-semibold text-kr-text">
                {bestOffer.branch.networkName}
              </span>
              <span className="block truncate text-[11px] text-kr-muted">
                {bestOffer.branch.addressUk}
              </span>
            </div>
            <Link
              href={`/${bestOffer.branch.citySlug}/branch/${bestOffer.branch.slug}`}
              className="shrink-0 rounded-md border border-kr-border px-2.5 py-1 font-mono text-[11px] font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
            >
              Каса →
            </Link>
          </div>
        </div>
      )}

      <Link
        href={`/${activeCity.slug}/${currency.toLowerCase()}`}
        className="mt-4 flex w-full items-center justify-center rounded-md bg-kr-accent px-4 py-2.5 text-sm font-bold text-kr-accent-ink transition hover:opacity-90"
      >
        Усі обмінники {activeCity.nameLocativeUk} →
      </Link>
    </div>
  );
}
