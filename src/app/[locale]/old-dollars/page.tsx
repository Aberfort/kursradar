import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { Banknote, CheckCircle2, Info, MapPin, ShieldCheck } from 'lucide-react';
import {
  getBenchmarks,
  getBranchesForCity,
  getCities,
} from '@/lib/data/repository';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { formatRate } from '@/lib/utils';
import { buildPageMetadata } from '@/lib/seo';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(/\/$/, '');

export const revalidate = 300;

export function generateStaticParams() {
  return [{ locale: 'uk' }];
}

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata({
    title: 'Де обміняти старі долари (1996–2006) та зношені купюри | КурсРадар',
    description:
      'Перелік обмінників у Києві, Харкові, Одесі, Львові та Дніпрі, які працюють зі старими («білими») та зношеними купюрами USD. Правила НБУ та живі курси.',
    path: '/old-dollars',
  });
}

export default async function OldDollarsPage({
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

  const cityGroups = await Promise.all(
    activeCities.map(async (city) => {
      const branches = await getBranchesForCity({ citySlug: city.slug });
      const oldBillBranches = branches.filter((b) => Boolean(b.features?.old_bills));
      return { city, branches: oldBillBranches };
    })
  );

  const groupsWithBranches = cityGroups.filter((g) => g.branches.length > 0);
  const totalBranches = groupsWithBranches.reduce((acc, g) => acc + g.branches.length, 0);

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
            name: 'Старі та пошкоджені купюри',
            item: `${SITE_URL}/old-dollars`,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Чи дійсні в Україні долари 1996, 2001, 2003 та 2006 років?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Так. Згідно з Постановою Правління НБУ № 75 від 20.06.2023, усі справжні банкноти долара США, випущені з 1914 року, є законним платіжним засобом. Банкам і ліцензованим обмінникам заборонено відмовляти в обміні через рік емісії або встановлювати додаткову комісію за «білі» купюри без значних пошкоджень.',
            },
          },
          {
            '@type': 'Question',
            name: 'Які купюри вважаються значно зношеними і йдуть на інкасо?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'На інкасо (обмін із комісією банку) приймаються банкноти із серйозними пошкодженнями: розірвані на частини, обпалені, з плямами, що перекривають захисні елементи, пошкодженим портретом або втратою понад 45% площі.',
            },
          },
          {
            '@type': 'Question',
            name: 'Чим відрізняються «білі» та «сині» долари?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: '«Синіми» називають банкноти $100 зразка 2013 року з 3D-захисною стрічкою. «Білими» — купюри попередніх серій (1996–2006 років). Офіційно вони мають однакову номінальну вартість, але на готівковому ринку частина кас публікує окреме котирування для купюр до 2009 року.',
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader cities={cities} benchmarks={benchmarks} />

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <nav aria-label="Хлібні крихти" className="mb-4 text-xs text-[#5A6560]">
          <Link href="/" className="hover:text-[#0E1A16]">
            Головна
          </Link>
          <span className="mx-2">/</span>
          <span className="font-semibold text-[#0E1A16]">Старі та пошкоджені купюри</span>
        </nav>

        <header className="rounded-3xl bg-[#0E1A16] p-7 text-[#F6F5F0] sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C8F169]/30 bg-[#C8F169]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C8F169]">
            <Banknote className="h-3.5 w-3.5" />
            Постанова НБУ № 75 • {totalBranches} відділень у каталозі
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Обмін старих («білих») та зношених доларів в Україні
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#C9D2CE]">
            Список обмінних пунктів у великих містах України, які заявляють роботу з купюрами
            старих серій (1996–2006 рр.) та зношеними банкнотами. Перед візитом уточнюйте курс
            та стан купюр безпосередньо в касі.
          </p>
        </header>

        {/* NBU Rules Summary */}
        <section className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E4E2D9] bg-white p-5">
            <ShieldCheck className="h-5 w-5 text-[#0F4C3A]" />
            <h2 className="mt-3 text-sm font-extrabold text-[#0E1A16]">
              Рік випуску не обмежує обмін
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5A6560]">
              За правилами НБУ справжні долари США будь-якого року емісії (1996, 2001, 2003, 2006)
              без ознак значного зношення підлягають обміну на загальних умовах.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E4E2D9] bg-white p-5">
            <CheckCircle2 className="h-5 w-5 text-[#0F4C3A]" />
            <h2 className="mt-3 text-sm font-extrabold text-[#0E1A16]">
              Незначні потертості — норма
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5A6560]">
              Дрібні написи, потертості фарби, сліди згинів чи проколи до 1 мм не є підставою для
              відмови або відправки купюри на інкасо.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E4E2D9] bg-white p-5">
            <Info className="h-5 w-5 text-[#0F4C3A]" />
            <h2 className="mt-3 text-sm font-extrabold text-[#0E1A16]">
              Коли потрібне інкасо
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5A6560]">
              Розірвані, обпалені, залиті фарбою або уражені пліснявою банкноти приймають на інкасо
              в уповноважених банках та спеціалізованих пунктах із комісією.
            </p>
          </div>
        </section>

        {/* Live branches by city */}
        <section className="mt-10 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#0F4C3A]">
                Живий каталог
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0E1A16]">
                Обмінники, що працюють зі старими купюрами
              </h2>
            </div>
            <Link
              href="/kyiv/usd"
              className="text-xs font-bold text-[#0F4C3A] underline-offset-4 hover:underline"
            >
              Відкрити фільтр «Старі купюри» у Києві →
            </Link>
          </div>

          {groupsWithBranches.map(({ city, branches }) => {
            // Групуємо по мережі в межах міста для компактності
            const byNetwork = new Map<
              string,
              {
                networkName: string;
                networkSlug: string;
                count: number;
                sampleBranchSlug: string;
                sampleAddress: string;
                usdBuy: number | null;
                usdSell: number | null;
              }
            >();

            for (const b of branches) {
              const usd = b.rates.find((r) => r.currencyCode === 'USD');
              const existing = byNetwork.get(b.networkSlug);
              if (!existing) {
                byNetwork.set(b.networkSlug, {
                  networkName: b.networkName,
                  networkSlug: b.networkSlug,
                  count: 1,
                  sampleBranchSlug: b.slug,
                  sampleAddress: b.addressUk,
                  usdBuy: usd?.buyRate ?? null,
                  usdSell: usd?.sellRate ?? null,
                });
              } else {
                existing.count += 1;
                if (usd && (!existing.usdBuy || usd.buyRate > existing.usdBuy)) {
                  existing.usdBuy = usd.buyRate;
                }
                if (usd && (!existing.usdSell || usd.sellRate < existing.usdSell)) {
                  existing.usdSell = usd.sellRate;
                }
              }
            }

            const networkRows = [...byNetwork.values()];

            return (
              <div
                key={city.slug}
                className="rounded-3xl border border-[#E4E2D9] bg-white p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE4] pb-4">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#0F4C3A]" />
                    <h3 className="text-lg font-extrabold text-[#0E1A16]">
                      {city.nameUk}{' '}
                      <span className="font-mono text-xs font-semibold text-[#5A6560]">
                        ({branches.length} відділень)
                      </span>
                    </h3>
                  </div>
                  <Link
                    href={`/${city.slug}/usd`}
                    className="text-xs font-bold text-[#0F4C3A] underline-offset-4 hover:underline"
                  >
                    Усі курси USD {city.nameLocativeUk} →
                  </Link>
                </div>

                <div className="mt-4 divide-y divide-[#EFECE4]">
                  {networkRows.map((net) => (
                    <div
                      key={net.networkSlug}
                      className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                    >
                      <div>
                        <Link
                          href={`/network/${net.networkSlug}`}
                          className="text-sm font-extrabold text-[#0E1A16] hover:text-[#0F4C3A]"
                        >
                          {net.networkName}
                        </Link>
                        <span className="ml-2 rounded-lg bg-[#F6F5F0] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#5A6560]">
                          {net.count} {net.count === 1 ? 'точка' : net.count < 5 ? 'точки' : 'точок'}
                        </span>
                        <p className="mt-0.5 text-xs text-[#5A6560]">{net.sampleAddress}</p>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <span className="block font-mono text-[10px] uppercase text-[#5A6560]">
                            USD купівля / продаж
                          </span>
                          <span className="font-mono text-sm font-extrabold tabular-nums text-[#0F4C3A]">
                            {net.usdBuy && net.usdSell
                              ? `${formatRate(net.usdBuy)} / ${formatRate(net.usdSell)} ₴`
                              : 'Уточнюйте в касі'}
                          </span>
                        </div>
                        <Link
                          href={`/${city.slug}/branch/${net.sampleBranchSlug}`}
                          className="rounded-xl border border-[#D8D5C9] bg-[#F6F5F0] px-3 py-1.5 text-xs font-bold text-[#0E1A16] transition hover:border-[#0F4C3A] hover:bg-[#0E1A16] hover:text-[#C8F169]"
                        >
                          Детальніше
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </section>

        <p className="mt-8 rounded-2xl border border-[#E4E2D9] bg-white p-4 text-xs leading-relaxed text-[#5A6560]">
          Увага: умови прийому зношених купюр та можлива різниця між курсом нових («синіх») і
          старих («білих») банкнот встановлюються безпосередньо касою. Рекомендуємо зателефонувати
          до відділення перед візитом.
        </p>
      </main>

      <SiteFooter cities={cities} />
    </div>
  );
}
