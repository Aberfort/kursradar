import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import { CONVERTER_PAIRS, getConverterPageData } from '@/lib/data/converter-data';
import { CurrencyConverterClient } from '@/components/converter/CurrencyConverterClient';
import { buildBreadcrumbJsonLd, buildPageMetadata, safeJsonLd } from '@/lib/seo';

export const revalidate = 1800;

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
 <script
 type="application/ld+json"
 dangerouslySetInnerHTML={{
 __html: safeJsonLd(
 buildBreadcrumbJsonLd([
 { name: 'Головна', path: '/' },
 { name: 'Конвертер валют', path: '/converter' },
 ])
 ),
 }}
 />
 <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-kr-muted">
 <Link href="/" className="hover:text-kr-accent">
 Головна
 </Link>
 <ChevronRight className="h-3.5 w-3.5 opacity-60" />
 <span className="font-semibold text-kr-text">Конвертер валют</span>
 </nav>

 <div>
 <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-kr-accent">
 Живий калькулятор
 </span>
 <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-kr-text sm:text-4xl">
 Конвертер валют за реальним курсом обмінників України
 </h1>
 <p className="mt-2 max-w-2xl text-sm leading-relaxed text-kr-muted">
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
 <section className="rounded-md border border-kr-border bg-kr-surface p-6">
 <h2 className="text-sm font-extrabold uppercase tracking-wider text-kr-muted">
 Популярні напрямки конвертації
 </h2>
 <div className="mt-3 flex flex-wrap gap-2">
 {CONVERTER_PAIRS.map((pair) => (
 <Link
 key={pair.slug}
 href={`/converter/${pair.slug}`}
 className="rounded-md border border-kr-border bg-kr-bg px-3.5 py-2 text-xs font-bold text-kr-text transition hover:border-kr-accent hover:bg-kr-surface"
 >
 {pair.labelUk}
 </Link>
 ))}
 </div>
 </section>
 </div>
 );
}
