import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import { CONVERTER_PAIRS, getConverterPageData } from '@/lib/data/converter-data';
import { CurrencyConverterClient } from '@/components/converter/CurrencyConverterClient';
import { buildPageMetadata, truncateAtWord } from '@/lib/seo';
import { formatRate } from '@/lib/utils';

export const revalidate = 300;
export function generateStaticParams() {
  return [];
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
  const sells = (cityRates[matched.code] ?? [])
    .map((c) => c.bestSell)
    .filter((v): v is number => v != null);
  const bestSell = sells.length ? Math.min(...sells) : null;

  const rawTitle = bestSell
    ? `Конвертер ${currency.code} в гривню — від ${formatRate(bestSell)} ₴`
    : `Конвертер ${currency.code} в гривню онлайн`;
  const rawDesc = `Переведіть ${currency.nameUk} (${currency.code}) у гривню за реальним курсом обмінників${nbu ? ` та НБУ (${formatRate(nbu.buyRate)} ₴)` : ''}. Порівняння по містах.`;

  return buildPageMetadata({
    title: truncateAtWord(rawTitle, 52),
    description: truncateAtWord(rawDesc, 155),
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
  const sells = (cityRates[matched.code] ?? [])
    .map((c) => c.bestSell)
    .filter((v): v is number => v != null);
  const bestSell = sells.length ? Math.min(...sells) : null;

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
            name: `${matched.code} → UAH`,
            item: `${siteUrl}/converter/${matched.slug}`,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `Скільки коштує 100 ${matched.code} у гривнях сьогодні?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: bestSell
                ? `За найкращим готівковим курсом обмінників України 100 ${matched.code} сьогодні коштують ${(100 * bestSell).toFixed(2)} грн (курс ${formatRate(bestSell)} ₴).`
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-[#5A6560]">
        <Link href="/" className="hover:text-[#0F4C3A]">
          Головна
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <Link href="/converter" className="hover:text-[#0F4C3A]">
          Конвертер валют
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <span className="font-semibold text-[#0E1A16]">{matched.code} → UAH</span>
      </nav>

      <div>
        <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
          Конвертер {currency.code} / UAH
        </span>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0E1A16] sm:text-4xl">
          Конвертер {currency.nameGenitiveUk} ({currency.code}) в гривню сьогодні
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5A6560]">
          Актуальний розрахунок суми у {currency.code} та UAH за курсом НБУ, провідних банків
          і найкращих легальних обмінників України.
        </p>
      </div>

      <CurrencyConverterClient
        currencies={currencies}
        initialCurrency={matched.code}
        benchmarks={benchmarks}
        cityRates={cityRates}
      />

      <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#5A6560]">
          Інші валютні пари
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {CONVERTER_PAIRS.map((p) => (
            <Link
              key={p.slug}
              href={`/converter/${p.slug}`}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                p.slug === matched.slug
                  ? 'bg-[#0E1A16] text-[#C8F169]'
                  : 'border border-[#E4E2D9] bg-[#F6F5F0] text-[#0E1A16] hover:border-[#0E1A16] hover:bg-white'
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
