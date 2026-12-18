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
 <div className="rounded-md border border-kr-border bg-kr-surface p-5 text-kr-text sm:p-6">
 <div className="flex flex-wrap items-center justify-between gap-3">
 <div className="flex items-center gap-2">
 <Calculator className="h-4 w-4 text-kr-accent" />
 <h2 className="text-base font-extrabold text-white">
 Калькулятор цього відділення
 </h2>
 </div>

 <div className="inline-flex rounded-md bg-kr-surface/8 p-1">
 <button
 type="button"
 onClick={() => setOperation('buy')}
 className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold transition ${
 operation === 'buy'
 ? 'bg-kr-accent text-kr-accent-ink'
 : 'text-kr-muted hover:text-white'
 }`}
 >
 Купити валюту
 </button>
 <button
 type="button"
 onClick={() => setOperation('sell')}
 className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold transition ${
 operation === 'sell'
 ? 'bg-kr-accent text-kr-accent-ink'
 : 'text-kr-muted hover:text-white'
 }`}
 >
 Продати валюту
 </button>
 </div>
 </div>

 <div className="mt-4 grid gap-3 sm:grid-cols-12">
 <div className="sm:col-span-4">
 <label className="block text-[11px] font-medium text-kr-muted">Валюта</label>
 <select
 value={currency}
 onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
 className="mt-1 w-full rounded-md border border-kr-border bg-kr-surface px-3 py-2.5 font-mono text-sm font-bold text-white outline-none focus:border-kr-accent"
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
 <label className="text-[11px] font-medium text-kr-muted">Сума</label>
 <div className="flex gap-1">
 {PRESETS.map((p) => (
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
 step={100}
 value={amountStr}
 onChange={(e) => setAmountStr(e.target.value)}
 className="mt-1 w-full rounded-md border border-kr-border bg-kr-surface px-3.5 py-2.5 font-mono text-sm font-bold tabular-nums text-white outline-none focus:border-kr-accent"
 />
 </div>

 <div className="flex flex-col justify-center rounded-md border border-kr-accent/35 bg-kr-surface px-4 py-2.5 sm:col-span-4">
 <span className="text-[10px] font-semibold uppercase tracking-wider text-kr-muted">
 {operation === 'buy' ? 'До сплати' : 'Отримаєте'} • курс {formatRate(unitRate)} ₴
 </span>
 <span className="mt-0.5 font-mono text-xl font-extrabold tabular-nums text-kr-accent">
 {formatUah(totalUah)} ₴
 </span>
 {isWholesale && (
 <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-kr-accent">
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
 <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-kr-border pt-4">
 <p className="max-w-md text-xs leading-relaxed text-kr-muted">
 Перед візитом уточніть наявність готівки та остаточний курс безпосередньо у
 відділенні.
 </p>
 <div className="flex flex-wrap items-center gap-2">
 {phone && (
 <a
 href={`tel:${phone}`}
 className="inline-flex items-center gap-2 rounded-md bg-kr-accent px-4 py-2 text-xs font-bold text-kr-accent-ink transition hover:opacity-90"
 >
 <PhoneCall className="h-3.5 w-3.5" />
 Зателефонувати в касу
 </a>
 )}
 <a
 href="https://t.me/kursradar_ua_bot"
 target="_blank"
 rel="noopener noreferrer"
 className="inline-flex items-center gap-2 rounded-md border border-kr-border bg-kr-surface/8 px-3.5 py-2 text-xs font-bold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
 >
 <BellRing className="h-3.5 w-3.5 text-kr-accent" />
 Алерт у Telegram
 </a>
 </div>
 </div>
 )}
 </div>
 );
}
