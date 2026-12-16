import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import { CONVERTER_PAIRS, getConverterPageData } from '@/lib/data/converter-data';
import { CurrencyConverterClient } from '@/components/converter/CurrencyConverterClient';
import { buildPageMetadata } from '@/lib/seo';

export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: 'Конвертер валют онлайн — курс НБУ, банків та обмінників України',
  description:
    'Онлайн конвертер долара (USD), євро (EUR), злотого (PLN), фунта (GBP) та франка (CHF) у гривню за реальним готівковим курсом обмінників України, НБУ, ПриватБанку та Monobank.',
  path: '/converter',
});

export default async function ConverterIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { currencies, benchmarks, cityRates } = await getConverterPageData();

  return (
    <div className="space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-[#5A6560]">
        <Link href="/" className="hover:text-[#0F4C3A]">
          Головна
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <span className="font-semibold text-[#0E1A16]">Конвертер валют</span>
      </nav>

      <div>
        <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
          Живий калькулятор
        </span>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0E1A16] sm:text-4xl">
          Конвертер валют за реальним курсом обмінників України
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5A6560]">
          Миттєвий перерахунок суми за найкращим готівковим курсом обмінників, офіційним
          курсом НБУ, ПриватБанку та Monobank.
        </p>
      </div>

      <CurrencyConverterClient
        currencies={currencies}
        initialCurrency="USD"
        benchmarks={benchmarks}
        cityRates={cityRates}
      />

      {/* SEO Links to dedicated pair pages */}
      <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#5A6560]">
          Популярні напрямки конвертації
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {CONVERTER_PAIRS.map((pair) => (
            <Link
              key={pair.slug}
              href={`/converter/${pair.slug}`}
              className="rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3.5 py-2 text-xs font-bold text-[#0E1A16] transition hover:border-[#0E1A16] hover:bg-white"
            >
              {pair.labelUk}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
