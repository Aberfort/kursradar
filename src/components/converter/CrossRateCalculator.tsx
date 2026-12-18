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
      <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#0F4C3A]">
              Крос-конвертер готівки
            </p>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#0E1A16]">
              Розрахувати обмін валюти на валюту {city.cityNameLocativeUk}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="cross-city" className="text-xs font-semibold text-[#5A6560]">
              Місто:
            </label>
            <select
              id="cross-city"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="rounded-xl border border-[#D8D5C9] bg-[#F6F5F0] px-3 py-2 text-sm font-bold text-[#0E1A16] outline-none transition focus:border-[#0F4C3A]"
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
            <label htmlFor="cross-amount" className="block text-xs font-semibold text-[#5A6560]">
              Ви віддаєте
            </label>
            <div className="mt-1.5 flex overflow-hidden rounded-2xl border border-[#D8D5C9] bg-[#F6F5F0] focus-within:border-[#0F4C3A]">
              <input
                id="cross-amount"
                type="number"
                min="0"
                step="100"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="w-full bg-transparent px-4 py-3 font-mono text-lg font-extrabold tabular-nums text-[#0E1A16] outline-none"
              />
              <select
                aria-label="Валюта віддачі"
                value={fromCode}
                onChange={(e) => {
                  const next = e.target.value as CurrencyCode;
                  if (next === toCode) setToCode(fromCode);
                  setFromCode(next);
                }}
                className="border-l border-[#D8D5C9] bg-white px-3.5 py-3 font-mono text-sm font-extrabold text-[#0E1A16] outline-none"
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
            className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-[#D8D5C9] bg-[#F6F5F0] text-[#0E1A16] transition hover:border-[#0F4C3A] hover:bg-[#0E1A16] hover:text-[#C8F169]"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <div>
            <span className="block text-xs font-semibold text-[#5A6560]">
              Орієнтовно отримаєте
            </span>
            <div className="mt-1.5 flex overflow-hidden rounded-2xl border border-[#0F4C3A]/30 bg-[#F3F8F5]">
              <div className="flex-1 px-4 py-3 font-mono text-lg font-extrabold tabular-nums text-[#0F4C3A]">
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
                className="border-l border-[#0F4C3A]/20 bg-white px-3.5 py-3 font-mono text-sm font-extrabold text-[#0E1A16] outline-none"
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
              className={`rounded-xl px-3 py-1 font-mono text-xs font-bold tabular-nums transition ${
                amount === preset
                  ? 'bg-[#0E1A16] text-[#C8F169]'
                  : 'border border-[#E4E2D9] bg-[#F6F5F0] text-[#5A6560] hover:border-[#0E1A16]'
              }`}
            >
              {preset.toLocaleString('uk-UA')} {fromCode}
            </button>
          ))}
        </div>

        {calc ? (
          <div className="mt-6 grid gap-4 rounded-2xl bg-[#0E1A16] p-5 text-[#F6F5F0] md:grid-cols-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#9BA8A2]">
                Готівковий крос-курс
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-[#C8F169]">
                1 {fromCode} = {calc.cashCross.toFixed(4)} {toCode}
              </p>
              <p className="mt-1 text-xs text-[#9BA8A2]">
                Проміжна сума:{' '}
                <span className="font-mono tabular-nums text-white">
                  {Math.round(calc.uahIntermediate).toLocaleString('uk-UA')} ₴
                </span>
              </p>
            </div>

            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#9BA8A2]">
                Офіційний крос НБУ
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-white">
                {calc.nbuCross ? `1 ${fromCode} = ${calc.nbuCross.toFixed(4)} ${toCode}` : '—'}
              </p>
              {calc.diffPct !== null && (
                <p className="mt-1 text-xs text-[#9BA8A2]">
                  Відхилення від НБУ:{' '}
                  <span className="font-mono font-bold tabular-nums text-[#C8F169]">
                    {calc.diffPct >= 0 ? '+' : ''}
                    {calc.diffPct.toFixed(2)}%
                  </span>
                </p>
              )}
            </div>

            <div className="space-y-1.5 text-xs">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#9BA8A2]">
                Найкраща зв’язка кас
              </p>
              <p className="text-[#E6ECE9]">
                Здати {fromCode} по{' '}
                <strong className="font-mono tabular-nums text-[#C8F169]">
                  {calc.fromData.bestBuy.toFixed(2)} ₴
                </strong>{' '}
                —{' '}
                <Link
                  href={`/network/${calc.fromData.bestBuyNetworkSlug}`}
                  className="underline decoration-[#C8F169]/50 underline-offset-2 hover:text-[#C8F169]"
                >
                  {calc.fromData.bestBuyNetwork}
                </Link>
              </p>
              <p className="text-[#E6ECE9]">
                Купити {toCode} по{' '}
                <strong className="font-mono tabular-nums text-[#C8F169]">
                  {calc.toData.bestSell.toFixed(2)} ₴
                </strong>{' '}
                —{' '}
                <Link
                  href={`/network/${calc.toData.bestSellNetworkSlug}`}
                  className="underline decoration-[#C8F169]/50 underline-offset-2 hover:text-[#C8F169]"
                >
                  {calc.toData.bestSellNetwork}
                </Link>
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-5 rounded-2xl border border-[#E4E2D9] bg-[#F6F5F0] p-4 text-sm text-[#5A6560]">
            Для обраної пари валют {city.cityNameLocativeUk} наразі недостатньо касових котирувань.
            Оберіть іншу валюту або місто.
          </p>
        )}

        <p className="mt-4 text-xs leading-relaxed text-[#5A6560]">
          Розрахунок відображає орієнтовний крос-курс через подвійний обмін за актуальними касовими
          курсами в обраному місті. Частина обмінників пропонує прямий крос-обмін (EUR/USD, EUR/PLN)
          зі зменшеним спредом — уточнюйте умови безпосередньо в касі.
        </p>
      </section>

      {/* Popular Cross-Rates Table for Selected City */}
      <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-[#0F4C3A]" />
            <h2 className="text-lg font-extrabold tracking-tight text-[#0E1A16]">
              Таблиця крос-курсів {city.cityNameLocativeUk} сьогодні
            </h2>
          </div>
          <Link
            href={`/${city.citySlug}/usd`}
            className="text-xs font-bold text-[#0F4C3A] underline-offset-4 hover:underline"
          >
            Усі обмінники {city.cityNameLocativeUk} →
          </Link>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E4E2D9] font-mono text-[11px] uppercase tracking-wider text-[#5A6560]">
                <th className="py-3 pr-4">Пара</th>
                <th className="px-4 py-3">Готівковий крос</th>
                <th className="px-4 py-3">Крос НБУ</th>
                <th className="px-4 py-3">За 1 000 одиниць</th>
                <th className="py-3 pl-4 text-right">Дія</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4]">
              {CROSS_PAIRS.map((pair) => {
                const f = city.rates[pair.from];
                const t = city.rates[pair.to];
                const cash = f && t && t.bestSell > 0 ? f.bestBuy / t.bestSell : null;
                const nf = nbuRates[pair.from];
                const nt = nbuRates[pair.to];
                const nbu = nf && nt && nt > 0 ? nf / nt : null;

                return (
                  <tr key={pair.label} className="transition hover:bg-[#F6F5F0]/70">
                    <td className="py-3.5 pr-4">
                      <span className="font-mono font-extrabold text-[#0E1A16]">{pair.label}</span>
                      <span className="block text-xs text-[#5A6560]">{pair.desc}</span>
                    </td>
                    <td className="px-4 py-3.5 font-mono font-extrabold tabular-nums text-[#0F4C3A]">
                      {cash ? cash.toFixed(4) : '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-[#5A6560]">
                      {nbu ? nbu.toFixed(4) : '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold tabular-nums text-[#0E1A16]">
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
                        className="rounded-xl border border-[#D8D5C9] bg-[#F6F5F0] px-3 py-1.5 text-xs font-bold text-[#0E1A16] transition hover:border-[#0F4C3A] hover:bg-[#0E1A16] hover:text-[#C8F169]"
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
      <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1A16]">
          <Building2 className="h-4 w-4 text-[#0F4C3A]" />
          Живі таблиці обмінників по містах
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {cities.slice(0, 10).map((c) => (
            <Link
              key={c.citySlug}
              href={`/${c.citySlug}/eur`}
              className="rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3 py-1.5 text-xs font-semibold text-[#0E1A16] transition hover:border-[#0F4C3A] hover:text-[#0F4C3A]"
            >
              EUR {c.cityNameLocativeUk}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
