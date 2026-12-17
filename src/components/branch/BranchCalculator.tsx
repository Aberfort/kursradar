'use client';

import { useMemo, useState } from 'react';
import { BellRing, Calculator, PhoneCall, Sparkles } from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';
import type { RateDTO } from '@/lib/data/repository';
import { formatRate, formatUah } from '@/lib/utils';
import { BookingPanel } from './BookingPanel';

interface BranchCalculatorProps {
  rates: RateDTO[];
  branchId?: number;
  phone?: string | null;
  isPartner?: boolean;
}

const PRESETS = [100, 500, 1000, 3000];

export function BranchCalculator({
  rates,
  branchId,
  phone,
  isPartner = false,
}: BranchCalculatorProps) {
  const [currency, setCurrency] = useState<CurrencyCode>(
    rates[0]?.currencyCode ?? 'USD'
  );
  const [operation, setOperation] = useState<'buy' | 'sell'>('buy');
  const [amountStr, setAmountStr] = useState('100');

  const amount = useMemo(() => {
    const n = Number(amountStr.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amountStr]);

  const activeRate = rates.find((r) => r.currencyCode === currency) ?? rates[0];

  if (!activeRate) return null;

  const isWholesale =
    activeRate.wholesaleBuyRate != null &&
    activeRate.wholesaleSellRate != null &&
    amount >= (activeRate.wholesaleMinAmount || 1000);

  const unitRate =
    operation === 'buy'
      ? isWholesale && activeRate.wholesaleSellRate != null
        ? activeRate.wholesaleSellRate
        : activeRate.sellRate
      : isWholesale && activeRate.wholesaleBuyRate != null
        ? activeRate.wholesaleBuyRate
        : activeRate.buyRate;

  const totalUah = amount * unitRate;

  return (
    <div className="rounded-3xl border border-[#1E332B] bg-[#0E1A16] p-5 text-[#F6F5F0] shadow-lg sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-[#C8F169]" />
          <h2 className="text-base font-extrabold text-white">
            Калькулятор цього відділення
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
            Купити валюту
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
            Продати валюту
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-12">
        <div className="sm:col-span-4">
          <label className="block text-[11px] font-medium text-[#9BA8A2]">Валюта</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="mt-1 w-full rounded-xl border border-white/12 bg-[#13231E] px-3 py-2.5 font-mono text-sm font-bold text-white outline-none focus:border-[#C8F169]"
          >
            {rates.map((r) => (
              <option key={r.currencyCode} value={r.currencyCode}>
                {r.currencyCode} ({formatRate(r.buyRate)} / {formatRate(r.sellRate)})
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-4">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-medium text-[#9BA8A2]">Сума</label>
            <div className="flex gap-1">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setAmountStr(String(p))}
                  className={`cursor-pointer rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    amount === p
                      ? 'bg-[#C8F169] text-[#0E1A16]'
                      : 'bg-white/8 text-[#C9D2CE] hover:bg-white/15'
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
            step={100}
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/12 bg-[#13231E] px-3.5 py-2.5 font-mono text-sm font-bold tabular-nums text-white outline-none focus:border-[#C8F169]"
          />
        </div>

        <div className="flex flex-col justify-center rounded-xl border border-[#C8F169]/25 bg-[#13231E] px-4 py-2.5 sm:col-span-4">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9BA8A2]">
            {operation === 'buy' ? 'До сплати' : 'Отримаєте'} • курс {formatRate(unitRate)} ₴
          </span>
          <span className="mt-0.5 font-mono text-xl font-extrabold tabular-nums text-[#C8F169]">
            {formatUah(totalUah)} ₴
          </span>
          {isWholesale && (
            <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#C8F169]">
              <Sparkles className="h-3 w-3" />
              Застосовано опт від {activeRate.wholesaleMinAmount} {currency}
            </span>
          )}
        </div>
      </div>

      {branchId != null && isPartner ? (
        <BookingPanel
          branchId={branchId}
          currencyCode={currency}
          operation={operation}
          amount={amount}
          unitRate={unitRate}
          totalUah={totalUah}
          phone={phone}
        />
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <p className="max-w-md text-xs leading-relaxed text-[#9BA8A2]">
            Перед візитом уточніть наявність готівки та остаточний курс безпосередньо у
            відділенні.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {phone && (
              <a
                href={`tel:${phone}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#C8F169] px-4 py-2 text-xs font-extrabold text-[#0E1A16] transition hover:bg-[#d8fa88]"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                Зателефонувати в касу
              </a>
            )}
            <a
              href="https://t.me/kursradar_ua_bot"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/8 px-3.5 py-2 text-xs font-bold text-[#F6F5F0] transition hover:border-[#C8F169] hover:text-[#C8F169]"
            >
              <BellRing className="h-3.5 w-3.5 text-[#C8F169]" />
              Алерт у Telegram
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
