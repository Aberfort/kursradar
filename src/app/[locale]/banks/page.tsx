import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { Building2 } from 'lucide-react';
import { getAllBankBranches, getBenchmarks, getCities } from '@/lib/data/repository';
import { getCityMarketSummaries } from '@/lib/data/city-summaries';
import { buildPageMetadata, safeJsonLd } from '@/lib/seo';
import { BanksExplorer } from '@/components/banks/BanksExplorer';
import type { CurrencyCode } from '@/db/seed-data';

export const revalidate = 1800;

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata({
    title: 'Курс валют у банках України сьогодні — відділення на карті',
    description:
      'Актуальний готівковий та картковий курс долара, євро, злотого у ПриватБанку, ПУМБ, Райффайзен Банку, ОТП Банку та Monobank. Порівняння з обмінниками та карта відділень по 30 містах України.',
    path: '/banks',
  });
}

const FAQ_ITEMS = [
  {
    q: 'Чому курс у банках відрізняється від курсу в обмінниках?',
    a: 'Комерційні банки зазвичай встановлюють ширший спред між купівлею та продажем, але приймають і видають банкноти за єдиними стандартами НБУ без додаткових комісій за рік випуску купюр.',
  },
  {
    q: 'Чи однаковий курс у всіх відділеннях одного банку?',
    a: 'Так, ПриватБанк, ПУМБ, Райффайзен Банк та ОТП Банк встановлюють єдиний готівковий курс для всіх своїх відділень по Україні, який може змінюватися протягом дня.',
  },
  {
    q: 'Чи відрізняється картковий курс від готівкового в касі?',
    a: 'Так, при оплаті або купівлі валюти в мобільному додатку (Приват24, Monobank, MyRaif) діє окремий картковий курс, який зазвичай вигідніший за касовий, але має місячні ліміти НБУ.',
  },
];

export default async function BanksPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [benchmarks, bankBranches, cities, market] = await Promise.all([
    getBenchmarks(),
    getAllBankBranches(),
    getCities(),
    getCityMarketSummaries(),
  ]);

  const ALL_CODES: CurrencyCode[] = ['USD', 'EUR', 'PLN', 'GBP', 'CHF'];
  const cityBestExchangers = market.cities.map((c) => {
    const cityBranches = market.branchesByCity[c.slug] ?? [];
    const rates: Partial<
      Record<CurrencyCode, { bestBuy: number; bestSell: number; branchCount: number }>
    > = {};
    for (const code of ALL_CODES) {
      const valid = cityBranches
        .map((b) => b.rates.find((r) => r.currencyCode === code && !r.isQuarantined))
        .filter((r): r is NonNullable<typeof r> => Boolean(r));
      if (valid.length > 0) {
        rates[code] = {
          bestBuy: Math.max(...valid.map((r) => r.buyRate)),
          bestSell: Math.min(...valid.map((r) => r.sellRate)),
          branchCount: valid.length,
        };
      }
    }
    return { citySlug: c.slug, rates };
  });

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(/\/$/, '');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'КурсРадар', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Курс у банках', item: `${siteUrl}/banks` },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  };

  return (
    <div className="space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />

      <header className="kr-card rounded-2xl p-6 sm:p-8">
        <nav aria-label="Хлібні крихти" className="mb-3 flex items-center gap-2 text-xs text-kr-muted">
          <Link href="/" className="transition hover:text-kr-accent">
            Головна
          </Link>
          <span>/</span>
          <span className="font-semibold text-kr-text">Банки України</span>
        </nav>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-kr-accent-soft px-3 py-1 text-xs font-semibold text-kr-accent">
          <Building2 className="h-3.5 w-3.5" />
          {bankBranches.length} офіційних відділень у {cities.length} містах
        </div>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-kr-text sm:text-4xl">
          Курс валют у банках України та відділення на карті
        </h1>

        <p className="mt-2.5 max-w-2xl text-base leading-relaxed text-kr-muted">
          Порівнюйте офіційні готівкові та карткові курси ПриватБанку, ПУМБ, Райффайзен Банку,
          ОТП Банку та Monobank із найкращими пропозиціями обмінників у вашому місті. Дані
          оновлюються автоматично безпосередньо з офіційних сайтів та API банків.
        </p>
      </header>

      <BanksExplorer
        benchmarks={benchmarks}
        bankBranches={bankBranches}
        cities={cities}
        cityBestExchangers={cityBestExchangers}
      />

      {/* FAQ */}
      <section className="space-y-5 pt-4">
        <h2 className="text-2xl font-bold tracking-tight text-kr-text">
          Часті запитання про обмін валют у банках
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {FAQ_ITEMS.map((item) => (
            <div key={item.q} className="kr-card rounded-2xl p-5">
              <h3 className="text-base font-bold text-kr-text">{item.q}</h3>
              <p className="mt-2 text-sm leading-relaxed text-kr-muted">{item.a}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-kr-muted">
          Дані про розташування банківських відділень сформовані на основі відкритої геоданої бази
          OpenStreetMap (ODbL). Перед візитом уточнюйте наявність готівки та актуальний курс у касі
          банку.
        </p>
      </section>
    </div>
  );
}
