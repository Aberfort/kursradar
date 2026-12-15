import type { Metadata } from 'next';
import { getBranchesForCity, getCities } from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';

export const revalidate = 300;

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
      className={`w-full overflow-hidden rounded-2xl border p-4 ${
        isDark
          ? 'border-[#1E332B] bg-[#0E1A16] text-[#F6F5F0]'
          : 'border-[#E4E2D9] bg-white text-[#0E1A16]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${isDark ? 'bg-[#C8F169]' : 'bg-[#0F4C3A]'}`}
          />
          <span className="text-xs font-extrabold tracking-tight">
            Курс валют {city.nameLocativeUk}
          </span>
        </div>
        <span
          className={`font-mono text-[10px] font-bold uppercase ${
            isDark ? 'text-[#C8F169]' : 'text-[#0F4C3A]'
          }`}
        >
          LIVE
        </span>
      </div>

      <table className="mt-3 w-full text-left text-xs">
        <thead>
          <tr
            className={`font-mono text-[10px] uppercase ${
              isDark ? 'text-[#8E9D97]' : 'text-[#5A6560]'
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
              className={`border-t ${isDark ? 'border-white/10' : 'border-[#EFECE3]'}`}
            >
              <td className="py-2 font-mono font-bold">
                {r.symbol} {r.code}
              </td>
              <td className="py-2 text-right font-mono font-semibold tabular-nums">
                {r.bestBuy ? formatRate(r.bestBuy) : '—'}
              </td>
              <td
                className={`py-2 text-right font-mono font-extrabold tabular-nums ${
                  isDark ? 'text-[#C8F169]' : 'text-[#0F4C3A]'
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
          isDark ? 'border-white/10 text-[#9BA8A2]' : 'border-[#EFECE3] text-[#5A6560]'
        }`}
      >
        <span>{city.branchCount} обмінників</span>
        <a
          href={targetUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`font-bold underline-offset-2 hover:underline ${
            isDark ? 'text-[#C8F169]' : 'text-[#0F4C3A]'
          }`}
        >
          КурсРадар →
        </a>
      </div>
    </div>
  );
}
