import Link from 'next/link';
import { ArrowRight, Building2 } from 'lucide-react';
import type { BenchmarkDTO } from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';

interface BanksSummaryBlockProps {
  benchmarks: BenchmarkDTO[];
  bankBranchCount: number;
  bestExchangerUsd?: { buy: number; sell: number } | null;
}

const BANK_ROWS = [
  { key: 'privatbank', label: 'ПриватБанк', tag: 'Готівка в касі' },
  { key: 'pumb', label: 'ПУМБ', tag: 'Готівка в касі' },
  { key: 'raiffeisen', label: 'Райффайзен Банк', tag: 'Готівка в касі' },
  { key: 'otpbank', label: 'ОТП Банк', tag: 'Готівка в касі' },
  { key: 'monobank', label: 'Monobank', tag: 'Картковий' },
] as const;

export function BanksSummaryBlock({
  benchmarks,
  bankBranchCount,
  bestExchangerUsd,
}: BanksSummaryBlockProps) {
  const findRate = (providerKey: string, ccy: 'USD' | 'EUR') =>
    benchmarks.find((b) => b.providerKey === providerKey && b.currencyCode === ccy);

  const visibleBanks = BANK_ROWS.filter(
    (row) => findRate(row.key, 'USD') || findRate(row.key, 'EUR')
  );

  if (visibleBanks.length === 0) return null;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-kr-muted">
            <Building2 className="h-3.5 w-3.5 text-kr-accent" />
            Офіційні курси банків України
          </span>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-kr-text">
            Курс валют у банках сьогодні
          </h2>
        </div>

        <Link
          href="/banks"
          className="inline-flex items-center gap-2 rounded-xl border border-kr-border bg-kr-surface px-4 py-2.5 text-sm font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
        >
          Усі банки та {bankBranchCount} відділень на карті
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="kr-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left">
            <thead>
              <tr className="border-b border-kr-border bg-kr-surface-muted/60 text-xs font-semibold uppercase tracking-wider text-kr-muted">
                <th className="px-5 py-3.5">Банк</th>
                <th className="px-4 py-3.5 text-right">USD купівля</th>
                <th className="px-4 py-3.5 text-right">USD продаж</th>
                <th className="px-4 py-3.5 text-right">EUR купівля</th>
                <th className="px-4 py-3.5 text-right">EUR продаж</th>
                {bestExchangerUsd && (
                  <th className="px-5 py-3.5 text-right">До обмінників (USD)</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-kr-border">
              {visibleBanks.map((bank) => {
                const usd = findRate(bank.key, 'USD');
                const eur = findRate(bank.key, 'EUR');
                const sellDiff =
                  usd && bestExchangerUsd
                    ? usd.sellRate - bestExchangerUsd.sell
                    : null;

                return (
                  <tr key={bank.key} className="transition hover:bg-kr-surface-hover">
                    <td className="px-5 py-4">
                      <div className="text-base font-semibold text-kr-text">{bank.label}</div>
                      <div className="text-xs text-kr-muted">{bank.tag}</div>
                    </td>
                    <td className="px-4 py-4 text-right font-mono text-base tabular-nums text-kr-text">
                      {usd ? formatRate(usd.buyRate) : '—'}
                    </td>
                    <td className="px-4 py-4 text-right font-mono text-base font-semibold tabular-nums text-kr-text">
                      {usd ? formatRate(usd.sellRate) : '—'}
                    </td>
                    <td className="px-4 py-4 text-right font-mono text-base tabular-nums text-kr-text">
                      {eur ? formatRate(eur.buyRate) : '—'}
                    </td>
                    <td className="px-4 py-4 text-right font-mono text-base font-semibold tabular-nums text-kr-text">
                      {eur ? formatRate(eur.sellRate) : '—'}
                    </td>
                    {bestExchangerUsd && (
                      <td className="px-5 py-4 text-right font-mono text-sm font-semibold tabular-nums">
                        {sellDiff !== null ? (
                          <span
                            className={
                              sellDiff > 0.01
                                ? 'text-kr-danger'
                                : sellDiff < -0.01
                                  ? 'text-kr-accent'
                                  : 'text-kr-muted'
                            }
                          >
                            {sellDiff > 0 ? '+' : ''}
                            {sellDiff.toFixed(2)} ₴
                          </span>
                        ) : (
                          <span className="text-kr-muted">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
