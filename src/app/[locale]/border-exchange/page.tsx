import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { ArrowRight, Compass, MapPin, ShieldCheck, Wallet } from 'lucide-react';
import {
  getBenchmarks,
  getBranchesForCity,
  getCities,
} from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';
import { buildPageMetadata } from '@/lib/seo';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(/\/$/, '');

export const revalidate = 300;

export function generateStaticParams() {
  return [{ locale: 'uk' }];
}

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata({
    title: 'Обмін валют перед кордоном з Польщею та ЄС (PLN, EUR)',
    description:
      'Актуальні курси польського злотого (PLN) та євро (EUR) у прикордонних містах України — Львів (Шегині, Краківець, Рава-Руська), Луцьк (Ягодин, Устилуг), Ужгород, Чернівці.',
    path: '/border-exchange',
  });
}

const BORDER_HUBS: Array<{
  citySlug: string;
  checkpoints: string;
  direction: string;
  highlightCurrency: 'PLN' | 'EUR';
}> = [
  {
    citySlug: 'lviv',
    checkpoints: 'Шегині, Краківець, Рава-Руська, Грушів, Смільниця',
    direction: 'Польща (PLN / EUR)',
    highlightCurrency: 'PLN',
  },
  {
    citySlug: 'lutsk',
    checkpoints: 'Ягодин, Устилуг',
    direction: 'Польща (PLN / EUR)',
    highlightCurrency: 'PLN',
  },
  {
    citySlug: 'uzhhorod',
    checkpoints: 'Ужгород–Вишнє Нємецьке, Чоп (Тиса), Лужанка',
    direction: 'Словаччина та Угорщина (EUR)',
    highlightCurrency: 'EUR',
  },
  {
    citySlug: 'chernivtsi',
    checkpoints: 'Порубне–Сірет, Дяківці, Красноїльськ',
    direction: 'Румунія та ЄС (EUR)',
    highlightCurrency: 'EUR',
  },
  {
    citySlug: 'ivano-frankivsk',
    checkpoints: 'Транзит на Румунію, Угорщину та Польщу',
    direction: 'Західний напрямок (EUR / PLN)',
    highlightCurrency: 'EUR',
  },
];

export default async function BorderExchangePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [cities, benchmarks] = await Promise.all([getCities(), getBenchmarks()]);

  const nbuPln = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'PLN')?.buyRate ?? null;
  const nbuEur = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'EUR')?.buyRate ?? null;

  const hubRows = await Promise.all(
    BORDER_HUBS.map(async (hub) => {
      const city = cities.find((c) => c.slug === hub.citySlug);
      const branches = await getBranchesForCity({ citySlug: hub.citySlug });

      const bestFor = (code: 'PLN' | 'EUR') => {
        let bestBuy = 0;
        let bestSell = Number.POSITIVE_INFINITY;
        let bestSellNet = '';
        let bestSellNetSlug = '';

        for (const b of branches) {
          const r = b.rates.find((item) => item.currencyCode === code);
          if (!r) continue;
          if (r.buyRate > bestBuy) bestBuy = r.buyRate;
          if (r.sellRate > 0 && r.sellRate < bestSell) {
            bestSell = r.sellRate;
            bestSellNet = b.networkName;
            bestSellNetSlug = b.networkSlug;
          }
        }

        return bestBuy > 0 && Number.isFinite(bestSell)
          ? { bestBuy, bestSell, bestSellNet, bestSellNetSlug }
          : null;
      };

      return {
        ...hub,
        cityNameUk: city?.nameUk ?? hub.citySlug,
        cityNameLocativeUk: city?.nameLocativeUk ?? '',
        branchCount: branches.length,
        networkCount: new Set(branches.map((b) => b.networkSlug)).size,
        pln: bestFor('PLN'),
        eur: bestFor('EUR'),
      };
    })
  );

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Головна', item: `${SITE_URL}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Обмін валют перед кордоном',
            item: `${SITE_URL}/border-exchange`,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Де вигідніше купувати злоті (PLN) — у Львові/Луцьку чи безпосередньо на кордоні (Шегині, Краківець, Ягодин)?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'У більшості випадків курс у великих мережах Львова та Луцька вигідніший на 1–3%, ніж у пунктах безпосередньо біля КПП (Шегині, Краківець, Рава-Руська, Ягодин), через вищу конкуренцію в обласних центрах.',
            },
          },
          {
            '@type': 'Question',
            name: 'Чи варто везти готівкову гривню в Польщу для обміну в польських канторах?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Зазвичай обмін готівкової гривні в польських канторах відбувається з великим спредом. Економніше купити злоті (PLN) або євро (EUR) в Україні перед виїздом або розраховуватися гривневою карткою українського банку.',
            },
          },
          {
            '@type': 'Question',
            name: 'Яку суму готівки можна вивезти за кордон без письмового декларування?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Без письмового декларування на митниці дозволено переміщувати готівкову валюту в еквіваленті до 10 000 євро на одну особу за офіційним курсом НБУ на день перетину кордону.',
            },
          },
        ],
      },
    ],
  };

  return (
    <div className="bg-[#F6F5F0] text-[#0E1A16]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <nav aria-label="Хлібні крихти" className="mb-4 text-xs text-[#5A6560]">
          <Link href="/" className="hover:text-[#0E1A16]">
            Головна
          </Link>
          <span className="mx-2">/</span>
          <span className="font-semibold text-[#0E1A16]">Обмін валют перед кордоном</span>
        </nav>

        <header className="rounded-3xl bg-[#0E1A16] p-7 text-[#F6F5F0] sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C8F169]/30 bg-[#C8F169]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C8F169]">
            <Compass className="h-3.5 w-3.5" />
            Шегині • Краківець • Ягодин • Ужгород • Порубне
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Курс злотого (PLN) та євро (EUR) перед кордоном
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#C9D2CE]">
            Порівняйте актуальні готівкові курси в прикордонних обласних центрах України до
            перетину КПП. У Львові, Луцьку, Ужгороді та Чернівцях конкуренція між мережами зазвичай
            дає вужчий спред, ніж на самих пунктах пропуску.
          </p>

          {(nbuPln || nbuEur) && (
            <div className="mt-6 flex flex-wrap gap-4 border-t border-white/10 pt-5 text-xs">
              {nbuPln && (
                <div>
                  <span className="text-[#9BA8A2]">Офіційний НБУ PLN: </span>
                  <strong className="font-mono text-sm tabular-nums text-[#C8F169]">
                    {formatRate(nbuPln)} ₴
                  </strong>
                </div>
              )}
              {nbuEur && (
                <div>
                  <span className="text-[#9BA8A2]">Офіційний НБУ EUR: </span>
                  <strong className="font-mono text-sm tabular-nums text-[#C8F169]">
                    {formatRate(nbuEur)} ₴
                  </strong>
                </div>
              )}
            </div>
          )}
        </header>

        {/* Live Border Hubs Comparison */}
        <section className="mt-8 space-y-4">
          {hubRows.map((hub) => (
            <article
              key={hub.citySlug}
              className="rounded-3xl border border-[#E4E2D9] bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFECE4] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#0F4C3A]" />
                    <h2 className="text-xl font-extrabold text-[#0E1A16]">{hub.cityNameUk}</h2>
                    <span className="rounded-lg bg-[#F6F5F0] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#5A6560]">
                      {hub.networkCount}{' '}
                      {hub.networkCount === 1
                        ? 'мережа'
                        : hub.networkCount < 5
                          ? 'мережі'
                          : 'мереж'}{' '}
                      • {hub.branchCount} точок
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#5A6560]">
                    <strong className="text-[#0E1A16]">КПП:</strong> {hub.checkpoints}
                  </p>
                </div>
                <span className="rounded-xl border border-[#0F4C3A]/20 bg-[#F3F8F5] px-3 py-1 text-xs font-bold text-[#0F4C3A]">
                  {hub.direction}
                </span>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {/* PLN Box */}
                <div className="rounded-2xl border border-[#E4E2D9] bg-[#F6F5F0]/70 p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold uppercase text-[#0E1A16]">
                      Польський злотий (PLN)
                    </span>
                    <Link
                      href={`/${hub.citySlug}/pln`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0F4C3A] hover:underline"
                    >
                      Усі каси PLN <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                  {hub.pln ? (
                    <div className="mt-2.5 space-y-1">
                      <p className="font-mono text-lg font-extrabold tabular-nums text-[#0F4C3A]">
                        {formatRate(hub.pln.bestBuy)} / {formatRate(hub.pln.bestSell)} ₴
                      </p>
                      <p className="text-xs text-[#5A6560]">
                        1 000 PLN у касі ≈{' '}
                        <strong className="font-mono tabular-nums text-[#0E1A16]">
                          {Math.round(hub.pln.bestSell * 1000).toLocaleString('uk-UA')} ₴
                        </strong>{' '}
                        (
                        <Link
                          href={`/network/${hub.pln.bestSellNetSlug}`}
                          className="underline decoration-[#0F4C3A]/40 hover:text-[#0F4C3A]"
                        >
                          {hub.pln.bestSellNet}
                        </Link>
                        )
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-[#5A6560]">Дані оновлюються</p>
                  )}
                </div>

                {/* EUR Box */}
                <div className="rounded-2xl border border-[#E4E2D9] bg-[#F6F5F0]/70 p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold uppercase text-[#0E1A16]">
                      Євро (EUR)
                    </span>
                    <Link
                      href={`/${hub.citySlug}/eur`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0F4C3A] hover:underline"
                    >
                      Усі каси EUR <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                  {hub.eur ? (
                    <div className="mt-2.5 space-y-1">
                      <p className="font-mono text-lg font-extrabold tabular-nums text-[#0F4C3A]">
                        {formatRate(hub.eur.bestBuy)} / {formatRate(hub.eur.bestSell)} ₴
                      </p>
                      <p className="text-xs text-[#5A6560]">
                        1 000 EUR у касі ≈{' '}
                        <strong className="font-mono tabular-nums text-[#0E1A16]">
                          {Math.round(hub.eur.bestSell * 1000).toLocaleString('uk-UA')} ₴
                        </strong>{' '}
                        (
                        <Link
                          href={`/network/${hub.eur.bestSellNetSlug}`}
                          className="underline decoration-[#0F4C3A]/40 hover:text-[#0F4C3A]"
                        >
                          {hub.eur.bestSellNet}
                        </Link>
                        )
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-[#5A6560]">Дані оновлюються</p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </section>

        {/* Practical border tips */}
        <section className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E4E2D9] bg-white p-6">
            <Wallet className="h-5 w-5 text-[#0F4C3A]" />
            <h2 className="mt-3 text-base font-extrabold text-[#0E1A16]">
              Чому вигідніше міняти до КПП?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#5A6560]">
              У прикордонних селах і польських канторах біля переходу спред на гривню може сягати
              3–6%. У Львові, Луцьку, Ужгороді та Чернівцях різниця між купівлею та продажем
              зазвичай складає 1–1.5%. Для сум від 1 000 EUR/USD запитуйте оптовий курс.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E4E2D9] bg-white p-6">
            <ShieldCheck className="h-5 w-5 text-[#0F4C3A]" />
            <h2 className="mt-3 text-base font-extrabold text-[#0E1A16]">
              Митний ліміт без декларування
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#5A6560]">
              Фізична особа може переміщувати через кордон готівку до 10 000 EUR (в еквіваленті за
              курсом НБУ) без письмової декларації. Якщо сума більша — потрібне декларування та
              документи про походження коштів.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
