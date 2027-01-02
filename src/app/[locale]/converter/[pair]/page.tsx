import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import { CONVERTER_PAIRS, getConverterPageData } from '@/lib/data/converter-data';
import { CurrencyConverterClient } from '@/components/converter/CurrencyConverterClient';
import { buildPageMetadata, safeJsonLd, truncateAtWord } from '@/lib/seo';
import { formatRate } from '@/lib/utils';
import type { CurrencyCode } from '@/db/seed-data';

export const revalidate = 1800;

const SINGULAR_LABEL_UK: Record<CurrencyCode, string> = {
  USD: 'долар',
  EUR: 'євро',
  PLN: 'злотий',
  GBP: 'фунт',
  CHF: 'франк',
};

const TITLE_UNIT_UK: Record<CurrencyCode, string> = {
  USD: 'Долар',
  EUR: 'Євро',
  PLN: 'Злотий',
  GBP: 'Фунт',
  CHF: 'Франк',
};

const QUICK_AMOUNTS: Record<CurrencyCode, number[]> = {
  USD: [1, 5, 10, 50, 100, 500, 1000],
  EUR: [1, 5, 10, 50, 100, 500, 1000],
  PLN: [1, 10, 50, 100, 500, 1000, 5000],
  GBP: [1, 10, 50, 100, 500, 1000],
  CHF: [1, 10, 50, 100, 500, 1000],
};

export function generateStaticParams() {
  return CONVERTER_PAIRS.map((p) => ({ locale: 'uk', pair: p.slug }));
}

function pickReferenceRates(
  cityList: Array<{ citySlug: string; bestBuy: number | null; bestSell: number | null }>
) {
  const kyiv = cityList.find((c) => c.citySlug === 'kyiv');
  if (kyiv && kyiv.bestBuy != null && kyiv.bestSell != null) {
    return { bestBuy: kyiv.bestBuy, bestSell: kyiv.bestSell, refCityLabel: 'Києві' };
  }
  const buys = cityList.map((c) => c.bestBuy).filter((v): v is number => v != null);
  const sells = cityList.map((c) => c.bestSell).filter((v): v is number => v != null);
  return {
    bestBuy: buys.length ? Math.max(...buys) : null,
    bestSell: sells.length ? Math.min(...sells) : null,
    refCityLabel: 'Україні',
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pair: string }>;
}): Promise<Metadata> {
  const { pair } = await params;
  const matched = CONVERTER_PAIRS.find((p) => p.slug === pair.toLowerCase());
  if (!matched) return {};

  const { currencies, benchmarks, cityRates } = await getConverterPageData();
  const currency = currencies.find((c) => c.code === matched.code);
  if (!currency) return {};

  const nbu = benchmarks.find(
    (b) => b.providerKey === 'nbu' && b.currencyCode === matched.code
  );
  const { bestBuy, bestSell } = pickReferenceRates(cityRates[matched.code] ?? []);
  const unitWord = SINGULAR_LABEL_UK[matched.code];
  const titleUnit = TITLE_UNIT_UK[matched.code];
  const headlineRate = bestBuy ?? nbu?.buyRate ?? bestSell;

  const rawTitle =
    bestBuy && bestSell
      ? `${titleUnit} в грн: курс ${formatRate(bestBuy)}/${formatRate(bestSell)} ₴ — конвертер ${currency.code}`
      : headlineRate
        ? `${titleUnit} в грн сьогодні: ${formatRate(headlineRate)} ₴ — конвертер ${currency.code}`
        : `${titleUnit} (${currency.code}) в гривнях сьогодні — курс та конвертер`;

  const hundredVal = headlineRate
    ? Math.round(headlineRate * 100).toLocaleString('uk-UA')
    : null;

  const rawDesc =
    bestBuy && bestSell
      ? `Конвертер ${currency.nameGenitiveUk} (${currency.code}) в гривню сьогодні: купівля ${formatRate(bestBuy)} ₴, продаж ${formatRate(bestSell)} ₴${nbu ? `, НБУ ${formatRate(nbu.buyRate)} ₴` : ''}. 100 ${currency.code} = ${hundredVal} ₴. Порівняйте обмінники та банки онлайн.`
      : headlineRate
        ? `1 ${unitWord} (${currency.code}) в гривнях сьогодні = ${formatRate(headlineRate)} ₴${nbu ? ` (НБУ: ${formatRate(nbu.buyRate)} ₴)` : ''}. 100 ${currency.code} = ${hundredVal} ₴. Порівняйте обмінники та банки онлайн.`
        : `Переведіть ${currency.nameUk} (${currency.code}) у гривню за реальним курсом обмінників, банків та НБУ. Порівняння по 30 містах України.`;

  return buildPageMetadata({
    title: truncateAtWord(rawTitle, 56),
    description: truncateAtWord(rawDesc, 158),
    path: `/converter/${matched.slug}`,
  });
}

export default async function ConverterPairPage({
  params,
}: {
  params: Promise<{ locale: string; pair: string }>;
}) {
  const { locale, pair } = await params;
  setRequestLocale(locale);
  const matched = CONVERTER_PAIRS.find((p) => p.slug === pair.toLowerCase());
  if (!matched) notFound();

  const { currencies, benchmarks, cityRates } = await getConverterPageData();
  const currency = currencies.find((c) => c.code === matched.code);
  if (!currency) notFound();

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
  ).replace(/\/$/, '');
  const nbu = benchmarks.find(
    (b) => b.providerKey === 'nbu' && b.currencyCode === matched.code
  );
  const { bestBuy, bestSell, refCityLabel } = pickReferenceRates(cityRates[matched.code] ?? []);
  const unitWord = SINGULAR_LABEL_UK[matched.code];
  const quickAmounts = QUICK_AMOUNTS[matched.code];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Головна', item: `${siteUrl}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Конвертер валют',
            item: `${siteUrl}/converter`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: `1 ${unitWord} (${matched.code}) в грн`,
            item: `${siteUrl}/converter/${matched.slug}`,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `Скільки коштує 1 ${unitWord} (${matched.code}) у гривнях сьогодні?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text:
                bestBuy && bestSell
                  ? `Сьогодні в обмінниках у ${refCityLabel} 1 ${unitWord} (${matched.code}) приймають по ${formatRate(bestBuy)} ₴ та продають по ${formatRate(bestSell)} ₴.${nbu ? ` Офіційний курс НБУ — ${formatRate(nbu.buyRate)} ₴.` : ''}`
                  : `Скористайтеся калькулятором вище для точного перерахунку 1 ${matched.code} у гривнях.`,
            },
          },
          {
            '@type': 'Question',
            name: `Скільки коштує 100 ${matched.code} у гривнях сьогодні?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text:
                bestBuy && bestSell
                  ? `За готівковим курсом обмінників у ${refCityLabel} 100 ${matched.code} сьогодні можна здати за ${(100 * bestBuy).toFixed(2)} грн або купити за ${(100 * bestSell).toFixed(2)} грн.`
                  : `Скористайтеся калькулятором вище для точного розрахунку ${matched.code} у гривнях.`,
            },
          },
          ...(nbu
            ? [
                {
                  '@type': 'Question',
                  name: `Який офіційний курс НБУ для ${matched.code} сьогодні?`,
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: `Офіційний курс Національного банку України для ${currency.nameGenitiveUk} (${matched.code}) становить ${formatRate(nbu.buyRate)} грн.`,
                  },
                },
              ]
            : []),
        ],
      },
    ],
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-kr-muted">
        <Link href="/" className="hover:text-kr-accent">
          Головна
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <Link href="/converter" className="hover:text-kr-accent">
          Конвертер валют
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <span className="font-semibold text-kr-text">{matched.code} → UAH</span>
      </nav>

      <div>
        <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-kr-accent">
          1 {currency.code} = {bestBuy ? formatRate(bestBuy) : nbu ? formatRate(nbu.buyRate) : '—'} ₴
        </span>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-kr-text sm:text-4xl">
          {TITLE_UNIT_UK[matched.code]} ({currency.code}) в гривнях сьогодні — курс та конвертер
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-kr-muted">
          Актуальний перерахунок {currency.nameGenitiveUk} ({currency.code}) у гривню за живими
          готівковими курсами обмінників України, банків та офіційним курсом НБУ.
        </p>
      </div>

      <CurrencyConverterClient
        currencies={currencies}
        initialCurrency={matched.code}
        benchmarks={benchmarks}
        cityRates={cityRates}
      />

      {/* Швидка таблиця популярних сум для миттєвого перегляду та Google Snippets */}
      {(bestBuy || bestSell || nbu) && (
        <section className="border-t border-kr-border pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
                Таблиця перерахунку • {refCityLabel}
              </p>
              <h2 className="mt-1 text-lg font-bold text-kr-text">
                Скільки коштує {currency.code} у гривнях сьогодні
              </h2>
            </div>
            <Link
              href={`/kyiv/${matched.code.toLowerCase()}`}
              className="font-mono text-xs font-semibold text-kr-accent hover:underline"
            >
              Обмінники {matched.code} у Києві →
            </Link>
          </div>

          <div className="mt-4 overflow-x-auto border-t border-kr-border">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead>
                <tr className="border-b border-kr-border font-mono text-[11px] uppercase tracking-wider text-kr-muted">
                  <th className="py-2.5 pr-4">Сума ({currency.code})</th>
                  <th className="px-3 py-2.5 text-right">Здати в обміннику</th>
                  <th className="px-3 py-2.5 text-right">Купити в обміннику</th>
                  <th className="py-2.5 pl-3 text-right">За курсом НБУ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kr-border">
                {quickAmounts.map((qty) => (
                  <tr key={qty} className="transition hover:bg-kr-surface-hover">
                    <td className="py-2.5 pr-4 font-mono font-bold tabular-nums text-kr-text">
                      {qty.toLocaleString('uk-UA')} {currency.code}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-kr-text">
                      {bestBuy
                        ? `${(qty * bestBuy).toLocaleString('uk-UA', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })} ₴`
                        : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-kr-accent">
                      {bestSell
                        ? `${(qty * bestSell).toLocaleString('uk-UA', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })} ₴`
                        : '—'}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-kr-muted">
                      {nbu
                        ? `${(qty * nbu.buyRate).toLocaleString('uk-UA', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })} ₴`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="kr-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-kr-muted">
          Інші валютні пари
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {CONVERTER_PAIRS.map((p) => (
            <Link
              key={p.slug}
              href={`/converter/${p.slug}`}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold transition ${
                p.slug === matched.slug
                  ? 'bg-kr-accent text-kr-accent-ink'
                  : 'border border-kr-border bg-kr-bg text-kr-text hover:border-kr-accent hover:text-kr-accent'
              }`}
            >
              {p.labelUk}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
