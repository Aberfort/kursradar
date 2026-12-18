import Link from 'next/link';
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

  const refCity = summaries.find((s) => s.city.slug === 'kyiv') ?? summaries[0] ?? null;
  const bestCashSell = refCity?.bestUsdSell ?? null;
  const bestCashBuy = refCity?.bestUsdBuy ?? null;
  const spread =
    bestCashBuy != null && bestCashSell != null
      ? Math.max(0, bestCashSell - bestCashBuy)
      : null;

  const bankRefSell = pbUsd?.sellRate ?? monoUsd?.sellRate ?? null;
  const diffPer1000 =
    bankRefSell != null && bestCashSell != null && bankRefSell > bestCashSell
      ? (bankRefSell - bestCashSell) * 1000
      : null;

  return (
    <section className="border-b border-kr-border pb-8">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
            Орієнтир ринку USD • {refCity?.city.nameUk ?? 'Київ'}
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-kr-text">
            Каси обмінників проти банків
          </h2>
        </div>

        {spread != null && (
          <span className="font-mono text-xs text-kr-muted">
            Спред у місті:{' '}
            <strong className="tabular-nums text-kr-text">{spread.toFixed(2)} ₴</strong>
          </span>
        )}
      </div>

      <div className="mt-5 grid border-t border-kr-border sm:grid-cols-2 lg:grid-cols-4">
        <div className="border-b border-kr-border border-l-2 border-l-kr-accent bg-kr-surface/60 px-4 py-4 lg:border-b-0">
          <span className="block font-mono text-[11px] uppercase tracking-wider text-kr-accent">
            Найкраща каса ({refCity?.city.nameUk ?? 'Київ'})
          </span>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-kr-accent">
            {bestCashBuy ? formatRate(bestCashBuy) : '—'} /{' '}
            {bestCashSell ? formatRate(bestCashSell) : '—'} ₴
          </p>
          {diffPer1000 != null && (
            <span className="mt-1 block font-mono text-[11px] text-kr-muted">
              Різниця з банком: {formatUah(diffPer1000)} ₴ на $1 000
            </span>
          )}
        </div>

        <div className="border-b border-kr-border px-4 py-4 lg:border-b-0 lg:border-l">
          <span className="block font-mono text-[11px] uppercase tracking-wider text-kr-muted">
            Офіційний НБУ
          </span>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-kr-text">
            {nbuUsd ? `${formatRate(nbuUsd.buyRate)} ₴` : '—'}
          </p>
          <span className="mt-1 block text-[11px] text-kr-muted">
            Офіційний курс Нацбанку
          </span>
        </div>

        <div className="border-b border-kr-border px-4 py-4 sm:border-b-0 lg:border-l">
          <span className="block font-mono text-[11px] uppercase tracking-wider text-kr-muted">
            ПриватБанк (готівка)
          </span>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-kr-text">
            {pbUsd ? `${formatRate(pbUsd.buyRate)} / ${formatRate(pbUsd.sellRate)} ₴` : '—'}
          </p>
          <span className="mt-1 block text-[11px] text-kr-muted">Касовий курс банку</span>
        </div>

        <div className="px-4 py-4 sm:border-l sm:border-kr-border">
          <span className="block font-mono text-[11px] uppercase tracking-wider text-kr-muted">
            Monobank (картка)
          </span>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-kr-text">
            {monoUsd
              ? `${formatRate(monoUsd.buyRate)} / ${formatRate(monoUsd.sellRate)} ₴`
              : '—'}
          </p>
          <Link
            href="/converter/usd-to-uah"
            className="mt-1 inline-block font-mono text-[11px] font-semibold text-kr-accent hover:underline"
          >
            Конвертер →
          </Link>
        </div>
      </div>
    </section>
  );
}
