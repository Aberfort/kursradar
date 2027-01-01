'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpDown, Building2, CheckCircle2, MapPin, Sparkles } from 'lucide-react';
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

function formatGroupedInt(value: number): string {
  return new Intl.NumberFormat('uk-UA', {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

function formatGroupedFx(value: number): string {
  const isInt = Math.abs(value - Math.round(value)) < 0.005;
  return new Intl.NumberFormat('uk-UA', {
    minimumFractionDigits: isInt ? 0 : 2,
    maximumFractionDigits: isInt ? 0 : 2,
  }).format(value);
}

function sanitizeNumericInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.,]/g, '').replace(',', '.');
  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) return cleaned;
  return `${cleaned.slice(0, firstDot + 1)}${cleaned.slice(firstDot + 1).replace(/\./g, '')}`;
}

export function HeroInstantConverter({
  cities,
  currencies,
  branchesByCity,
  benchmarks,
}: HeroInstantConverterProps) {
  const [citySlug, setCitySlug] = useState<string>(cities[0]?.slug ?? 'kyiv');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [operation, setOperation] = useState<'buy' | 'sell'>('buy');
  const [inputMode, setInputMode] = useState<'fx' | 'uah'>('fx');
  const [focusedField, setFocusedField] = useState<'fx' | 'uah' | null>(null);
  const [fxStr, setFxStr] = useState<string>('1000');
  const [uahStr, setUahStr] = useState<string>('41500');
  const [selectedOfferIdx, setSelectedOfferIdx] = useState<number>(0);
  const [flipCount, setFlipCount] = useState<number>(0);

  const activeCity = cities.find((c) => c.slug === citySlug) ?? cities[0];
  const activeCurrency = currencies.find((c) => c.code === currency) ?? currencies[0];

  const rawFxInput = useMemo(() => {
    const v = Number(fxStr.replace(/\s+/g, '').replace(',', '.'));
    return Number.isFinite(v) && v > 0 ? v : 0;
  }, [fxStr]);

  const rawUahInput = useMemo(() => {
    const v = Number(uahStr.replace(/\s+/g, '').replace(',', '.'));
    return Number.isFinite(v) && v > 0 ? v : 0;
  }, [uahStr]);

  // Обчислюємо топ-3 пропозиції у вибраному місті + підказку оптового порогу
  const { topOffers, effectiveFxAmount, wholesaleHint } = useMemo(() => {
    const list = branchesByCity[citySlug] ?? [];

    // Попередня оцінка суми у валюті (якщо користувач вводить гривню)
    let approxRate = 41.5;
    for (const b of list) {
      const r = b.rates.find((x) => x.currencyCode === currency);
      if (r) {
        approxRate = operation === 'buy' ? r.sellRate : r.buyRate;
        break;
      }
    }
    const candidateFx =
      inputMode === 'fx'
        ? rawFxInput
        : approxRate > 0
          ? rawUahInput / approxRate
          : 0;

    const scored: Array<{
      branch: HeroConverterBranchItem;
      rate: number;
      isWholesale: boolean;
      minWholesale: number;
    }> = [];

    let bestWholesaleUnlock: { rate: number; minAmount: number } | null = null;

    for (const branch of list) {
      const r = branch.rates.find((x) => x.currencyCode === currency);
      if (!r) continue;
      const minW = r.wholesaleMinAmount || 1000;
      const hasW = r.wholesaleBuyRate != null && r.wholesaleSellRate != null;
      const qualifiesWholesale = hasW && candidateFx >= minW;

      if (hasW && !qualifiesWholesale) {
        const wRate =
          operation === 'buy' ? r.wholesaleSellRate! : r.wholesaleBuyRate!;
        const retailRate = operation === 'buy' ? r.sellRate : r.buyRate;
        const isBetter =
          operation === 'buy' ? wRate < retailRate : wRate > retailRate;
        if (
          isBetter &&
          (!bestWholesaleUnlock ||
            (operation === 'buy'
              ? wRate < bestWholesaleUnlock.rate
              : wRate > bestWholesaleUnlock.rate))
        ) {
          bestWholesaleUnlock = { rate: wRate, minAmount: minW };
        }
      }

      const effectiveRate =
        operation === 'buy'
          ? qualifiesWholesale && r.wholesaleSellRate != null
            ? r.wholesaleSellRate
            : r.sellRate
          : qualifiesWholesale && r.wholesaleBuyRate != null
            ? r.wholesaleBuyRate
            : r.buyRate;

      scored.push({
        branch,
        rate: effectiveRate,
        isWholesale: qualifiesWholesale,
        minWholesale: minW,
      });
    }

    scored.sort((a, b) =>
      operation === 'buy' ? a.rate - b.rate : b.rate - a.rate
    );

    // Дедуплікуємо по мережі для різноманітності Топ-3 (якщо є інші мережі)
    const uniqueTop: typeof scored = [];
    const seenNetworks = new Set<string>();
    for (const item of scored) {
      if (!seenNetworks.has(item.branch.networkName)) {
        uniqueTop.push(item);
        seenNetworks.add(item.branch.networkName);
      }
      if (uniqueTop.length === 3) break;
    }
    if (uniqueTop.length < 3) {
      for (const item of scored) {
        if (!uniqueTop.includes(item)) uniqueTop.push(item);
        if (uniqueTop.length === 3) break;
      }
    }

    const chosen = uniqueTop[Math.min(selectedOfferIdx, Math.max(0, uniqueTop.length - 1))] ?? uniqueTop[0] ?? null;
    const finalFxAmount =
      inputMode === 'fx'
        ? rawFxInput
        : chosen && chosen.rate > 0
          ? rawUahInput / chosen.rate
          : 0;

    // Показуємо підказку оптового курсу ТІЛЬКИ якщо оптовий курс реально вигідніший за поточну обрану/найкращу пропозицію
    const isWholesaleStrictlyBetter =
      bestWholesaleUnlock != null &&
      chosen != null &&
      (operation === 'buy'
        ? bestWholesaleUnlock.rate < chosen.rate - 0.0001
        : bestWholesaleUnlock.rate > chosen.rate + 0.0001);

    return {
      topOffers: uniqueTop,
      effectiveFxAmount: finalFxAmount,
      wholesaleHint: isWholesaleStrictlyBetter ? bestWholesaleUnlock : null,
    };
  }, [
    branchesByCity,
    citySlug,
    currency,
    operation,
    inputMode,
    rawFxInput,
    rawUahInput,
    selectedOfferIdx,
  ]);

  const activeOffer =
    topOffers[Math.min(selectedOfferIdx, Math.max(0, topOffers.length - 1))] ??
    topOffers[0] ??
    null;

  const bankBenchmark = benchmarks.find(
    (b) => b.providerKey === 'privatbank' && b.currencyCode === currency
  );

  const computedUah =
    activeOffer && effectiveFxAmount > 0
      ? activeOffer.rate * effectiveFxAmount
      : null;

  const displayFxValue =
    focusedField === 'fx'
      ? fxStr
      : inputMode === 'fx'
        ? rawFxInput > 0
          ? formatGroupedFx(rawFxInput)
          : fxStr
        : effectiveFxAmount > 0
          ? formatGroupedFx(effectiveFxAmount)
          : '';

  const displayUahValue =
    focusedField === 'uah'
      ? uahStr
      : inputMode === 'uah'
        ? rawUahInput > 0
          ? formatGroupedInt(rawUahInput)
          : uahStr
        : computedUah != null
          ? formatGroupedInt(computedUah)
          : '';

  const outputFlashKey = `${citySlug}-${currency}-${operation}-${selectedOfferIdx}-${computedUah != null ? Math.round(computedUah) : 0}-${flipCount}`;

  const diffVsBank = useMemo(() => {
    if (!activeOffer || !bankBenchmark || effectiveFxAmount <= 0) return null;
    if (operation === 'buy') {
      const diff = (bankBenchmark.sellRate - activeOffer.rate) * effectiveFxAmount;
      return diff >= 5 ? Math.round(diff) : null;
    }
    const diff = (activeOffer.rate - bankBenchmark.buyRate) * effectiveFxAmount;
    return diff >= 5 ? Math.round(diff) : null;
  }, [activeOffer, bankBenchmark, effectiveFxAmount, operation]);

  const handleFlipOperation = () => {
    setOperation((prev) => (prev === 'buy' ? 'sell' : 'buy'));
    setFlipCount((c) => c + 1);
    setSelectedOfferIdx(0);
  };

  const wholesaleProgressPct =
    wholesaleHint && effectiveFxAmount > 0
      ? Math.min(96, Math.round((effectiveFxAmount / wholesaleHint.minAmount) * 100))
      : 0;

  const showWholesaleBanner = !activeOffer?.isWholesale && wholesaleHint != null;

  return (
    <div className="kr-card-elevated relative min-w-0 max-w-full overflow-hidden rounded-3xl p-4 text-kr-text sm:p-7">
      {/* Subtle top emerald accent bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-kr-accent/30 via-kr-accent to-kr-accent/30"
      />

      {/* Header + Sliding Segmented Operation Toggle */}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-kr-accent-soft text-kr-accent">
            <RadarCrosshair className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold leading-tight text-kr-text">
              Живий калькулятор каси
            </h2>
            <p className="truncate text-xs text-kr-muted">
              Двосторонній розрахунок {activeCity.nameLocativeUk}
            </p>
          </div>
        </div>

        <div className="relative grid shrink-0 grid-cols-2 rounded-xl bg-kr-surface-muted p-1">
          <span
            aria-hidden="true"
            style={{
              transform: operation === 'sell' ? 'translateX(100%)' : 'translateX(0)',
              transitionTimingFunction: 'var(--kr-ease-out)',
            }}
            className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-kr-primary shadow-xs transition-transform duration-200"
          />
          <button
            type="button"
            onClick={() => {
              setOperation('buy');
              setSelectedOfferIdx(0);
            }}
            className={`relative z-10 cursor-pointer rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors duration-200 ${
              operation === 'buy'
                ? 'text-kr-primary-ink'
                : 'text-kr-muted hover:text-kr-text'
            }`}
          >
            Купити
          </button>
          <button
            type="button"
            onClick={() => {
              setOperation('sell');
              setSelectedOfferIdx(0);
            }}
            className={`relative z-10 cursor-pointer rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors duration-200 ${
              operation === 'sell'
                ? 'text-kr-primary-ink'
                : 'text-kr-muted hover:text-kr-text'
            }`}
          >
            Продати
          </button>
        </div>
      </div>

      {/* City Selector + Interactive Currency Pills */}
      <div className="mt-4 min-w-0 space-y-2.5">
        <div className="relative min-w-0">
          <MapPin className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-kr-accent" />
          <select
            id="hero-city"
            aria-label="Місто обміну"
            value={citySlug}
            onChange={(e) => {
              setCitySlug(e.target.value);
              setSelectedOfferIdx(0);
            }}
            className="w-full min-w-0 cursor-pointer rounded-xl border border-kr-border bg-kr-bg py-2.5 pr-3 pl-10 text-sm font-semibold text-kr-text outline-none transition hover:border-kr-accent/50 focus:border-kr-accent"
          >
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.nameUk} ({c.branchCount} кас)
              </option>
            ))}
          </select>
        </div>

        <div
          role="tablist"
          aria-label="Валюта обміну"
          className="grid min-w-0 grid-cols-5 gap-1 rounded-xl bg-kr-surface-muted p-1"
        >
          {currencies.map((c) => {
            const isActive = c.code === currency;
            return (
              <button
                key={c.code}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setCurrency(c.code as CurrencyCode);
                  setSelectedOfferIdx(0);
                }}
                className={`kr-press flex min-w-0 cursor-pointer items-center justify-center gap-1 rounded-lg border px-1 py-2 font-mono text-[11px] font-bold whitespace-nowrap sm:px-1.5 sm:text-xs ${
                  isActive
                    ? 'border-kr-accent/45 bg-kr-accent-soft text-kr-accent shadow-2xs'
                    : 'border-transparent text-kr-muted hover:text-kr-text'
                }`}
              >
                <span className="hidden sm:inline">{c.symbol}</span>
                <span>{c.code}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Two-Way Wise-Style Input Stack */}
      <div className="relative mt-4 min-w-0 space-y-2">
        {/* Foreign Currency Box */}
        <div
          className={`min-w-0 rounded-2xl border p-3.5 transition ${
            inputMode === 'fx'
              ? 'border-kr-accent bg-kr-bg ring-2 ring-kr-accent/15'
              : 'border-kr-border bg-kr-bg/70 hover:border-kr-accent/40'
          }`}
        >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-2">
            <label
              htmlFor="hero-fx-amount"
              className="text-xs font-medium text-kr-muted"
            >
              {operation === 'buy' ? 'Ви купуєте валюту' : 'Ви здаєте в касу'}
            </label>
            <div className="flex max-w-full items-center gap-1 overflow-x-auto">
              {PRESET_AMOUNTS.map((preset) => {
                const isPresetActive =
                  inputMode === 'fx' && Math.round(rawFxInput) === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setInputMode('fx');
                      setFxStr(String(preset));
                    }}
                    className={`kr-press shrink-0 cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                      isPresetActive
                        ? 'border-kr-accent/45 bg-kr-accent-soft text-kr-accent'
                        : 'border-transparent bg-kr-surface text-kr-muted hover:text-kr-text'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-1.5 flex min-w-0 items-baseline justify-between gap-2 sm:gap-3">
            <input
              id="hero-fx-amount"
              type="text"
              inputMode="decimal"
              value={displayFxValue}
              onFocus={() => {
                setFocusedField('fx');
                if (inputMode !== 'fx') {
                  setInputMode('fx');
                  setFxStr(
                    effectiveFxAmount > 0
                      ? String(Math.round(effectiveFxAmount))
                      : '1000'
                  );
                }
              }}
              onBlur={() => setFocusedField(null)}
              onChange={(e) => {
                setInputMode('fx');
                setFxStr(sanitizeNumericInput(e.target.value));
              }}
              className="min-w-0 flex-1 bg-transparent font-mono text-2xl font-bold tabular-nums text-kr-text outline-none sm:text-3xl"
              placeholder="1 000"
            />
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-kr-surface px-2.5 py-1.5 font-mono text-xs font-bold text-kr-text shadow-2xs sm:px-3 sm:text-sm">
              <span className="text-kr-accent">{activeCurrency.symbol}</span>
              {activeCurrency.code}
            </span>
          </div>
        </div>

        {/* Center Floating Flip Button */}
        <div className="relative z-10 -my-3 flex justify-center">
          <button
            type="button"
            onClick={handleFlipOperation}
            title="Змінити напрямок: Купити ⇄ Продати"
            aria-label="Змінити напрямок обміну"
            className="kr-press group inline-flex h-9 max-w-full items-center gap-1.5 rounded-full border border-kr-border bg-kr-surface px-3.5 text-xs font-semibold text-kr-text shadow-sm hover:border-kr-accent hover:text-kr-accent"
          >
            <ArrowUpDown
              style={{
                transform: `rotate(${flipCount * 180}deg)`,
                transitionTimingFunction: 'var(--kr-ease-out)',
              }}
              className="h-3.5 w-3.5 shrink-0 text-kr-accent transition-transform duration-300"
            />
            <span className="truncate font-mono tabular-nums">
              {activeOffer
                ? `1 ${currency} = ${formatRate(activeOffer.rate)} ₴`
                : 'Змінити'}
            </span>
          </button>
        </div>

        {/* UAH Currency Box (Editable Two-Way!) */}
        <div
          className={`min-w-0 rounded-2xl border p-3.5 transition ${
            inputMode === 'uah'
              ? 'border-kr-accent bg-kr-accent-soft/60 ring-2 ring-kr-accent/15'
              : 'border-kr-accent/30 bg-kr-accent-soft/75 hover:border-kr-accent/60'
          }`}
        >
          <div className="flex min-w-0 items-center justify-between gap-2">
            <label
              htmlFor="hero-uah-amount"
              className="text-xs font-medium text-kr-muted"
            >
              {operation === 'buy'
                ? 'Орієнтовно сплачуєте в гривні (можна ввести бюджет)'
                : 'Орієнтовно отримуєте на руки'}
            </label>
          </div>

          <div
            key={outputFlashKey}
            className="kr-value-flash mt-1.5 flex min-w-0 items-baseline justify-between gap-2 rounded-xl px-1 -mx-1 sm:gap-3"
          >
            <input
              id="hero-uah-amount"
              type="text"
              inputMode="decimal"
              value={displayUahValue}
              onFocus={() => {
                setFocusedField('uah');
                if (inputMode !== 'uah') {
                  setInputMode('uah');
                  setUahStr(
                    computedUah != null ? String(Math.round(computedUah)) : '40000'
                  );
                }
              }}
              onBlur={() => setFocusedField(null)}
              onChange={(e) => {
                setInputMode('uah');
                setUahStr(sanitizeNumericInput(e.target.value));
              }}
              className="min-w-0 flex-1 bg-transparent font-mono text-2xl font-bold tabular-nums text-kr-accent outline-none sm:text-3xl"
              placeholder="41 500"
            />
            <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-kr-surface px-2.5 py-1.5 font-mono text-xs font-bold text-kr-text shadow-2xs sm:px-3 sm:text-sm">
              <span className="text-kr-accent">₴</span> UAH
            </span>
          </div>

          {/* Savings & Wholesale status pills */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-semibold">
            {activeOffer?.isWholesale && (
              <span className="inline-flex items-center gap-1 rounded-full bg-kr-surface px-2.5 py-1 text-kr-accent shadow-2xs">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                Опт від {activeOffer.minWholesale} {currency}
              </span>
            )}
            {diffVsBank != null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-kr-surface px-2.5 py-1 text-kr-text shadow-2xs">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-kr-accent" />
                Вигідніше банку на +{formatUah(diffVsBank)} ₴
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Smoothly Animated Wholesale Progress Unlock Hint (Zero Layout Jump) */}
      <div
        aria-hidden={!showWholesaleBanner}
        className={`grid transition-[grid-template-rows,opacity,margin] duration-250 ease-out ${
          showWholesaleBanner
            ? 'mt-3 grid-rows-[1fr] opacity-100'
            : 'mt-0 grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          {wholesaleHint && (
            <div className="rounded-xl border border-kr-border bg-kr-surface-muted/60 px-3 py-2.5 sm:px-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-1.5 font-medium text-kr-muted">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-kr-accent" />
                  <span>
                    Оптовий курс{' '}
                    <strong className="font-mono text-kr-text">
                      {formatRate(wholesaleHint.rate)} ₴
                    </strong>{' '}
                    діє від {wholesaleHint.minAmount} {currency}
                  </span>
                </span>
                <button
                  type="button"
                  tabIndex={showWholesaleBanner ? 0 : -1}
                  onClick={() => {
                    setInputMode('fx');
                    setFxStr(String(wholesaleHint.minAmount));
                  }}
                  className="kr-press shrink-0 cursor-pointer rounded-lg bg-kr-surface px-2.5 py-1 font-mono text-[11px] font-bold text-kr-accent shadow-2xs hover:bg-kr-accent hover:text-kr-accent-ink"
                >
                  Обрати {wholesaleHint.minAmount} →
                </button>
              </div>
              {wholesaleProgressPct > 0 && (
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-kr-border/70">
                  <div
                    style={{ width: `${wholesaleProgressPct}%` }}
                    className="h-full rounded-full bg-kr-accent transition-all duration-300"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Top-3 Branches Selector */}
      {topOffers.length > 0 && activeOffer && (
        <div className="mt-4 min-w-0 rounded-2xl border border-kr-border bg-kr-bg/60 p-2.5 sm:p-3">
          <div className="flex flex-wrap items-center justify-between gap-1 px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-kr-muted">
              Топ пропозиції {activeCity.nameLocativeUk}
            </span>
            <span className="font-mono text-[11px] text-kr-muted">
              оберіть касу для розрахунку
            </span>
          </div>

          <div className="mt-2 grid min-w-0 gap-1.5">
            {topOffers.map((offer, idx) => {
              const isChosen =
                offer.branch.slug === activeOffer.branch.slug &&
                offer.rate === activeOffer.rate;
              return (
                <div
                  key={`${offer.branch.slug}-${idx}`}
                  onClick={() => setSelectedOfferIdx(idx)}
                  className={`flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs transition sm:px-3 ${
                    isChosen
                      ? 'border-kr-accent/50 bg-kr-surface shadow-2xs'
                      : 'border-transparent hover:bg-kr-surface/70'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                        idx === 0
                          ? 'bg-kr-accent-soft text-kr-accent'
                          : 'bg-kr-surface-muted text-kr-muted'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <span className="block truncate font-semibold text-kr-text">
                        {offer.branch.networkName}
                      </span>
                      <span className="block truncate text-[11px] text-kr-muted">
                        {offer.branch.addressUk}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <span
                      className={`font-mono text-xs font-bold tabular-nums sm:text-sm ${
                        idx === 0 ? 'text-kr-accent' : 'text-kr-text'
                      }`}
                    >
                      {formatRate(offer.rate)} ₴
                    </span>
                    <Link
                      href={`/${offer.branch.citySlug}/branch/${offer.branch.slug}`}
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-lg border border-kr-border bg-kr-surface px-2 py-1 font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
                    >
                      Каса
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Link
        href={`/${activeCity.slug}/${currency.toLowerCase()}`}
        className="kr-press group mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-kr-primary px-4 py-3.5 text-center text-sm font-semibold text-kr-primary-ink shadow-sm hover:opacity-92 sm:px-5 sm:text-base"
      >
        <span>Усі обмінники {activeCity.nameLocativeUk} на карті</span>
        <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
      </Link>
    </div>
  );
}
