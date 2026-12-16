import Link from 'next/link';
import { Activity, ArrowRight, Building2, Landmark, Sparkles } from 'lucide-react';
import type { BenchmarkDTO } from '@/lib/data/repository';
import type { CityMarketSummary } from '@/lib/data/city-summaries';
import { formatRate, formatUah } from '@/lib/utils';

interface MarketAdvantageBarProps {
  benchmarks: BenchmarkDTO[];
  summaries: CityMarketSummary[];
}

export function MarketAdvantageBar({ benchmarks, summaries }: MarketAdvantageBarProps) {
  const nbuUsd = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'USD');
  const pbUsd = benchmarks.find(
    (b) => b.providerKey === 'privatbank' && b.currencyCode === 'USD'
  );
  const monoUsd = benchmarks.find(
    (b) => b.providerKey === 'monobank' && b.currencyCode === 'USD'
  );

  const validSells = summaries
    .map((s) => s.bestUsdSell)
    .filter((v): v is number => v != null);
  const validBuys = summaries
    .map((s) => s.bestUsdBuy)
    .filter((v): v is number => v != null);

  const bestCashSell = validSells.length ? Math.min(...validSells) : null;
  const bestCashBuy = validBuys.length ? Math.max(...validBuys) : null;
  const spread =
    bestCashBuy != null && bestCashSell != null
      ? Math.max(0, bestCashSell - bestCashBuy)
      : null;

  const bankRefSell = pbUsd?.sellRate ?? monoUsd?.sellRate ?? null;
  const savingsPer1000 =
    bankRefSell != null && bestCashSell != null && bankRefSell > bestCashSell
      ? (bankRefSell - bestCashSell) * 1000
      : null;

  const mood =
    spread == null
      ? { label: 'Моніторинг активний', tone: 'text-[#C8F169]' }
      : spread <= 0.25
        ? { label: 'Спокійний ринок', tone: 'text-[#C8F169]' }
        : spread <= 0.5
          ? { label: 'Помірна волатильність', tone: 'text-amber-300' }
          : { label: 'Підвищений попит', tone: 'text-rose-300' };

  return (
    <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
            Барометр ринку USD
          </span>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#0E1A16] sm:text-2xl">
            Обмінники vs Банки сьогодні
          </h2>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-[#0E1A16] px-3.5 py-1.5 text-xs font-bold text-[#F6F5F0]">
          <Activity className="h-3.5 w-3.5 text-[#C8F169]" />
          <span className={mood.tone}>{mood.label}</span>
          {spread != null && (
            <span className="font-mono text-[11px] text-[#9BA8A2]">
              • спред {spread.toFixed(2)} ₴
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#0F4C3A]/20 bg-[#0F4C3A]/6 p-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0F4C3A]">
            <Building2 className="h-3.5 w-3.5" />
            Кращий обмінник
          </span>
          <p className="mt-1.5 font-mono text-xl font-extrabold tabular-nums text-[#0F4C3A]">
            {bestCashBuy ? formatRate(bestCashBuy) : '—'} /{' '}
            {bestCashSell ? formatRate(bestCashSell) : '—'} ₴
          </p>
          {savingsPer1000 != null && (
            <span className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#0F4C3A]">
              <Sparkles className="h-3 w-3" />
              Вигода до {formatUah(savingsPer1000)} ₴ на $1000
            </span>
          )}
        </div>

        <div className="rounded-2xl border border-[#EFECE3] bg-[#F6F5F0] p-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5A6560]">
            <Landmark className="h-3.5 w-3.5" />
            Офіційний НБУ
          </span>
          <p className="mt-1.5 font-mono text-xl font-extrabold tabular-nums text-[#0E1A16]">
            {nbuUsd ? `${formatRate(nbuUsd.buyRate)} ₴` : '—'}
          </p>
          <span className="mt-1 block text-[11px] text-[#5A6560]">
            Національний банк України
          </span>
        </div>

        <div className="rounded-2xl border border-[#EFECE3] bg-[#F6F5F0] p-4">
          <span className="text-[11px] font-bold text-[#5A6560]">ПриватБанк (готівка)</span>
          <p className="mt-1.5 font-mono text-xl font-extrabold tabular-nums text-[#0E1A16]">
            {pbUsd ? `${formatRate(pbUsd.buyRate)} / ${formatRate(pbUsd.sellRate)} ₴` : '—'}
          </p>
          <span className="mt-1 block text-[11px] text-[#5A6560]">Касовий курс банку</span>
        </div>

        <div className="rounded-2xl border border-[#EFECE3] bg-[#F6F5F0] p-4">
          <span className="text-[11px] font-bold text-[#5A6560]">Monobank (картковий)</span>
          <p className="mt-1.5 font-mono text-xl font-extrabold tabular-nums text-[#0E1A16]">
            {monoUsd
              ? `${formatRate(monoUsd.buyRate)} / ${formatRate(monoUsd.sellRate)} ₴`
              : '—'}
          </p>
          <Link
            href="/converter/usd-to-uah"
            className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#0F4C3A] hover:underline"
          >
            Порахувати свою суму <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </section>
  );
}
