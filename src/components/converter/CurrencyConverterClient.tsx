'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, ArrowRight, Building2, Landmark, MapPin } from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';
import type { BenchmarkDTO, CurrencyDTO } from '@/lib/data/repository';
import { formatRate, formatUah } from '@/lib/utils';

export interface CityRatePreview {
 citySlug: string;
 cityNameUk: string;
 branchCount: number;
 bestBuy: number | null;
 bestSell: number | null;
}

interface CurrencyConverterClientProps {
 currencies: CurrencyDTO[];
 initialCurrency: CurrencyCode;
 benchmarks: BenchmarkDTO[];
 cityRates: Record<CurrencyCode, CityRatePreview[]>;
}

const AMOUNT_PRESETS = [100, 500, 1000, 5000];

export function CurrencyConverterClient({
 currencies,
 initialCurrency,
 benchmarks,
 cityRates,
}: CurrencyConverterClientProps) {
 const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(initialCurrency);
 const [selectedCitySlug, setSelectedCitySlug] = useState<string>('kyiv');
 const [direction, setDirection] = useState<'to_uah' | 'from_uah'>('to_uah');
 const [amountStr, setAmountStr] = useState('1000');

 const activeCurrency =
 currencies.find((c) => c.code === currencyCode) ?? currencies[0];

 const amount = useMemo(() => {
 const parsed = Number(amountStr.replace(',', '.'));
 return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
 }, [amountStr]);

 const nbu = benchmarks.find(
 (b) => b.providerKey === 'nbu' && b.currencyCode === currencyCode
 );
 const pb = benchmarks.find(
 (b) => b.providerKey === 'privatbank' && b.currencyCode === currencyCode
 );
 const mono = benchmarks.find(
 (b) => b.providerKey === 'monobank' && b.currencyCode === currencyCode
 );

 const citiesForCurrency = cityRates[currencyCode] ?? [];
 const activeCity =
 citiesForCurrency.find((c) => c.citySlug === selectedCitySlug) ??
 citiesForCurrency[0] ??
 null;

 const marketBestBuy = activeCity?.bestBuy ?? null;
 const marketBestSell = activeCity?.bestSell ?? null;

 // Якщо конвертуємо ВАЛЮТУ -> UAH, користувач здає валюту (купівля каси); якщо UAH -> ВАЛЮТА, купує валюту (продаж каси)
 const effectiveCashRate =
 direction === 'to_uah' ? marketBestBuy : marketBestSell;
 const effectiveNbuRate = nbu?.buyRate ?? null;
 const effectivePbRate = direction === 'to_uah' ? pb?.buyRate ?? null : pb?.sellRate ?? null;
 const effectiveMonoRate =
 direction === 'to_uah' ? mono?.buyRate ?? null : mono?.sellRate ?? null;

 const convert = (rate: number | null) => {
 if (!rate || rate <= 0 || amount <= 0) return null;
 return direction === 'to_uah' ? amount * rate : amount / rate;
 };

 const cashResult = convert(effectiveCashRate);
 const nbuResult = convert(effectiveNbuRate);
 const pbResult = convert(effectivePbRate);
 const monoResult = convert(effectiveMonoRate);

 const quickTableAmounts = [1, 10, 50, 100, 200, 500, 1000, 5000];

 return (
 <div className="space-y-8">
 {/* Main Interactive Converter Card */}
 <section className="relative overflow-hidden rounded-md border border-kr-border bg-kr-surface p-6 text-kr-text sm:p-8">
 <div
 aria-hidden="true"
 className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-kr-accent/10 blur-3xl"
 />

 <div className="relative space-y-6">
 {/* Currency switcher tabs */}
 <div className="flex flex-wrap items-center justify-between gap-3">
 <div className="flex flex-wrap gap-1.5">
 {currencies.map((c) => {
 const isActive = c.code === currencyCode;
 return (
 <button
 key={c.code}
 type="button"
 onClick={() => setCurrencyCode(c.code as CurrencyCode)}
 className={`cursor-pointer rounded-md px-3.5 py-2 font-mono text-xs font-bold transition sm:text-sm ${
 isActive
 ? 'bg-kr-accent text-kr-accent-ink'
 : 'border border-kr-border bg-kr-surface/6 text-white hover:border-kr-accent'
 }`}
 >
 {c.symbol} {c.code}
 </button>
 );
 })}
 </div>

 <div className="flex flex-wrap items-center gap-2">
 <select
 aria-label="Місто для готівкового курсу"
 value={activeCity?.citySlug ?? 'kyiv'}
 onChange={(e) => setSelectedCitySlug(e.target.value)}
 className="rounded-md border border-kr-border bg-kr-surface px-3 py-2 text-xs font-bold text-white outline-none focus:border-kr-accent"
 >
 {citiesForCurrency.map((c) => (
 <option key={c.citySlug} value={c.citySlug}>
 {c.cityNameUk}
 </option>
 ))}
 </select>

 <button
 type="button"
 onClick={() =>
 setDirection((d) => (d === 'to_uah' ? 'from_uah' : 'to_uah'))
 }
 className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-kr-border bg-kr-surface/8 px-3.5 py-2 text-xs font-bold text-kr-accent transition hover:bg-kr-surface/14"
 >
 <ArrowLeftRight className="h-3.5 w-3.5" />
 {direction === 'to_uah'
 ? `${currencyCode} → UAH`
 : `UAH → ${currencyCode}`}
 </button>
 </div>
 </div>

 {/* Input & Primary Output */}
 <div className="grid gap-4 lg:grid-cols-12">
 <div className="lg:col-span-5">
 <div className="flex items-center justify-between">
 <label className="text-xs font-semibold text-kr-muted">
 {direction === 'to_uah'
 ? `Сума у ${currencyCode}`
 : 'Сума у гривнях (UAH)'}
 </label>
 <div className="flex gap-1">
 {AMOUNT_PRESETS.map((p) => (
 <button
 key={p}
 type="button"
 onClick={() => setAmountStr(String(p))}
 className={`cursor-pointer rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
 amount === p
 ? 'bg-kr-accent text-kr-accent-ink'
 : 'bg-kr-surface/8 text-kr-muted hover:bg-kr-surface/15'
 }`}
 >
 {p}
 </button>
 ))}
 </div>
 </div>
 <input
 type="number"
 min={0}
 step={direction === 'to_uah' ? 100 : 1000}
 value={amountStr}
 onChange={(e) => setAmountStr(e.target.value)}
 className="mt-1.5 w-full rounded-md border border-kr-border bg-kr-surface px-4 py-3.5 font-mono text-2xl font-extrabold tabular-nums text-white outline-none focus:border-kr-accent"
 />
 </div>

 <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
 {/* Best Cash Exchangers */}
 <div className="rounded-md border border-kr-accent/35 bg-kr-surface p-4">
 <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-kr-accent">
 <Building2 className="h-3.5 w-3.5" />
 Кращий курс ({activeCity?.cityNameUk ?? 'Київ'})
 </span>
 <span className="mt-1.5 block font-mono text-2xl font-extrabold tabular-nums text-kr-accent">
 {cashResult != null
 ? direction === 'to_uah'
 ? `${formatUah(cashResult)} ₴`
 : `${cashResult.toFixed(2)} ${activeCurrency.symbol}`
 : '—'}
 </span>
 <span className="mt-1 block font-mono text-xs text-kr-muted">
 {effectiveCashRate
 ? `1 ${currencyCode} = ${formatRate(effectiveCashRate)} ₴`
 : 'Немає даних'}
 </span>
 </div>

 {/* NBU Official */}
 <div className="rounded-md border border-white/12 bg-kr-surface/5 p-4">
 <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-kr-muted">
 <Landmark className="h-3.5 w-3.5" />
 За офіційним курсом НБУ
 </span>
 <span className="mt-1.5 block font-mono text-2xl font-extrabold tabular-nums text-white">
 {nbuResult != null
 ? direction === 'to_uah'
 ? `${formatUah(nbuResult)} ₴`
 : `${nbuResult.toFixed(2)} ${activeCurrency.symbol}`
 : '—'}
 </span>
 <span className="mt-1 block font-mono text-xs text-kr-muted">
 {effectiveNbuRate
 ? `1 ${currencyCode} = ${formatRate(effectiveNbuRate)} ₴`
 : 'Немає даних'}
 </span>
 </div>
 </div>
 </div>

 {/* Bank Benchmarks Comparison Strip */}
 {(pbResult != null || monoResult != null) && (
 <div className="grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-2">
 {pbResult != null && effectivePbRate != null && (
 <div className="flex items-center justify-between rounded-md border border-white/10 bg-kr-surface/5 px-4 py-2.5 text-xs">
 <span className="text-kr-muted">
 ПриватБанк ({formatRate(effectivePbRate)} ₴)
 </span>
 <strong className="font-mono text-sm font-bold text-white">
 {direction === 'to_uah'
 ? `${formatUah(pbResult)} ₴`
 : `${pbResult.toFixed(2)} ${activeCurrency.symbol}`}
 </strong>
 </div>
 )}
 {monoResult != null && effectiveMonoRate != null && (
 <div className="flex items-center justify-between rounded-md border border-white/10 bg-kr-surface/5 px-4 py-2.5 text-xs">
 <span className="text-kr-muted">
 Monobank ({formatRate(effectiveMonoRate)} ₴)
 </span>
 <strong className="font-mono text-sm font-bold text-white">
 {direction === 'to_uah'
 ? `${formatUah(monoResult)} ₴`
 : `${monoResult.toFixed(2)} ${activeCurrency.symbol}`}
 </strong>
 </div>
 )}
 </div>
 )}
 </div>
 </section>

 {/* Where to exchange by city */}
 <section className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-8">
 <div className="flex flex-wrap items-end justify-between gap-3">
 <div>
 <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-kr-accent">
 Порівняння по містах
 </span>
 <h2 className="mt-1 text-xl font-extrabold tracking-tight text-kr-text sm:text-2xl">
 Де вигідніше обміняти {amount > 0 ? amount : 1000}{' '}
 {direction === 'to_uah' ? currencyCode : 'UAH'} сьогодні
 </h2>
 </div>
 <Link
 href="/cities"
 className="text-xs font-bold text-kr-accent underline-offset-4 hover:underline"
 >
 Усі міста →
 </Link>
 </div>

 <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
 {citiesForCurrency.map((c) => {
 const rate = direction === 'to_uah' ? c.bestBuy : c.bestSell;
 const res = convert(rate);
 return (
 <Link
 key={c.citySlug}
 href={`/${c.citySlug}/${currencyCode.toLowerCase()}`}
 className="group flex items-center justify-between rounded-md border border-kr-border bg-kr-bg p-4 transition hover:border-kr-accent hover:bg-kr-surface"
 >
 <div>
 <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-kr-text group-hover:text-kr-accent">
 <MapPin className="h-3.5 w-3.5 text-kr-accent" />
 {c.cityNameUk}
 </span>
 <span className="mt-0.5 block font-mono text-xs text-kr-muted">
 {rate ? `курс ${formatRate(rate)} ₴` : '—'} • {c.branchCount} кас
 </span>
 </div>
 <div className="text-right">
 <span className="block font-mono text-sm font-extrabold tabular-nums text-kr-accent">
 {res != null
 ? direction === 'to_uah'
 ? `${formatUah(res)} ₴`
 : `${res.toFixed(2)} ${activeCurrency.symbol}`
 : '—'}
 </span>
 <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-kr-muted group-hover:text-kr-text">
 Каси <ArrowRight className="h-3 w-3" />
 </span>
 </div>
 </Link>
 );
 })}
 </div>
 </section>

 {/* Quick SEO Reference Table (1, 10, 50, 100, 500, 1000, 5000) */}
 <section className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-8">
 <h2 className="text-xl font-extrabold tracking-tight text-kr-text">
 Таблиця конвертації {currencyCode} у гривню (UAH)
 </h2>
 <p className="mt-1 text-xs text-kr-muted">
 Розрахунок за офіційним курсом НБУ та найкращим готівковим курсом обмінників
 України на сьогодні.
 </p>

 <div className="mt-4 overflow-x-auto">
 <table className="w-full text-left text-xs sm:text-sm">
 <thead className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
 <tr>
 <th className="pb-2.5 pr-4">Сума ({currencyCode})</th>
 <th className="pb-2.5 pr-4">Здати в обміннику</th>
 <th className="pb-2.5 pr-4">Купити в обміннику</th>
 <th className="pb-2.5">Курс НБУ</th>
 </tr>
 </thead>
 <tbody>
 {quickTableAmounts.map((qty) => (
 <tr key={qty} className="border-t border-kr-border">
 <td className="py-2.5 pr-4 font-mono font-bold text-kr-text">
 {qty} {activeCurrency.symbol}
 </td>
 <td className="py-2.5 pr-4 font-mono font-semibold tabular-nums text-kr-text">
 {marketBestBuy ? `${formatUah(qty * marketBestBuy)} ₴` : '—'}
 </td>
 <td className="py-2.5 pr-4 font-mono font-bold tabular-nums text-kr-accent">
 {marketBestSell ? `${formatUah(qty * marketBestSell)} ₴` : '—'}
 </td>
 <td className="py-2.5 font-mono tabular-nums text-kr-muted">
 {effectiveNbuRate ? `${formatUah(qty * effectiveNbuRate)} ₴` : '—'}
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 </section>
 </div>
 );
}
