import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { ChevronRight, Globe2, Mail } from 'lucide-react';
import { getCityMarketSummaries } from '@/lib/data/city-summaries';
import { CityMatrixSection } from '@/components/home/CityMatrixSection';
import { buildPageMetadata } from '@/lib/seo';

export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: 'Усі міста України — курс валют в обмінниках',
  description:
    'Повний каталог 20 міст України на КурсРадар: порівнюйте готівкові курси долара, євро та злотого в обмінниках Києва, Львова, Одеси, Дніпра, Харкова та обласних центрів.',
  path: '/cities',
});

export default async function CitiesDirectoryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { cities, summaries } = await getCityMarketSummaries();
  const totalBranches = cities.reduce((acc, c) => acc + c.branchCount, 0);
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
  ).replace(/\/$/, '');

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
            name: 'Усі міста України',
            item: `${siteUrl}/cities`,
          },
        ],
      },
      {
        '@type': 'ItemList',
        name: 'Обмінники валют по містах України',
        numberOfItems: cities.length,
        itemListElement: cities.map((c, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: `Курс валют ${c.nameLocativeUk}`,
          url: `${siteUrl}/${c.slug}/usd`,
        })),
      },
    ],
  };

  return (
    <div className="space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-[#5A6560]">
        <Link href="/" className="hover:text-[#0F4C3A]">
          Головна
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <span className="font-semibold text-[#0E1A16]">Усі міста України</span>
      </nav>

      {/* Editorial Dark Hero */}
      <section className="relative overflow-hidden rounded-[28px] border border-[#1E332B] bg-[#0E1A16] px-6 py-9 text-[#F6F5F0] shadow-xl sm:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#C8F169]/10 blur-3xl"
        />

        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#C8F169]/30 bg-[#C8F169]/10 px-3.5 py-1 text-xs font-semibold text-[#C8F169]">
            <Globe2 className="h-3.5 w-3.5" />
            Географія моніторингу
          </span>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
            Усі міста України з{' '}
            <span className="text-[#C8F169]">живими курсами обмінників</span>
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#B4C1BB] sm:text-base">
            Оберіть ваше місто, щоб порівняти роздрібні й оптові курси легальних пунктів
            обміну на карті, надіслати запит на підтвердження курсу або налаштувати сповіщення в
            Telegram.
          </p>

          <div className="mt-6 flex flex-wrap gap-6 border-t border-white/10 pt-5">
            <div>
              <span className="block font-mono text-2xl font-extrabold tabular-nums text-[#C8F169]">
                {cities.length}
              </span>
              <span className="text-xs text-[#9BA8A2]">активних міст</span>
            </div>
            <div>
              <span className="block font-mono text-2xl font-extrabold tabular-nums text-white">
                {totalBranches}
              </span>
              <span className="text-xs text-[#9BA8A2]">пунктів обміну НФУ</span>
            </div>
          </div>
        </div>
      </section>

      {/* Full Searchable & Sortable Directory */}
      <CityMatrixSection
        summaries={summaries}
        initialLimit={null}
        showSortControls={true}
        eyebrow="Каталог міст"
        heading={`Показано всі ${summaries.length} міст`}
      />

      {/* Missing city CTA */}
      <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="text-lg font-extrabold text-[#0E1A16]">
              Не знайшли своє місто?
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[#5A6560]">
              Ми постійно підключаємо нові міста України та ліцензовані мережі обмінників.
              Напишіть нам — додамо ваше місто в пріоритетну чергу.
            </p>
          </div>
          <a
            href="mailto:kursradar.ua@gmail.com?subject=Додати місто на КурсРадар"
            className="inline-flex items-center gap-2 rounded-xl bg-[#0E1A16] px-4 py-2.5 text-sm font-extrabold text-[#C8F169] transition hover:bg-[#13231E]"
          >
            <Mail className="h-4 w-4" />
            Запропонувати місто
          </a>
        </div>
      </section>
    </div>
  );
}
