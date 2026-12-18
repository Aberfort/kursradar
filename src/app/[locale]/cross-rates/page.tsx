import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import {
  getBenchmarks,
  getBranchesForCity,
  getCities,
} from '@/lib/data/repository';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import {
  CrossRateCalculator,
  type CityCrossRatesBundle,
  type CityCurrencyBest,
} from '@/components/converter/CrossRateCalculator';
import type { CurrencyCode } from '@/db/seed-data';
import { buildPageMetadata } from '@/lib/seo';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(/\/$/, '');

export const revalidate = 300;

export function generateStaticParams() {
  return [{ locale: 'uk' }];
}

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata({
    title: 'Крос-курси валют EUR/USD, EUR/PLN в Україні сьогодні | КурсРадар',
    description:
      'Актуальні готівкові крос-курси EUR/USD, USD/EUR, EUR/PLN та GBP/USD в обмінниках Києва, Львова, Харкова, Одеси й Дніпра. Крос-конвертер та порівняння з НБУ.',
    path: '/cross-rates',
  });
}

const CODES: CurrencyCode[] = ['USD', 'EUR', 'PLN', 'GBP', 'CHF'];

export default async function CrossRatesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [cities, benchmarks] = await Promise.all([getCities(), getBenchmarks()]);

  const activeCities = [...cities]
    .filter((c) => c.branchCount > 0)
    .sort((a, b) => b.branchCount - a.branchCount || b.population - a.population);

  const branchGroups = await Promise.all(
    activeCities.map(async (city) => {
      const branches = await getBranchesForCity({ citySlug: city.slug });
      const rates: Partial<Record<CurrencyCode, CityCurrencyBest>> = {};

      for (const code of CODES) {
        let bestBuy = 0;
        let bestBuyNetwork = '';
        let bestBuyNetworkSlug = '';
        let bestSell = Number.POSITIVE_INFINITY;
        let bestSellNetwork = '';
        let bestSellNetworkSlug = '';

        for (const b of branches) {
          const r = b.rates.find((item) => item.currencyCode === code);
          if (!r) continue;
          if (r.buyRate > bestBuy) {
            bestBuy = r.buyRate;
            bestBuyNetwork = b.networkName;
            bestBuyNetworkSlug = b.networkSlug;
          }
          if (r.sellRate > 0 && r.sellRate < bestSell) {
            bestSell = r.sellRate;
            bestSellNetwork = b.networkName;
            bestSellNetworkSlug = b.networkSlug;
          }
        }

        if (bestBuy > 0 && Number.isFinite(bestSell)) {
          rates[code] = {
            currencyCode: code,
            bestBuy,
            bestBuyNetwork,
            bestBuyNetworkSlug,
            bestSell,
            bestSellNetwork,
            bestSellNetworkSlug,
          };
        }
      }

      const bundle: CityCrossRatesBundle = {
        citySlug: city.slug,
        cityNameUk: city.nameUk,
        cityNameLocativeUk: city.nameLocativeUk,
        rates,
      };
      return bundle;
    })
  );

  const validCities = branchGroups.filter((c) => c.rates.USD && c.rates.EUR);

  const nbuRates: Partial<Record<CurrencyCode, number>> = {};
  for (const b of benchmarks) {
    if (b.providerKey === 'nbu' && CODES.includes(b.currencyCode as CurrencyCode)) {
      nbuRates[b.currencyCode as CurrencyCode] = b.buyRate;
    }
  }

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Головна', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Крос-курси валют', item: `${SITE_URL}/cross-rates` },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Як розраховується готівковий крос-курс EUR/USD в обмінниках України?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Базовий готівковий крос-курс EUR/USD дорівнює відношенню курсу купівлі євро (у гривнях) до курсу продажу долара США (у гривнях). Частина мереж пропонує прямий обмін євро на долари зі зниженим спредом.',
            },
          },
          {
            '@type': 'Question',
            name: 'Чи вигідніше міняти євро на долар напряму чи через гривню?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'На сумах від 500–1 000 євро прямий крос-обмін у великих мережах зазвичай вигідніший на 0.2–0.5%, ніж подвійна конвертація через гривню. Перед візитом варто порівняти каси у вашому місті та уточнити прямий крос у касира.',
            },
          },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#0E1A16]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <SiteHeader cities={cities} benchmarks={benchmarks} />

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <nav aria-label="Хлібні крихти" className="mb-4 text-xs text-[#5A6560]">
          <Link href="/" className="hover:text-[#0E1A16]">
            Головна
          </Link>
          <span className="mx-2">/</span>
          <span className="font-semibold text-[#0E1A16]">Крос-курси валют</span>
        </nav>

        <header className="mb-8">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#0F4C3A]">
            EUR/USD • EUR/PLN • GBP/USD
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0E1A16] sm:text-4xl">
            Крос-курси валют в обмінниках України
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5A6560]">
            Порівнюйте реальні готівкові крос-курси євро до долара, злотого та фунта по найбільших
            містах України та звіряйте їх із офіційним співвідношенням НБУ.
          </p>
        </header>

        <CrossRateCalculator cities={validCities} nbuRates={nbuRates} />

        <section className="mt-10 rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8">
          <h2 className="text-lg font-extrabold text-[#0E1A16]">
            Поширені запитання про крос-курси
          </h2>
          <div className="mt-4 space-y-4 text-sm leading-relaxed text-[#46514C]">
            <div>
              <h3 className="font-bold text-[#0E1A16]">
                Як працює подвійна конвертація та прямий крос-обмін?
              </h3>
              <p className="mt-1">
                Якщо ви здаєте євро в одній касі за гривню й купуєте долари в іншій, курс
                обчислюється як <code>купівля EUR / продаж USD</code>. У великих обмінних мережах
                часто діє окремий прямий крос-курс EUR/USD, який дозволяє заощадити на подвійному
                спреді.
              </p>
            </div>
            <div>
              <h3 className="font-bold text-[#0E1A16]">
                Чому готівковий крос-курс відрізняється від НБУ?
              </h3>
              <p className="mt-1">
                Офіційний курс НБУ розраховується за результатами безготівкового міжбанку, тоді як
                готівкові каси враховують локальний попит і витрати на інкасацію готівки.
              </p>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter cities={cities} />
    </div>
  );
}
