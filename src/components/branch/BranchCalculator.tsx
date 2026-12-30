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
 <div className="kr-card rounded-2xl p-5 text-kr-text sm:p-6">
 <div className="flex flex-wrap items-center justify-between gap-3">
 <div className="flex items-center gap-2.5">
 <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-kr-accent-soft text-kr-accent">
 <Calculator className="h-4 w-4" />
 </span>
 <h2 className="text-base font-bold text-kr-text">
 Калькулятор цього відділення
 </h2>
 </div>

 <div className="inline-flex rounded-xl bg-kr-surface-muted p-1">
 <button
 type="button"
 onClick={() => setOperation('buy')}
 className={`kr-press cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
 operation === 'buy'
 ? 'bg-kr-surface text-kr-text shadow-2xs'
 : 'text-kr-muted hover:text-kr-text'
 }`}
 >
 Купити валюту
 </button>
 <button
 type="button"
 onClick={() => setOperation('sell')}
 className={`kr-press cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
 operation === 'sell'
 ? 'bg-kr-surface text-kr-text shadow-2xs'
 : 'text-kr-muted hover:text-kr-text'
 }`}
 >
 Продати валюту
 </button>
 </div>
 </div>

 <div className="mt-5 grid gap-3.5 sm:grid-cols-12">
 <div className="sm:col-span-4">
 <label className="block text-xs font-medium text-kr-muted">Валюта</label>
 <select
 value={currency}
 onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
 className="mt-1.5 w-full rounded-xl border border-kr-border bg-kr-bg px-3.5 py-2.5 font-mono text-sm font-bold text-kr-text outline-none transition focus:border-kr-accent"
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
 <label className="text-xs font-medium text-kr-muted">Сума</label>
 <div className="flex gap-1">
 {PRESETS.map((p) => (
 <button
 key={p}
 type="button"
 onClick={() => setAmountStr(String(p))}
 className={`kr-press cursor-pointer rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
 amount === p
 ? 'bg-kr-primary text-kr-primary-ink'
 : 'bg-kr-surface-muted text-kr-muted hover:text-kr-text'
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
 className="mt-1.5 w-full rounded-xl border border-kr-border bg-kr-bg px-3.5 py-2.5 font-mono text-base font-bold tabular-nums text-kr-text outline-none transition focus:border-kr-accent"
 />
 </div>

 <div className="flex flex-col justify-center rounded-xl border border-kr-accent/35 bg-kr-accent-soft px-4 py-3 sm:col-span-4">
 <span className="text-xs font-medium text-kr-muted">
 {operation === 'buy' ? 'До сплати' : 'Отримаєте'} • курс {formatRate(unitRate)} ₴
 </span>
 <span className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-kr-accent">
 {formatUah(totalUah)} ₴
 </span>
 {isWholesale && (
 <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-kr-accent">
 <Sparkles className="h-3.5 w-3.5" />
 Опт від {activeRate.wholesaleMinAmount} {currency}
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
 <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-kr-border pt-4">
 <p className="max-w-md text-xs leading-relaxed text-kr-muted">
 Перед візитом уточніть наявність готівки та остаточний курс безпосередньо у
 відділенні.
 </p>
 <div className="flex flex-wrap items-center gap-2">
 {phone && (
 <a
 href={`tel:${phone}`}
 className="kr-press inline-flex items-center gap-2 rounded-xl bg-kr-primary px-4 py-2 text-xs font-semibold text-kr-primary-ink hover:opacity-90"
 >
 <PhoneCall className="h-3.5 w-3.5" />
 Зателефонувати в касу
 </a>
 )}
 <a
 href="https://t.me/kursradar_ua_bot"
 target="_blank"
 rel="noopener noreferrer"
 className="kr-press inline-flex items-center gap-2 rounded-xl border border-kr-border bg-kr-bg px-3.5 py-2 text-xs font-semibold text-kr-text hover:border-kr-accent hover:text-kr-accent"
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
