import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import {
 ArrowLeft,
 BadgeCheck,
 Building2,
 Clock,
 MapPin,
 ShieldCheck,
 Zap,
} from 'lucide-react';
import { getBranchBySlug, getBranchesForCity } from '@/lib/data/repository';
import { getApprovedReviewsForBranch } from '@/lib/data/reviews';
import { buildPageMetadata, safeJsonLd, truncateAtWord } from '@/lib/seo';
import { calculateDistanceMeters, formatDistance, formatFreshnessUk, isBranchOpenNow } from '@/lib/geo';
import { formatRate } from '@/lib/utils';
import { BranchCalculator } from '@/components/branch/BranchCalculator';
import { BranchDetailActions } from '@/components/branch/BranchDetailActions';
import { BranchReviewsSection } from '@/components/branch/BranchReviewsSection';
import { ReportRateWidget } from '@/components/branch/ReportRateWidget';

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
 const branch = await getBranchBySlug(slug);
 if (!branch) return {};

 const usd = branch.rates.find((r) => r.currencyCode === 'USD');
 const eur = branch.rates.find((r) => r.currencyCode === 'EUR');
 const shortNet = branch.networkName.replace(/\s*\([^)]*\)/g, '').trim();

 const rawTitle = usd
 ? `${shortNet} ${branch.cityNameUk}, ${branch.addressUk} — USD ${formatRate(usd.buyRate)}/${formatRate(usd.sellRate)} ₴`
 : `Обмінник ${shortNet} ${branch.cityNameUk}, ${branch.addressUk} — курс валют`;
 const title = truncateAtWord(rawTitle, 58);
 const rawDesc = usd
 ? `Курс валют у ${branch.networkName} (${branch.cityNameUk}, ${branch.addressUk}): USD ${formatRate(usd.buyRate)}/${formatRate(usd.sellRate)} ₴${eur ? `, EUR ${formatRate(eur.buyRate)}/${formatRate(eur.sellRate)} ₴` : ''}. Графік роботи (${branch.workingHours.mon_fri}), опт і маршрут.`
 : `Актуальний курс валют, графік роботи та маршрут до відділення ${branch.networkName} (${branch.cityNameUk}, ${branch.addressUk}).`;
 const description = truncateAtWord(rawDesc, 158);

 return buildPageMetadata({
 title,
 description,
 path: `/${branch.citySlug}/branch/${branch.slug}`,
 });
}

export default async function BranchDetailPage({
 params,
}: {
 params: Promise<{ locale: string; city: string; slug: string }>;
}) {
 const { locale, city, slug } = await params;
 setRequestLocale(locale);
 const branch = await getBranchBySlug(slug);
 if (!branch) notFound();
 if (branch.citySlug !== city.toLowerCase()) {
 permanentRedirect(`/${branch.citySlug}/branch/${branch.slug}`);
 }

 const [{ reviews, averageRating, reviewCount }, cityBranches] = await Promise.all([
 getApprovedReviewsForBranch(branch.id).catch(() => ({
 reviews: [],
 averageRating: null,
 reviewCount: 0,
 })),
 getBranchesForCity({ citySlug: branch.citySlug }).catch(() => []),
 ]);

 const nearbyBranches = cityBranches
 .filter((b) => b.id !== branch.id)
 .map((b) => ({
 branch: b,
 distanceM: calculateDistanceMeters(branch.lat, branch.lng, b.lat, b.lng),
 }))
 .sort((a, b) => a.distanceM - b.distanceM)
 .slice(0, 6);

 const shortNet = branch.networkName.replace(/\s*\([^)]*\)/g, '').trim();
 const usdRate = branch.rates.find((r) => r.currencyCode === 'USD');
 const eurRate = branch.rates.find((r) => r.currencyCode === 'EUR');
 const plnRate = branch.rates.find((r) => r.currencyCode === 'PLN');

 const branchFaqs = [
 {
 q: `Який сьогодні курс валют у ${shortNet} за адресою ${branch.addressUk} (${branch.cityNameUk})?`,
 a: usdRate
 ? `Сьогодні у відділенні ${branch.networkName} (${branch.cityNameUk}, ${branch.addressUk}) готівковий курс долара (USD) становить ${formatRate(usdRate.buyRate)} ₴ (купівля) та ${formatRate(usdRate.sellRate)} ₴ (продаж)${eurRate ? `, євро (EUR) — ${formatRate(eurRate.buyRate)} / ${formatRate(eurRate.sellRate)} ₴` : ''}${plnRate ? `, злотого (PLN) — ${formatRate(plnRate.buyRate)} / ${formatRate(plnRate.sellRate)} ₴` : ''}.`
 : `Перегляньте таблицю курсів вище або уточніть поточні котирування безпосередньо в касі за адресою ${branch.addressUk}.`,
 },
 {
 q: `Який графік роботи обмінника на ${branch.addressUk} (${branch.cityNameUk})?`,
 a: `Графік роботи пункту обміну ${branch.networkName} (${branch.addressUk}): Пн–Пт ${branch.workingHours.mon_fri === 'closed' ? 'вихідний' : branch.workingHours.mon_fri}, Сб ${branch.workingHours.sat === 'closed' ? 'вихідний' : branch.workingHours.sat}, Нд ${branch.workingHours.sun === 'closed' ? 'вихідний' : branch.workingHours.sun}.`,
 },
 {
 q: `Чи діє оптовий курс валют у відділенні на ${branch.addressUk}?`,
 a:
 usdRate?.wholesaleBuyRate && usdRate?.wholesaleSellRate
 ? `Так, у цьому відділенні діє оптовий курс від ${usdRate.wholesaleMinAmount} USD (${formatRate(usdRate.wholesaleBuyRate)} / ${formatRate(usdRate.wholesaleSellRate)} ₴). Для великих сум рекомендуємо попередньо забронювати курс або зателефонувати в касу.`
 : branch.features.wholesale
 ? 'Відділення підтримує оптовий обмін валют (зазвичай від 500–1000 USD або EUR). Точний оптовий тариф уточнюйте в касі перед візитом.'
 : 'Актуальні умови оптового обміну рекомендуємо уточнювати безпосередньо в касі відділення.',
 },
 ];

 const openInfo = isBranchOpenNow(branch.workingHours);
 const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${branch.lat},${branch.lng}`;
 const appleMapsUrl = `https://maps.apple.com/?daddr=${branch.lat},${branch.lng}`;

 const siteUrl = (
 process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
 ).replace(/\/$/, '');
 const branchUrl = `${siteUrl}/${branch.citySlug}/branch/${branch.slug}`;

 const jsonLd = {
 '@context': 'https://schema.org',
 '@graph': [
 {
 '@type': 'FinancialService',
 name: `${branch.networkName} — ${branch.addressUk}`,
 url: branchUrl,
 image: `${siteUrl}/opengraph-image`,
 priceRange: '$$',
 address: {
 '@type': 'PostalAddress',
 streetAddress: branch.addressUk,
 addressLocality: branch.cityNameUk,
 addressCountry: 'UA',
 },
 areaServed: branch.cityNameUk,
 geo: {
 '@type': 'GeoCoordinates',
 latitude: branch.lat,
 longitude: branch.lng,
 },
 openingHours: [
 branch.workingHours.mon_fri !== 'closed'
 ? `Mo-Fr ${branch.workingHours.mon_fri}`
 : null,
 branch.workingHours.sat !== 'closed' ? `Sa ${branch.workingHours.sat}` : null,
 branch.workingHours.sun !== 'closed' ? `Su ${branch.workingHours.sun}` : null,
 ].filter(Boolean),
 telephone: branch.phone ?? undefined,
 ...(averageRating != null && reviewCount > 0
 ? {
 aggregateRating: {
 '@type': 'AggregateRating',
 ratingValue: averageRating,
 reviewCount,
 bestRating: 5,
 worstRating: 1,
 },
 }
 : {}),
 },
 {
 '@type': 'BreadcrumbList',
 itemListElement: [
 { '@type': 'ListItem', position: 1, name: 'Головна', item: `${siteUrl}/` },
 {
 '@type': 'ListItem',
 position: 2,
 name: branch.cityNameUk,
 item: `${siteUrl}/${branch.citySlug}/usd`,
 },
 {
 '@type': 'ListItem',
 position: 3,
 name: `${branch.networkName} (${branch.addressUk})`,
 item: branchUrl,
 },
 ],
 },
 {
 '@type': 'FAQPage',
 mainEntity: branchFaqs.map((item) => ({
 '@type': 'Question',
 name: item.q,
 acceptedAnswer: { '@type': 'Answer', text: item.a },
 })),
 },
 ],
 };

 return (
 <div className="mx-auto max-w-4xl space-y-7">
 <script
 type="application/ld+json"
 dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
 />

 <Link
 href={`/${branch.citySlug}/usd`}
 className="inline-flex items-center gap-1.5 text-sm font-semibold text-kr-muted transition hover:text-kr-accent"
 >
 <ArrowLeft className="h-4 w-4" />
 Усі обмінники — {branch.cityNameUk}
 </Link>

 {/* Header Card */}
 <div className="kr-card rounded-2xl p-6 sm:p-7">
 <div className="flex flex-wrap items-start justify-between gap-4">
 <div>
 <div className="flex flex-wrap items-center gap-2">
 <h1 className="text-2xl font-bold leading-snug tracking-tight text-kr-text sm:text-3xl">
 Обмінник{' '}
 <Link
 href={`/network/${branch.networkSlug}`}
 className="transition hover:text-kr-accent"
 >
 {branch.networkName}
 </Link>
 <span className="font-normal text-kr-muted">
 {' '}
 — {branch.addressUk}, {branch.cityNameUk}
 </span>
 </h1>
 {branch.isVerified && (
 <span className="inline-flex items-center gap-1 rounded-full bg-kr-accent-soft px-3 py-1 text-xs font-semibold text-kr-accent">
 <BadgeCheck className="h-3.5 w-3.5" />
 Верифіковано
 </span>
 )}
 </div>

 <p className="mt-2.5 flex items-center gap-1.5 text-base font-medium text-kr-text">
 <MapPin className="h-4 w-4 text-kr-accent" />
 {branch.cityNameUk}, {branch.addressUk}
 </p>
 {branch.landmarkUk && (
 <p className="mt-1 text-sm text-kr-muted">{branch.landmarkUk}</p>
 )}
 </div>

 <span
 className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
 openInfo.isOpen
 ? 'bg-kr-accent-soft text-kr-accent'
 : 'bg-kr-danger/10 text-kr-danger'
 }`}
 >
 {openInfo.isOpen ? `Відчинено сьогодні: ${openInfo.todayHours}` : 'Зараз зачинено'}
 </span>
 </div>

 {/* Features */}
 <div className="mt-4 flex flex-wrap gap-2 text-xs">
 {branch.nbuRegistryVerified && branch.nbuRegistryCheckedAt ? (
 <a
 href="https://bank.gov.ua/ua/supervision/ree-pov"
 target="_blank"
 rel="noopener noreferrer"
 className="inline-flex items-center gap-1.5 rounded-full border border-kr-accent/30 bg-kr-accent-soft px-3 py-1 font-semibold text-kr-accent transition hover:border-kr-accent"
 >
 <ShieldCheck className="h-3.5 w-3.5 text-kr-accent" />
 Є в реєстрі ПОВ НБУ • перевірено{' '}
 {new Intl.DateTimeFormat('uk-UA', {
 day: '2-digit',
 month: '2-digit',
 year: 'numeric',
 }).format(new Date(branch.nbuRegistryCheckedAt))}
 </a>
 ) : (
 <a
 href="https://bank.gov.ua/ua/supervision/ree-pov"
 target="_blank"
 rel="noopener noreferrer"
 className="inline-flex items-center gap-1.5 rounded-full border border-kr-border bg-kr-bg px-3 py-1 font-medium text-kr-muted transition hover:border-kr-accent hover:text-kr-text"
 >
 <Building2 className="h-3.5 w-3.5 text-kr-muted" />
 {branch.legalEntity || branch.networkName}
 {branch.nbuRegistryCheckedAt
 ? ` • звірка НБУ ${new Intl.DateTimeFormat('uk-UA', {
 day: '2-digit',
 month: '2-digit',
 year: 'numeric',
 }).format(new Date(branch.nbuRegistryCheckedAt))}`
 : ''}
 </a>
 )}
 {branch.features.wholesale && (
 <span className="rounded-full bg-kr-accent-soft px-3 py-1 font-semibold text-kr-accent">
 Оптовий обмін
 </span>
 )}
 {branch.features.new_bills && (
 <span className="rounded-full border border-kr-border bg-kr-bg px-3 py-1 font-medium text-kr-text">
 Купюри нового зразка
 </span>
 )}
 {branch.features.generator && (
 <span className="inline-flex items-center gap-1 rounded-full border border-kr-accent/30 bg-kr-accent-soft px-3 py-1 font-semibold text-kr-accent">
 <Zap className="h-3.5 w-3.5" />
 Працює з генератором
 </span>
 )}
 </div>

 {/* Primary actions */}
 <BranchDetailActions
 branchId={branch.id}
 citySlug={branch.citySlug}
 fullAddress={`${branch.cityNameUk}, ${branch.addressUk}`}
 gmapsUrl={gmapsUrl}
 appleMapsUrl={appleMapsUrl}
 phone={branch.phone}
 shareUrl={branchUrl}
 shareText={(() => {
 const usd = branch.rates.find((r) => r.currencyCode === 'USD');
 return usd
 ? `${branch.networkName} (${branch.cityNameUk}, ${branch.addressUk}): USD ${formatRate(usd.buyRate)} / ${formatRate(usd.sellRate)} ₴ — дивись на КурсРадар`
 : `${branch.networkName} (${branch.cityNameUk}, ${branch.addressUk}) — актуальні курси на КурсРадар`;
 })()}
 />
 </div>

 {/* Live Branch Calculator */}
 <BranchCalculator
 rates={branch.rates}
 branchId={branch.id}
 phone={branch.phone}
 isPartner={Boolean(branch.isPartner)}
 />

 {/* Owner Barter CTA for Backlinks (only on non-partner branches) */}
 {!branch.isPartner && (
 <div className="kr-card flex flex-wrap items-center justify-between gap-4 rounded-2xl px-6 py-5">
 <div className="max-w-2xl">
 <p className="text-sm font-bold text-kr-text">
 Ви власник або представник цього обмінника?
 </p>
 <p className="mt-1 text-xs leading-relaxed text-kr-muted">
 Отримайте <strong>безкоштовний статус «Партнер»</strong> на 3 місяці, миттєве
 оновлення курсів і прямі заявки клієнтів у Telegram — просто розмістіть наш
 інформер або кнопку на вашому сайті.
 </p>
 </div>
 <div className="flex flex-wrap items-center gap-2">
 <Link
 href="/informer"
 className="kr-press inline-flex items-center gap-1.5 rounded-xl bg-kr-primary px-4 py-2 text-xs font-semibold text-kr-primary-ink hover:opacity-90"
 >
 Отримати код інформера →
 </Link>
 <a
 href={`mailto:kursradar.ua@gmail.com?subject=${encodeURIComponent(`Підключення обмінника: ${branch.networkName} (${branch.addressUk})`)}`}
 className="kr-press inline-flex items-center rounded-xl border border-kr-border bg-kr-bg px-3.5 py-2 text-xs font-semibold text-kr-text hover:border-kr-accent hover:text-kr-accent"
 >
 Написати нам
 </a>
 </div>
 </div>
 )}

 {/* Full Rates Table */}
 <div className="kr-card overflow-hidden rounded-2xl">
 <div className="border-b border-kr-border px-6 py-4">
 <h2 className="text-lg font-bold text-kr-text">
 Актуальна таблиця курсів (роздріб та опт)
 </h2>
 </div>

 <div className="overflow-x-auto">
 <table className="w-full text-left text-sm">
 <thead className="border-b border-kr-border bg-kr-surface-muted/60 text-xs font-semibold uppercase tracking-wider text-kr-muted">
 <tr>
 <th className="px-6 py-3.5">Валюта</th>
 <th className="px-6 py-3.5">Купівля</th>
 <th className="px-6 py-3.5">Продаж</th>
 <th className="px-6 py-3.5">Опт (купівля / продаж)</th>
 <th className="px-6 py-3.5">Оновлено</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-kr-border">
 {branch.rates.map((r) => {
 const fresh = formatFreshnessUk(r.updatedAt);
 return (
 <tr key={r.currencyCode} className="transition hover:bg-kr-surface-hover">
 <td className="px-6 py-4 text-base font-bold text-kr-text">
 {r.currencyCode}
 </td>
 <td className="px-6 py-4 font-mono text-lg font-bold tabular-nums text-kr-text">
 {formatRate(r.buyRate)} ₴
 </td>
 <td className="px-6 py-4 font-mono text-lg font-bold tabular-nums text-kr-accent">
 {formatRate(r.sellRate)} ₴
 </td>
 <td className="px-6 py-4 font-mono text-xs tabular-nums text-kr-muted">
 {r.wholesaleBuyRate && r.wholesaleSellRate ? (
 <div>
 <span className="font-semibold text-kr-text">
 {formatRate(r.wholesaleBuyRate)} / {formatRate(r.wholesaleSellRate)} ₴
 </span>
 <span className="ml-1.5 text-kr-muted">
 (від {r.wholesaleMinAmount})
 </span>
 </div>
 ) : (
 <span className="text-kr-muted">—</span>
 )}
 </td>
 <td className="px-6 py-4 text-xs text-kr-muted">{fresh.label}</td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 </div>

 {/* Working Hours */}
 <div className="kr-card rounded-2xl p-6">
 <div className="flex items-center gap-2">
 <Clock className="h-4 w-4 text-kr-accent" />
 <h2 className="text-base font-bold text-kr-text">Графік роботи</h2>
 </div>
 <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
 <div className="rounded-xl border border-kr-border bg-kr-bg p-3.5">
 <dt className="text-xs text-kr-muted">Пн – Пт</dt>
 <dd className="mt-1 font-semibold text-kr-text">
 {branch.workingHours.mon_fri}
 </dd>
 </div>
 <div className="rounded-xl border border-kr-border bg-kr-bg p-3.5">
 <dt className="text-xs text-kr-muted">Субота</dt>
 <dd className="mt-1 font-semibold text-kr-text">
 {branch.workingHours.sat}
 </dd>
 </div>
 <div className="rounded-xl border border-kr-border bg-kr-bg p-3.5">
 <dt className="text-xs text-kr-muted">Неділя</dt>
 <dd className="mt-1 font-semibold text-kr-text">
 {branch.workingHours.sun}
 </dd>
 </div>
 </dl>
 </div>

 {/* Trust & Report Widget */}
 <ReportRateWidget
 branchId={branch.id}
 initialTrustScore={branch.trustScore}
 defaultCurrency="USD"
 />

 {/* User Reviews 1-5 Stars */}
 <BranchReviewsSection
 branchId={branch.id}
 branchName={branch.networkName}
 initialReviews={reviews}
 averageRating={averageRating}
 />

 {/* Branch FAQ */}
 <section className="kr-card rounded-2xl p-6">
 <h2 className="text-lg font-bold text-kr-text">
 Часті питання про обмінник на {branch.addressUk}
 </h2>
 <div className="mt-4 space-y-2.5">
 {branchFaqs.map((item) => (
 <details
 key={item.q}
 className="kr-details group rounded-xl border border-kr-border bg-kr-bg/60 px-4 py-3 transition open:border-kr-accent/40 open:bg-kr-surface"
 >
 <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-kr-text hover:text-kr-accent">
 <span>{item.q}</span>
 <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-kr-surface-muted font-mono text-sm text-kr-muted transition-transform duration-200 group-open:rotate-45 group-open:bg-kr-accent-soft group-open:text-kr-accent">
 +
 </span>
 </summary>
 <p className="mt-2.5 border-t border-kr-border/70 pt-2.5 text-sm leading-relaxed text-kr-muted">
 {item.a}
 </p>
 </details>
 ))}
 </div>
 </section>

 {/* Nearby Branches & Local Cross-Links */}
 <section className="kr-card rounded-2xl p-6">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <h2 className="text-lg font-bold text-kr-text">
 Інші обмінники поруч — {branch.cityNameUk}
 </h2>
 <Link
 href={`/network/${branch.networkSlug}`}
 className="text-sm font-semibold text-kr-accent underline-offset-4 hover:underline"
 >
 Усі каси {shortNet} →
 </Link>
 </div>

 {nearbyBranches.length > 0 && (
 <div className="mt-4 grid gap-3 sm:grid-cols-2">
 {nearbyBranches.map(({ branch: nb, distanceM }) => {
 const nbUsd = nb.rates.find((r) => r.currencyCode === 'USD');
 return (
 <Link
 key={nb.id}
 href={`/${nb.citySlug}/branch/${nb.slug}`}
 className="kr-press group flex items-center justify-between gap-3 rounded-xl border border-kr-border bg-kr-bg px-4 py-3 text-sm hover:border-kr-accent"
 >
 <div className="min-w-0">
 <p className="truncate font-bold text-kr-text transition-colors group-hover:text-kr-accent">
 {nb.networkName.replace(/\s*\([^)]*\)/g, '').trim()} — {nb.addressUk}
 </p>
 <p className="mt-0.5 font-mono text-xs text-kr-muted">
 {formatDistance(distanceM)} від цієї каси
 </p>
 </div>
 {nbUsd && (
 <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-kr-accent">
 {formatRate(nbUsd.buyRate)}/{formatRate(nbUsd.sellRate)}
 </span>
 )}
 </Link>
 );
 })}
 </div>
 )}

 <div className="mt-5 flex flex-wrap gap-2 border-t border-kr-border pt-4 text-xs">
 <Link
 href={`/${branch.citySlug}/usd`}
 className="kr-press rounded-full border border-kr-border bg-kr-bg px-3.5 py-1.5 font-semibold text-kr-text hover:border-kr-accent hover:text-kr-accent"
 >
 Курс долара (USD) — {branch.cityNameUk}
 </Link>
 <Link
 href={`/${branch.citySlug}/eur`}
 className="kr-press rounded-full border border-kr-border bg-kr-bg px-3.5 py-1.5 font-semibold text-kr-text hover:border-kr-accent hover:text-kr-accent"
 >
 Курс євро (EUR) — {branch.cityNameUk}
 </Link>
 <Link
 href={`/${branch.citySlug}/pln`}
 className="kr-press rounded-full border border-kr-border bg-kr-bg px-3.5 py-1.5 font-semibold text-kr-text hover:border-kr-accent hover:text-kr-accent"
 >
 Курс злотого (PLN) — {branch.cityNameUk}
 </Link>
 </div>
 </section>

 <div className="kr-card flex items-start gap-2.5 rounded-2xl p-4 text-xs text-kr-muted">
 <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-kr-accent" />
 <p>
 Перед обміном великої суми рекомендуємо уточнити наявність готівки та актуальний
 оптовий курс за телефоном відділення.
 </p>
 </div>
 </div>
 );
}
