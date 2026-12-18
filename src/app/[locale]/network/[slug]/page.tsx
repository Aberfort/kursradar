import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { Building2, ChevronRight, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import { getNetworkDetailBySlug } from '@/lib/data/networks';
import { buildPageMetadata, truncateAtWord } from '@/lib/seo';
import { formatRate } from '@/lib/utils';

export const revalidate = 300;
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const network = await getNetworkDetailBySlug(slug);
  if (!network) return {};

  const usdSells = network.branches
    .map((b) => b.rates.find((r) => r.currencyCode === 'USD')?.sellRate)
    .filter((v): v is number => typeof v === 'number');
  const minUsd = usdSells.length ? Math.min(...usdSells) : null;

  const rawTitle = minUsd
    ? `Курс валют ${network.name} сьогодні — USD від ${formatRate(minUsd)} ₴`
    : `Курс валют у мережі ${network.name} — відділення та адреси`;
  const rawDesc = `Актуальний готівковий курс валют (USD, EUR, PLN) у мережі ${network.name}: ${network.branchCount} відділень у ${network.cityCount} містах України. Адреси, опт та дата звірки НБУ.`;

  return buildPageMetadata({
    title: truncateAtWord(rawTitle, 52),
    description: truncateAtWord(rawDesc, 155),
    path: `/network/${network.slug}`,
  });
}

export default async function NetworkDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const network = await getNetworkDetailBySlug(slug);
  if (!network) notFound();

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(
    /\/$/,
    ''
  );

  // Групуємо відділення по містах
  const byCity = new Map<
    string,
    { citySlug: string; cityNameUk: string; branches: typeof network.branches }
  >();
  for (const b of network.branches) {
    const existing = byCity.get(b.citySlug);
    if (existing) {
      existing.branches.push(b);
    } else {
      byCity.set(b.citySlug, {
        citySlug: b.citySlug,
        cityNameUk: b.cityNameUk,
        branches: [b],
      });
    }
  }
  const cityGroups = Array.from(byCity.values()).sort(
    (a, b) => b.branches.length - a.branches.length
  );

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'FinancialService',
        name: network.name,
        url: `${siteUrl}/network/${network.slug}`,
        ...(network.website ? { sameAs: [network.website] } : {}),
        areaServed: cityGroups.map((g) => g.cityNameUk),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Головна', item: `${siteUrl}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: network.name,
            item: `${siteUrl}/network/${network.slug}`,
          },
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

      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-[#5A6560]">
        <Link href="/" className="hover:text-[#0F4C3A]">
          Головна
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <span className="font-semibold text-[#0E1A16]">{network.name}</span>
      </nav>

      {/* Hero Header (Brandbook #0E1A16 / #C8F169) */}
      <section className="rounded-[28px] border border-[#1E332B] bg-[#0E1A16] p-6 text-[#F6F5F0] shadow-lg sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#C8F169]">
              Мережа пунктів обміну • {network.branchCount} відділень у {network.cityCount} містах
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              Курс валют у мережі {network.name}
            </h1>
            {network.legalEntity && (
              <p className="mt-2 text-xs text-[#9BA8A2]">Юрособа: {network.legalEntity}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {network.nbuRegistryVerified && network.nbuRegistryCheckedAt ? (
              <a
                href="https://bank.gov.ua/ua/supervision/ree-pov"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F169]/35 bg-[#C8F169]/12 px-3.5 py-2 text-xs font-bold text-[#C8F169]"
              >
                <ShieldCheck className="h-4 w-4" />
                Є в реєстрі ПОВ НБУ •{' '}
                {new Intl.DateTimeFormat('uk-UA', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  timeZone: 'Europe/Kyiv',
                }).format(new Date(network.nbuRegistryCheckedAt))}
              </a>
            ) : (
              <a
                href="https://bank.gov.ua/ua/supervision/ree-pov"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-[#C9D2CE]"
              >
                <Building2 className="h-4 w-4" />
                Реєстр ПОВ НБУ
                {network.nbuRegistryCheckedAt
                  ? ` • звірка ${new Intl.DateTimeFormat('uk-UA', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      timeZone: 'Europe/Kyiv',
                    }).format(new Date(network.nbuRegistryCheckedAt))}`
                  : ''}
              </a>
            )}
            {network.website && (
              <a
                href={network.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F169] px-3.5 py-2 text-xs font-extrabold text-[#0E1A16] transition hover:bg-[#d8fa88]"
              >
                Офіційний сайт
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </section>

      {/* City-by-city rates table */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-[#0E1A16]">
          Актуальні курси та відділення по містах
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          {cityGroups.map((group) => {
            const first = group.branches[0];
            const usd = first?.rates.find((r) => r.currencyCode === 'USD');
            const eur = first?.rates.find((r) => r.currencyCode === 'EUR');
            const pln = first?.rates.find((r) => r.currencyCode === 'PLN');

            return (
              <div
                key={group.citySlug}
                className="rounded-3xl border border-[#E4E2D9] bg-white p-5 sm:p-6"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#EFECE3] pb-3">
                  <div>
                    <Link
                      href={`/${group.citySlug}/usd`}
                      className="text-lg font-extrabold text-[#0E1A16] hover:text-[#0F4C3A]"
                    >
                      {group.cityNameUk}
                    </Link>
                    <p className="text-xs text-[#5A6560]">
                      Відділень у каталозі: {group.branches.length}
                    </p>
                  </div>
                  <Link
                    href={`/${group.citySlug}/usd`}
                    className="rounded-xl bg-[#F6F5F0] px-3 py-1.5 text-xs font-bold text-[#0F4C3A] hover:bg-[#EFECE3]"
                  >
                    Усі обмінники міста →
                  </Link>
                </div>

                {/* Snapshot rates */}
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {[
                    { code: 'USD', r: usd },
                    { code: 'EUR', r: eur },
                    { code: 'PLN', r: pln },
                  ].map(({ code, r }) => (
                    <div
                      key={code}
                      className="rounded-xl border border-[#EFECE3] bg-[#F6F5F0] px-3 py-2"
                    >
                      <span className="block font-mono text-[10px] font-bold text-[#5A6560]">
                        {code}
                      </span>
                      {r ? (
                        <span className="mt-0.5 block font-mono text-xs font-extrabold tabular-nums text-[#0E1A16]">
                          {formatRate(r.buyRate)} / {formatRate(r.sellRate)}
                        </span>
                      ) : (
                        <span className="mt-0.5 block font-mono text-xs text-[#8C9A94]">—</span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Branch list */}
                <ul className="mt-4 space-y-2">
                  {group.branches.map((b) => (
                    <li
                      key={b.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F5F0]/70 px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-1.5 font-medium text-[#0E1A16]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0F4C3A]" />
                        {b.addressUk}
                      </span>
                      <Link
                        href={`/${b.citySlug}/branch/${b.slug}`}
                        className="shrink-0 font-bold text-[#0F4C3A] hover:underline"
                      >
                        Детальніше →
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
