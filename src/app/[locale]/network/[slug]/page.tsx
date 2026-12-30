import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { Building2, ChevronRight, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import { getNetworkDetailBySlug } from '@/lib/data/networks';
import { buildPageMetadata, safeJsonLd, truncateAtWord } from '@/lib/seo';
import { formatRate } from '@/lib/utils';

export const revalidate = 1800;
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
 image: `${siteUrl}/opengraph-image`,
 ...(network.website ? { sameAs: [network.website] } : {}),
 areaServed: cityGroups.map((g) => g.cityNameUk),
 },
 {
 '@type': 'BreadcrumbList',
 itemListElement: [
 { '@type': 'ListItem', position: 1, name: 'Головна', item: `${siteUrl}/` },
 { '@type': 'ListItem', position: 2, name: 'Мережі обмінників', item: `${siteUrl}/networks` },
 {
 '@type': 'ListItem',
 position: 3,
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
 dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
 />

 <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-kr-muted">
 <Link href="/" className="hover:text-kr-accent">
 Головна
 </Link>
 <ChevronRight className="h-3.5 w-3.5 opacity-60" />
 <Link href="/networks" className="hover:text-kr-accent">
 Мережі обмінників
 </Link>
 <ChevronRight className="h-3.5 w-3.5 opacity-60" />
 <span className="font-semibold text-kr-text">{network.name}</span>
 </nav>

 {/* Hero Header */}
 <section className="kr-card rounded-2xl p-6 text-kr-text sm:p-8">
 <div className="flex flex-wrap items-start justify-between gap-4">
 <div className="max-w-2xl">
 <span className="inline-flex rounded-full bg-kr-accent-soft px-3 py-1 text-xs font-semibold text-kr-accent">
 Мережа пунктів обміну • {network.branchCount} відділень у {network.cityCount} містах
 </span>
 <h1 className="mt-3 text-3xl font-bold tracking-tight text-kr-text sm:text-4xl">
 Курс валют у мережі {network.name}
 </h1>
 {network.legalEntity && (
 <p className="mt-2 text-sm text-kr-muted">Юрособа: {network.legalEntity}</p>
 )}
 </div>

 <div className="flex flex-wrap items-center gap-2">
 {network.nbuRegistryVerified && network.nbuRegistryCheckedAt ? (
 <a
 href="https://bank.gov.ua/ua/supervision/ree-pov"
 target="_blank"
 rel="noopener noreferrer"
 className="inline-flex items-center gap-1.5 rounded-xl border border-kr-accent/35 bg-kr-accent-soft px-3.5 py-2 text-xs font-semibold text-kr-accent"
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
 className="inline-flex items-center gap-1.5 rounded-xl border border-kr-border bg-kr-bg px-3.5 py-2 text-xs font-semibold text-kr-muted transition hover:border-kr-accent hover:text-kr-text"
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
 className="kr-press inline-flex items-center gap-1.5 rounded-xl bg-kr-primary px-4 py-2 text-xs font-semibold text-kr-primary-ink hover:opacity-90"
 >
 Офіційний сайт
 <ExternalLink className="h-3.5 w-3.5" />
 </a>
 )}
 </div>
 </div>
 </section>

 {/* City-by-city rates table */}
 <section className="space-y-5">
 <h2 className="text-2xl font-bold tracking-tight text-kr-text">
 Актуальні курси та відділення по містах
 </h2>

 <div className="grid gap-5 md:grid-cols-2">
 {cityGroups.map((group) => {
 const first = group.branches[0];
 const usd = first?.rates.find((r) => r.currencyCode === 'USD');
 const eur = first?.rates.find((r) => r.currencyCode === 'EUR');
 const pln = first?.rates.find((r) => r.currencyCode === 'PLN');

 return (
 <div
 key={group.citySlug}
 className="kr-card rounded-2xl p-5 sm:p-6"
 >
 <div className="flex items-center justify-between gap-2 border-b border-kr-border pb-3.5">
 <div>
 <Link
 href={`/${group.citySlug}/usd`}
 className="text-lg font-bold text-kr-text transition hover:text-kr-accent"
 >
 {group.cityNameUk}
 </Link>
 <p className="text-xs text-kr-muted">
 Відділень у каталозі: {group.branches.length}
 </p>
 </div>
 <Link
 href={`/${group.citySlug}/usd`}
 className="kr-press rounded-xl bg-kr-surface-muted px-3 py-1.5 text-xs font-semibold text-kr-accent hover:bg-kr-accent-soft"
 >
 Усі обмінники міста →
 </Link>
 </div>

 {/* Snapshot rates */}
 <div className="mt-4 grid grid-cols-3 gap-2.5">
 {[
 { code: 'USD', r: usd },
 { code: 'EUR', r: eur },
 { code: 'PLN', r: pln },
 ].map(({ code, r }) => (
 <div
 key={code}
 className="rounded-xl border border-kr-border bg-kr-bg px-3 py-2.5"
 >
 <span className="block font-mono text-[11px] font-semibold text-kr-muted">
 {code}
 </span>
 {r ? (
 <span className="mt-1 block font-mono text-sm font-bold tabular-nums text-kr-text">
 {formatRate(r.buyRate)} / {formatRate(r.sellRate)}
 </span>
 ) : (
 <span className="mt-1 block font-mono text-sm text-kr-muted">—</span>
 )}
 </div>
 ))}
 </div>

 {/* Branch list */}
 <ul className="mt-4 space-y-2">
 {group.branches.map((b) => (
 <li
 key={b.id}
 className="flex items-center justify-between gap-2 rounded-xl border border-kr-border/70 bg-kr-bg px-3.5 py-2.5 text-xs transition hover:border-kr-accent/50"
 >
 <span className="flex items-center gap-1.5 font-medium text-kr-text">
 <MapPin className="h-3.5 w-3.5 shrink-0 text-kr-accent" />
 {b.addressUk}
 </span>
 <Link
 href={`/${b.citySlug}/branch/${b.slug}`}
 className="shrink-0 font-semibold text-kr-accent hover:underline"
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
