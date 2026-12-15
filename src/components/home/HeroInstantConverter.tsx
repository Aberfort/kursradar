'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Sparkles, TrendingDown } from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';
import type {
  BenchmarkDTO,
  BranchWithRatesDTO,
  CityDTO,
  CurrencyDTO,
} from '@/lib/data/repository';
import { formatRate, formatUah } from '@/lib/utils';

interface HeroInstantConverterProps {
  cities: CityDTO[];
  currencies: CurrencyDTO[];
  branchesByCity: Record<string, BranchWithRatesDTO[]>;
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
      branch: BranchWithRatesDTO;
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

  const savingsVsBank = useMemo(() => {
    if (!bestOffer || !bankBenchmark || amount <= 0) return null;
    if (operation === 'buy') {
      const diff = (bankBenchmark.sellRate - bestOffer.rate) * amount;
      return diff >= 5 ? Math.round(diff) : null;
    }
    const diff = (bestOffer.rate - bankBenchmark.buyRate) * amount;
    return diff >= 5 ? Math.round(diff) : null;
  }, [bestOffer, bankBenchmark, amount, operation]);

  return (
    <div className="rounded-3xl border border-[#243831] bg-[#13231E] p-5 text-[#F6F5F0] shadow-2xl sm:p-6">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
        <div>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#C8F169]">
            Миттєвий розрахунок вигоди
          </span>
          <h2 className="mt-0.5 text-base font-bold text-white">
            Скільки ви зекономите сьогодні?
          </h2>
        </div>
        <div className="inline-flex rounded-xl bg-white/8 p-1">
          <button
            type="button"
            onClick={() => setOperation('buy')}
            className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold transition ${
              operation === 'buy'
                ? 'bg-[#C8F169] text-[#0E1A16]'
                : 'text-[#A8B5AF] hover:text-white'
            }`}
          >
            Купити
          </button>
          <button
            type="button"
            onClick={() => setOperation('sell')}
            className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold transition ${
              operation === 'sell'
                ? 'bg-[#C8F169] text-[#0E1A16]'
                : 'text-[#A8B5AF] hover:text-white'
            }`}
          >
            Продати
          </button>
        </div>
      </div>

      {/* City + Currency */}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] font-medium text-[#9BA8A2]">Місто</label>
          <select
            value={citySlug}
            onChange={(e) => setCitySlug(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/12 bg-[#0E1A16] px-3 py-2.5 text-sm font-semibold text-white outline-none focus:border-[#C8F169]"
          >
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.nameUk} ({c.branchCount})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#9BA8A2]">Валюта</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="mt-1 w-full rounded-xl border border-white/12 bg-[#0E1A16] px-3 py-2.5 text-sm font-semibold text-white outline-none focus:border-[#C8F169]"
          >
            {currencies.map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} {c.code} — {c.nameUk}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Amount + Presets */}
      <div className="mt-3.5">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-medium text-[#9BA8A2]">
            Сума ({activeCurrency.code})
          </label>
          <div className="flex gap-1">
            {PRESET_AMOUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmountStr(String(preset))}
                className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold transition ${
                  amount === preset
                    ? 'bg-[#C8F169] text-[#0E1A16]'
                    : 'bg-white/8 text-[#C9D2CE] hover:bg-white/15'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
        <div className="relative mt-1.5">
          <input
            type="number"
            min={0}
            step={100}
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            className="w-full rounded-xl border border-white/12 bg-[#0E1A16] px-4 py-3 font-mono text-xl font-bold tabular-nums text-white outline-none focus:border-[#C8F169]"
          />
          <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 font-mono text-sm font-semibold text-[#9BA8A2]">
            {activeCurrency.code}
          </span>
        </div>
      </div>

      {/* Live Output Box */}
      {bestOffer && (
        <div className="mt-4 rounded-2xl border border-[#C8F169]/25 bg-[#0E1A16] p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-medium text-[#9BA8A2]">
                {operation === 'buy' ? 'До сплати за кращим курсом' : 'Ви отримаєте за кращим курсом'}
              </span>
              <p className="mt-0.5 font-mono text-2xl font-extrabold tabular-nums text-[#C8F169]">
                {totalUah != null ? `${formatUah(totalUah)} ₴` : '—'}
              </p>
            </div>
            <div className="text-right">
              <span className="block text-[11px] text-[#9BA8A2]">Кращий курс</span>
              <span className="font-mono text-lg font-bold tabular-nums text-white">
                {formatRate(bestOffer.rate)} ₴
              </span>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {bestOffer.isWholesale && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#C8F169]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#C8F169]">
                <Sparkles className="h-3 w-3" />
                Опт від {bestOffer.minWholesale} {currency}
              </span>
            )}
            {savingsVsBank != null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                <TrendingDown className="h-3 w-3" />
                Вигідніше банку на +{savingsVsBank} ₴
              </span>
            )}
          </div>

          <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
            <div className="min-w-0">
              <span className="block truncate font-bold text-white">
                {bestOffer.branch.networkName}
              </span>
              <span className="block truncate text-[11px] text-[#9BA8A2]">
                {bestOffer.branch.addressUk}
              </span>
            </div>
            <Link
              href={`/${bestOffer.branch.citySlug}/branch/${bestOffer.branch.slug}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 font-semibold text-white transition hover:bg-[#C8F169] hover:text-[#0E1A16]"
            >
              Відділення
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      <Link
        href={`/${activeCity.slug}/${currency.toLowerCase()}`}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#C8F169] px-4 py-3 text-sm font-extrabold text-[#0E1A16] transition hover:bg-[#d6f788]"
      >
        Усі обмінники {activeCity.nameLocativeUk} на карті
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
