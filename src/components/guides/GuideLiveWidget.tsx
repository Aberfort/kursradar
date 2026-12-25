import Link from 'next/link';
import { getCityMarketSummaries } from '@/lib/data/city-summaries';
import { getBenchmarks } from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';

interface GuideLiveWidgetProps {
  variant: 'bank-vs-exchanger' | 'nbu-registry-stats';
}

export async function GuideLiveWidget({ variant }: GuideLiveWidgetProps) {
  if (variant === 'nbu-registry-stats') {
    const [{ cities }, benchmarks] = await Promise.all([
      getCityMarketSummaries().catch(() => ({ cities: [], summaries: [], branchesByCity: {} })),
      getBenchmarks().catch(() => []),
    ]);

    const totalBranches = cities.reduce((acc, c) => acc + c.branchCount, 0);
    const nbuUsd = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'USD');
    const nbuDate = nbuUsd?.updatedAt
      ? new Date(nbuUsd.updatedAt).toLocaleDateString('uk-UA', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          timeZone: 'Europe/Kyiv',
        })
      : null;

    return (
      <aside className="border-y border-kr-border bg-kr-surface/60 px-5 py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-kr-accent">
            Живий моніторинг КурсРадар
          </p>
          {nbuDate && (
            <span className="font-mono text-[11px] text-kr-muted">
              Звірено з НБУ: {nbuDate}
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-4 border-t border-kr-border pt-4">
          <div>
            <span className="block font-mono text-2xl font-bold tabular-nums text-kr-text">
              {cities.length}
            </span>
            <span className="text-xs text-kr-muted">міст у базі</span>
          </div>
          <div>
            <span className="block font-mono text-2xl font-bold tabular-nums text-kr-accent">
              {totalBranches}
            </span>
            <span className="text-xs text-kr-muted">перевірених кас</span>
          </div>
          <div>
            <span className="block font-mono text-2xl font-bold tabular-nums text-kr-text">
              30 хв
            </span>
            <span className="text-xs text-kr-muted">цикл антифрод-перевірки</span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-kr-border pt-3.5 text-xs">
          <span className="text-kr-muted">
            Аномальні курси автоматично ізолюються в карантин і не потрапляють у видачу.
          </span>
          <Link
            href="/cities"
            className="font-mono font-semibold text-kr-accent underline-offset-4 hover:underline"
          >
            Обрати місто →
          </Link>
        </div>
      </aside>
    );
  }

  // variant === 'bank-vs-exchanger'
  const [{ summaries }, benchmarks] = await Promise.all([
    getCityMarketSummaries().catch(() => ({ cities: [], summaries: [], branchesByCity: {} })),
    getBenchmarks().catch(() => []),
  ]);

  const kyiv = summaries.find((s) => s.city.slug === 'kyiv');
  const nbuUsd = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'USD');
  const bankUsd = benchmarks.filter(
    (b) => b.providerKey !== 'nbu' && b.currencyCode === 'USD' && b.buyRate > 0 && b.sellRate > 0
  );

  const avgBankBuy = bankUsd.length
    ? bankUsd.reduce((acc, b) => acc + b.buyRate, 0) / bankUsd.length
    : null;
  const avgBankSell = bankUsd.length
    ? bankUsd.reduce((acc, b) => acc + b.sellRate, 0) / bankUsd.length
    : null;

  const exBuy = kyiv?.bestUsdBuy ?? null;
  const exSell = kyiv?.bestUsdSell ?? null;

  const buyAdvantage1000 =
    exBuy && avgBankBuy ? Math.round((exBuy - avgBankBuy) * 1000) : null;
  const sellAdvantage1000 =
    exSell && avgBankSell ? Math.round((avgBankSell - exSell) * 1000) : null;

  if (!exBuy && !avgBankBuy && !nbuUsd) return null;

  return (
    <aside className="border-y border-kr-border bg-kr-surface/60 px-5 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-kr-accent">
          Живе порівняння USD / UAH зараз (Київ vs банки)
        </p>
        <Link
          href="/banks"
          className="font-mono text-[11px] font-semibold text-kr-accent underline-offset-4 hover:underline"
        >
          Усі курси банків →
        </Link>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[440px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-kr-border font-mono text-[10px] uppercase tracking-wider text-kr-muted">
              <th className="py-2 pr-3 font-medium">Сегмент</th>
              <th className="py-2 px-3 text-right font-medium">Купівля (здати $)</th>
              <th className="py-2 px-3 text-right font-medium">Продаж (купити $)</th>
              <th className="py-2 pl-3 text-right font-medium">Спред</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-kr-border font-mono tabular-nums">
            {exBuy && exSell && (
              <tr className="border-l-2 border-l-kr-accent bg-kr-surface/80">
                <td className="py-2.5 pr-3 pl-2 font-sans font-semibold text-kr-text">
                  Найкращі обмінники (Київ)
                </td>
                <td className="py-2.5 px-3 text-right font-bold text-kr-accent">
                  {formatRate(exBuy)}
                </td>
                <td className="py-2.5 px-3 text-right font-bold text-kr-accent">
                  {formatRate(exSell)}
                </td>
                <td className="py-2.5 pl-3 text-right text-kr-muted">
                  {formatRate(Math.max(0, exSell - exBuy))} ₴
                </td>
              </tr>
            )}
            {avgBankBuy && avgBankSell && (
              <tr>
                <td className="py-2.5 pr-3 font-sans text-kr-text">
                  Середній курс у банках ({bankUsd.length})
                </td>
                <td className="py-2.5 px-3 text-right font-semibold text-kr-text">
                  {formatRate(avgBankBuy)}
                </td>
                <td className="py-2.5 px-3 text-right font-semibold text-kr-text">
                  {formatRate(avgBankSell)}
                </td>
                <td className="py-2.5 pl-3 text-right text-kr-muted">
                  {formatRate(Math.max(0, avgBankSell - avgBankBuy))} ₴
                </td>
              </tr>
            )}
            {nbuUsd && (
              <tr>
                <td className="py-2.5 pr-3 font-sans text-kr-muted">Офіційний курс НБУ</td>
                <td className="py-2.5 px-3 text-right text-kr-muted" colSpan={2}>
                  {formatRate(nbuUsd.buyRate)} ₴
                </td>
                <td className="py-2.5 pl-3 text-right text-kr-muted">—</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {(buyAdvantage1000 !== null || sellAdvantage1000 !== null) && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-kr-border pt-3 text-xs text-kr-muted">
          <span>
            Різниця на <strong className="font-mono text-kr-text">$1 000</strong> зараз:{' '}
            {buyAdvantage1000 !== null && buyAdvantage1000 > 0 && (
              <>
                при здачі <strong className="font-mono text-kr-accent">+{buyAdvantage1000} ₴</strong>{' '}
                в обміннику
              </>
            )}
            {buyAdvantage1000 !== null &&
              buyAdvantage1000 > 0 &&
              sellAdvantage1000 !== null &&
              sellAdvantage1000 > 0 &&
              ' • '}
            {sellAdvantage1000 !== null && sellAdvantage1000 > 0 && (
              <>
                при купівлі{' '}
                <strong className="font-mono text-kr-accent">економія {sellAdvantage1000} ₴</strong>
              </>
            )}
          </span>
          <Link
            href="/kyiv/usd"
            className="font-mono font-semibold text-kr-accent underline-offset-4 hover:underline"
          >
            Дивитись каси →
          </Link>
        </div>
      )}
    </aside>
  );
}
