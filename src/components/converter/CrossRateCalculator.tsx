'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, Building2, Scale } from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';

export interface CityCurrencyBest {
 currencyCode: CurrencyCode;
 bestBuy: number;
 bestBuyNetwork: string;
 bestBuyNetworkSlug: string;
 bestSell: number;
 bestSellNetwork: string;
 bestSellNetworkSlug: string;
}

export interface CityCrossRatesBundle {
 citySlug: string;
 cityNameUk: string;
 cityNameLocativeUk: string;
 rates: Partial<Record<CurrencyCode, CityCurrencyBest>>;
}

interface CrossRateCalculatorProps {
 cities: CityCrossRatesBundle[];
 nbuRates: Partial<Record<CurrencyCode, number>>;
}

const CROSS_PAIRS: Array<{
 from: CurrencyCode;
 to: CurrencyCode;
 label: string;
 desc: string;
}> = [
 { from: 'EUR', to: 'USD', label: 'EUR → USD', desc: 'Обмін євро на долари США' },
 { from: 'USD', to: 'EUR', label: 'USD → EUR', desc: 'Обмін доларів США на євро' },
 { from: 'EUR', to: 'PLN', label: 'EUR → PLN', desc: 'Обмін євро на польські злоті' },
 { from: 'USD', to: 'PLN', label: 'USD → PLN', desc: 'Обмін доларів на польські злоті' },
 { from: 'GBP', to: 'USD', label: 'GBP → USD', desc: 'Обмін британських фунтів на долари' },
 { from: 'GBP', to: 'EUR', label: 'GBP → EUR', desc: 'Обмін британських фунтів на євро' },
];

const ALL_CODES: CurrencyCode[] = ['EUR', 'USD', 'PLN', 'GBP', 'CHF'];

export function CrossRateCalculator({ cities, nbuRates }: CrossRateCalculatorProps) {
 const defaultCity = cities.find((c) => c.citySlug === 'kyiv')?.citySlug ?? cities[0]?.citySlug ?? 'kyiv';
 const [selectedCity, setSelectedCity] = useState(defaultCity);
 const [fromCode, setFromCode] = useState<CurrencyCode>('EUR');
 const [toCode, setToCode] = useState<CurrencyCode>('USD');
 const [amountStr, setAmountStr] = useState('1000');

 const city = useMemo(
 () => cities.find((c) => c.citySlug === selectedCity) ?? cities[0],
 [cities, selectedCity]
 );

 const amount = Math.max(0, Number(amountStr.replace(',', '.')) || 0);

 const calc = useMemo(() => {
 if (!city || fromCode === toCode) return null;
 const fromData = city.rates[fromCode];
 const toData = city.rates[toCode];
 if (!fromData || !toData || toData.bestSell <= 0) return null;

 // 1 FROM -> продаємо обміннику за bestBuy грн -> купуємо TO за bestSell грн
 const cashCross = fromData.bestBuy / toData.bestSell;
 const cashOutput = amount * cashCross;
 const uahIntermediate = amount * fromData.bestBuy;

 const nbuFrom = nbuRates[fromCode];
 const nbuTo = nbuRates[toCode];
 const nbuCross = nbuFrom && nbuTo && nbuTo > 0 ? nbuFrom / nbuTo : null;
 const nbuOutput = nbuCross ? amount * nbuCross : null;
 const diffPct = nbuCross ? ((cashCross - nbuCross) / nbuCross) * 100 : null;

 return {
 cashCross,
 cashOutput,
 uahIntermediate,
 nbuCross,
 nbuOutput,
 diffPct,
 fromData,
 toData,
 };
 }, [city, fromCode, toCode, amount, nbuRates]);

 const handleSwap = () => {
 setFromCode(toCode);
 setToCode(fromCode);
 };

 if (!city) return null;

 return (
 <div className="space-y-8">
 {/* Interactive Cross-Converter Card */}
 <section className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-8">
 <div className="flex flex-wrap items-center justify-between gap-3">
 <div>
 <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-kr-accent">
 Крос-конвертер готівки
 </p>
 <h2 className="mt-1 text-xl font-extrabold tracking-tight text-kr-text">
 Розрахувати обмін валюти на валюту {city.cityNameLocativeUk}
 </h2>
 </div>

 <div className="flex items-center gap-2">
 <label htmlFor="cross-city" className="text-xs font-semibold text-kr-muted">
 Місто:
 </label>
 <select
 id="cross-city"
 value={selectedCity}
 onChange={(e) => setSelectedCity(e.target.value)}
 className="rounded-md border border-kr-border bg-kr-bg px-3 py-2 text-sm font-bold text-kr-text outline-none transition focus:border-kr-accent"
 >
 {cities.map((c) => (
 <option key={c.citySlug} value={c.citySlug}>
 {c.cityNameUk}
 </option>
 ))}
 </select>
 </div>
 </div>

 <div className="mt-6 grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-end">
 <div>
 <label htmlFor="cross-amount" className="block text-xs font-semibold text-kr-muted">
 Ви віддаєте
 </label>
 <div className="mt-1.5 flex overflow-hidden rounded-md border border-kr-border bg-kr-bg focus-within:border-kr-accent">
 <input
 id="cross-amount"
 type="number"
 min="0"
 step="100"
 value={amountStr}
 onChange={(e) => setAmountStr(e.target.value)}
 className="w-full bg-transparent px-4 py-3 font-mono text-lg font-extrabold tabular-nums text-kr-text outline-none"
 />
 <select
 aria-label="Валюта віддачі"
 value={fromCode}
 onChange={(e) => {
 const next = e.target.value as CurrencyCode;
 if (next === toCode) setToCode(fromCode);
 setFromCode(next);
 }}
 className="border-l border-kr-border bg-kr-surface px-3.5 py-3 font-mono text-sm font-extrabold text-kr-text outline-none"
 >
 {ALL_CODES.map((code) => (
 <option key={code} value={code}>
 {code}
 </option>
 ))}
 </select>
 </div>
 </div>

 <button
 type="button"
 onClick={handleSwap}
 aria-label="Поміняти валюти місцями"
 className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-kr-border bg-kr-bg text-kr-text transition hover:border-kr-accent hover:bg-kr-accent hover:text-kr-accent-ink"
 >
 <ArrowLeftRight className="h-4 w-4" />
 </button>

 <div>
 <span className="block text-xs font-semibold text-kr-muted">
 Орієнтовно отримаєте
 </span>
 <div className="mt-1.5 flex overflow-hidden rounded-md border border-kr-accent/40 bg-kr-surface">
 <div className="flex-1 px-4 py-3 font-mono text-lg font-extrabold tabular-nums text-kr-accent">
 {calc
 ? calc.cashOutput.toLocaleString('uk-UA', {
 minimumFractionDigits: 2,
 maximumFractionDigits: 2,
 })
 : '—'}
 </div>
 <select
 aria-label="Валюта отримання"
 value={toCode}
 onChange={(e) => {
 const next = e.target.value as CurrencyCode;
 if (next === fromCode) setFromCode(toCode);
 setToCode(next);
 }}
 className="border-l border-kr-accent/30 bg-kr-surface px-3.5 py-3 font-mono text-sm font-extrabold text-kr-text outline-none"
 >
 {ALL_CODES.map((code) => (
 <option key={code} value={code}>
 {code}
 </option>
 ))}
 </select>
 </div>
 </div>
 </div>

 {/* Quick presets */}
 <div className="mt-4 flex flex-wrap gap-2">
 {[500, 1000, 2000, 5000].map((preset) => (
 <button
 key={preset}
 type="button"
 onClick={() => setAmountStr(String(preset))}
 className={`rounded-md px-3 py-1 font-mono text-xs font-bold tabular-nums transition ${
 amount === preset
 ? 'bg-kr-accent text-kr-accent-ink'
 : 'border border-kr-border bg-kr-bg text-kr-muted hover:border-kr-accent'
 }`}
 >
 {preset.toLocaleString('uk-UA')} {fromCode}
 </button>
 ))}
 </div>

 {calc ? (
 <div className="mt-6 grid gap-4 rounded-2xl border border-kr-border bg-kr-bg p-5 text-kr-text md:grid-cols-3">
 <div>
 <p className="text-xs font-semibold uppercase tracking-wider text-kr-muted">
 Готівковий крос-курс
 </p>
 <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-kr-accent">
 1 {fromCode} = {calc.cashCross.toFixed(4)} {toCode}
 </p>
 <p className="mt-1 text-xs text-kr-muted">
 Проміжна сума:{' '}
 <span className="font-mono font-semibold tabular-nums text-kr-text">
 {Math.round(calc.uahIntermediate).toLocaleString('uk-UA')} ₴
 </span>
 </p>
 </div>

 <div>
 <p className="text-xs font-semibold uppercase tracking-wider text-kr-muted">
 Офіційний крос НБУ
 </p>
 <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-kr-text">
 {calc.nbuCross ? `1 ${fromCode} = ${calc.nbuCross.toFixed(4)} ${toCode}` : '—'}
 </p>
 {calc.diffPct !== null && (
 <p className="mt-1 text-xs text-kr-muted">
 Відхилення від НБУ:{' '}
 <span className="font-mono font-bold tabular-nums text-kr-accent">
 {calc.diffPct >= 0 ? '+' : ''}
 {calc.diffPct.toFixed(2)}%
 </span>
 </p>
 )}
 </div>

 <div className="space-y-1.5 text-xs">
 <p className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
 Найкраща зв’язка кас
 </p>
 <p className="text-kr-text">
 Здати {fromCode} по{' '}
 <strong className="font-mono tabular-nums text-kr-accent">
 {calc.fromData.bestBuy.toFixed(2)} ₴
 </strong>{' '}
 —{' '}
 <Link
 href={`/network/${calc.fromData.bestBuyNetworkSlug}`}
 className="underline decoration-kr-accent/50 underline-offset-2 hover:text-kr-accent"
 >
 {calc.fromData.bestBuyNetwork}
 </Link>
 </p>
 <p className="text-kr-text">
 Купити {toCode} по{' '}
 <strong className="font-mono tabular-nums text-kr-accent">
 {calc.toData.bestSell.toFixed(2)} ₴
 </strong>{' '}
 —{' '}
 <Link
 href={`/network/${calc.toData.bestSellNetworkSlug}`}
 className="underline decoration-kr-accent/50 underline-offset-2 hover:text-kr-accent"
 >
 {calc.toData.bestSellNetwork}
 </Link>
 </p>
 </div>
 </div>
 ) : (
 <p className="mt-5 rounded-md border border-kr-border bg-kr-bg p-4 text-sm text-kr-muted">
 Для обраної пари валют {city.cityNameLocativeUk} наразі недостатньо касових котирувань.
 Оберіть іншу валюту або місто.
 </p>
 )}

 <p className="mt-4 text-xs leading-relaxed text-kr-muted">
 Розрахунок відображає орієнтовний крос-курс через подвійний обмін за актуальними касовими
 курсами в обраному місті. Частина обмінників пропонує прямий крос-обмін (EUR/USD, EUR/PLN)
 зі зменшеним спредом — уточнюйте умови безпосередньо в касі.
 </p>
 </section>

 {/* Popular Cross-Rates Table for Selected City */}
 <section className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-8">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div className="flex items-center gap-2">
 <Scale className="h-5 w-5 text-kr-accent" />
 <h2 className="text-lg font-extrabold tracking-tight text-kr-text">
 Таблиця крос-курсів {city.cityNameLocativeUk} сьогодні
 </h2>
 </div>
 <Link
 href={`/${city.citySlug}/usd`}
 className="text-xs font-bold text-kr-accent underline-offset-4 hover:underline"
 >
 Усі обмінники {city.cityNameLocativeUk} →
 </Link>
 </div>

 <div className="mt-5 overflow-x-auto">
 <table className="w-full min-w-[560px] text-left text-sm">
 <thead>
 <tr className="border-b border-kr-border font-mono text-[11px] uppercase tracking-wider text-kr-muted">
 <th className="py-3 pr-4">Пара</th>
 <th className="px-4 py-3">Готівковий крос</th>
 <th className="px-4 py-3">Крос НБУ</th>
 <th className="px-4 py-3">За 1 000 одиниць</th>
 <th className="py-3 pl-4 text-right">Дія</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-kr-border">
 {CROSS_PAIRS.map((pair) => {
 const f = city.rates[pair.from];
 const t = city.rates[pair.to];
 const cash = f && t && t.bestSell > 0 ? f.bestBuy / t.bestSell : null;
 const nf = nbuRates[pair.from];
 const nt = nbuRates[pair.to];
 const nbu = nf && nt && nt > 0 ? nf / nt : null;

 return (
 <tr key={pair.label} className="transition hover:bg-kr-surface">
 <td className="py-3.5 pr-4">
 <span className="font-mono font-extrabold text-kr-text">{pair.label}</span>
 <span className="block text-xs text-kr-muted">{pair.desc}</span>
 </td>
 <td className="px-4 py-3.5 font-mono font-extrabold tabular-nums text-kr-accent">
 {cash ? cash.toFixed(4) : '—'}
 </td>
 <td className="px-4 py-3.5 font-mono tabular-nums text-kr-muted">
 {nbu ? nbu.toFixed(4) : '—'}
 </td>
 <td className="px-4 py-3.5 font-mono font-bold tabular-nums text-kr-text">
 {cash
 ? `${(cash * 1000).toLocaleString('uk-UA', {
 minimumFractionDigits: 2,
 maximumFractionDigits: 2,
 })} ${pair.to}`
 : '—'}
 </td>
 <td className="py-3.5 pl-4 text-right">
 <button
 type="button"
 onClick={() => {
 setFromCode(pair.from);
 setToCode(pair.to);
 }}
 className="rounded-md border border-kr-border bg-kr-bg px-3 py-1.5 text-xs font-bold text-kr-text transition hover:border-kr-accent hover:bg-kr-accent hover:text-kr-accent-ink"
 >
 Порахувати
 </button>
 </td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 </section>

 {/* City quick links */}
 <section className="rounded-md border border-kr-border bg-kr-surface p-6">
 <div className="flex items-center gap-2 text-sm font-extrabold text-kr-text">
 <Building2 className="h-4 w-4 text-kr-accent" />
 Живі таблиці обмінників по містах
 </div>
 <div className="mt-4 flex flex-wrap gap-2">
 {cities.slice(0, 10).map((c) => (
 <Link
 key={c.citySlug}
 href={`/${c.citySlug}/eur`}
 className="rounded-md border border-kr-border bg-kr-bg px-3 py-1.5 text-xs font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
 >
 EUR {c.cityNameLocativeUk}
 </Link>
 ))}
 </div>
 </section>
 </div>
 );
}
