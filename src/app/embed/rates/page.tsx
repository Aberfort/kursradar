import type { Metadata } from 'next';
import { getBranchesForCity, getCities } from '@/lib/data/repository';
import { RadarCrosshair } from '@/components/brand/KursRadarLogo';
import { formatRate } from '@/lib/utils';

export const revalidate = 1800;

export const metadata: Metadata = {
  title: 'Інформер курсів валют — КурсРадар',
  robots: { index: false, follow: true },
};

const DISPLAY_CURRENCIES = [
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
  { code: 'PLN', symbol: 'zł' },
] as const;

export default async function EmbedRatesPage({
  searchParams,
}: {
  searchParams: Promise<{ city?: string; theme?: string }>;
}) {
  const { city: cityParam, theme: themeParam } = await searchParams;
  const cities = await getCities();
  const city =
    cities.find((c) => c.slug === (cityParam || '').toLowerCase()) ??
    cities.find((c) => c.slug === 'kyiv') ??
    cities[0];

  if (!city) return null;

  const branches = await getBranchesForCity({ citySlug: city.slug });
  const isDark = themeParam !== 'light';

  const rows = DISPLAY_CURRENCIES.map((c) => {
    const rates = branches
      .map((b) => b.rates.find((r) => r.currencyCode === c.code))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    return {
      ...c,
      bestBuy: rates.length ? Math.max(...rates.map((r) => r.buyRate)) : null,
      bestSell: rates.length ? Math.min(...rates.map((r) => r.sellRate)) : null,
    };
  });

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(
    /\/$/,
    ''
  );
  const targetUrl = `${siteUrl}/${city.slug}/usd`;

  return (
    <div
      className={`w-full overflow-hidden rounded-md border p-4 ${
        isDark
          ? 'border-kr-border bg-kr-bg text-kr-text'
          : 'border-[#D8D5C9] bg-[#F4F5F3] text-[#0D100F]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <RadarCrosshair
            className={`h-3.5 w-3.5 ${isDark ? 'text-kr-accent' : 'text-[#15803D]'}`}
          />
          <span className="text-xs font-bold tracking-tight">
            Курс валют {city.nameLocativeUk}
          </span>
        </div>
        <span
          className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${
            isDark ? 'text-kr-muted' : 'text-[#525A56]'
          }`}
        >
          Готівка
        </span>
      </div>

      <table className="mt-3 w-full text-left text-xs">
        <thead>
          <tr
            className={`font-mono text-[10px] uppercase tracking-wider ${
              isDark ? 'text-kr-muted' : 'text-[#525A56]'
            }`}
          >
            <th className="pb-1.5 font-semibold">Валюта</th>
            <th className="pb-1.5 text-right font-semibold">Купівля</th>
            <th className="pb-1.5 text-right font-semibold">Продаж</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.code}
              className={`border-t ${isDark ? 'border-kr-border' : 'border-[#D8D5C9]'}`}
            >
              <td className="py-2 font-mono font-bold">
                {r.symbol} {r.code}
              </td>
              <td className="py-2 text-right font-mono font-semibold tabular-nums">
                {r.bestBuy ? formatRate(r.bestBuy) : '—'}
              </td>
              <td
                className={`py-2 text-right font-mono font-bold tabular-nums ${
                  isDark ? 'text-kr-accent' : 'text-[#15803D]'
                }`}
              >
                {r.bestSell ? formatRate(r.bestSell) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div
        className={`mt-3 flex items-center justify-between border-t pt-2.5 text-[11px] ${
          isDark ? 'border-kr-border text-kr-muted' : 'border-[#D8D5C9] text-[#525A56]'
        }`}
      >
        <span className="font-mono">{city.branchCount} кас</span>
        <a
          href={targetUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`font-mono font-semibold underline-offset-2 hover:underline ${
            isDark ? 'text-kr-accent' : 'text-[#15803D]'
          }`}
        >
          КурсРадар →
        </a>
      </div>
    </div>
  );
}
