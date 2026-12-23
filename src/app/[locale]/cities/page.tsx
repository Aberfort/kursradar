import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { ChevronRight, Globe2, Mail } from 'lucide-react';
import { getCityMarketSummaries } from '@/lib/data/city-summaries';
import { CityMatrixSection } from '@/components/home/CityMatrixSection';
import { buildPageMetadata, safeJsonLd } from '@/lib/seo';

export const revalidate = 1800;

export const metadata: Metadata = buildPageMetadata({
 title: 'Усі міста України — курс валют в обмінниках',
 description:
 'Повний каталог 30 міст України на КурсРадар: порівнюйте готівкові курси долара, євро та злотого в обмінниках Києва, Львова, Одеси, Дніпра, Харкова та обласних центрів.',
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
 dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
 />
 {/* Breadcrumbs */}
 <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-kr-muted">
 <Link href="/" className="hover:text-kr-accent">
 Головна
 </Link>
 <ChevronRight className="h-3.5 w-3.5 opacity-60" />
 <span className="font-semibold text-kr-text">Усі міста України</span>
 </nav>

 {/* Editorial Dark Hero */}
 <section className="relative overflow-hidden rounded-md border border-kr-border bg-kr-surface px-6 py-9 text-kr-text sm:px-10">
 <div
 aria-hidden="true"
 className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-kr-accent/10 blur-3xl"
 />

 <div className="relative max-w-3xl">
 <span className="inline-flex items-center gap-2 rounded-full border border-kr-accent/40 bg-kr-accent/10 px-3.5 py-1 text-xs font-semibold text-kr-accent">
 <Globe2 className="h-3.5 w-3.5" />
 Географія моніторингу
 </span>
 <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
 Усі міста України з{' '}
 <span className="text-kr-accent">живими курсами обмінників</span>
 </h1>
 <p className="mt-3 text-sm leading-relaxed text-kr-muted sm:text-base">
 Оберіть ваше місто, щоб порівняти роздрібні й оптові курси легальних пунктів
 обміну на карті, надіслати запит на підтвердження курсу або налаштувати сповіщення в
 Telegram.
 </p>

 <div className="mt-6 flex flex-wrap gap-6 border-t border-kr-border pt-5">
 <div>
 <span className="block font-mono text-2xl font-extrabold tabular-nums text-kr-accent">
 {cities.length}
 </span>
 <span className="text-xs text-kr-muted">активних міст</span>
 </div>
 <div>
 <span className="block font-mono text-2xl font-extrabold tabular-nums text-white">
 {totalBranches}
 </span>
 <span className="text-xs text-kr-muted">пунктів обміну НФУ</span>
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
 <section className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-8">
 <div className="flex flex-wrap items-center justify-between gap-4">
 <div className="max-w-xl">
 <h2 className="text-lg font-extrabold text-kr-text">
 Не знайшли своє місто?
 </h2>
 <p className="mt-1 text-sm leading-relaxed text-kr-muted">
 Ми постійно підключаємо нові міста України та ліцензовані мережі обмінників.
 Напишіть нам — додамо ваше місто в пріоритетну чергу.
 </p>
 </div>
 <a
 href="mailto:kursradar.ua@gmail.com?subject=Додати місто на КурсРадар"
 className="inline-flex items-center gap-2 rounded-md bg-kr-surface px-4 py-2.5 text-sm font-extrabold text-kr-accent transition hover:bg-kr-surface"
 >
 <Mail className="h-4 w-4" />
 Запропонувати місто
 </a>
 </div>
 </section>
 </div>
 );
}
