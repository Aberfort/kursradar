import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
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
import { getBranchBySlug } from '@/lib/data/repository';
import { getApprovedReviewsForBranch } from '@/lib/data/reviews';
import { buildPageMetadata } from '@/lib/seo';
import { formatFreshnessUk, isBranchOpenNow } from '@/lib/geo';
import { formatRate } from '@/lib/utils';
import { BranchCalculator } from '@/components/branch/BranchCalculator';
import { BranchDetailActions } from '@/components/branch/BranchDetailActions';
import { BranchReviewsSection } from '@/components/branch/BranchReviewsSection';
import { ReportRateWidget } from '@/components/branch/ReportRateWidget';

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
  const branch = await getBranchBySlug(slug);
  if (!branch) return {};

  const usd = branch.rates.find((r) => r.currencyCode === 'USD');

  const title = `${branch.networkName}, ${branch.addressUk} — ${branch.cityNameUk}`;
  const description = usd
    ? `Актуальний курс валют у ${branch.networkName} за адресою ${branch.addressUk}, ${branch.cityNameUk}: USD ${formatRate(usd.buyRate)} / ${formatRate(usd.sellRate)} ₴. Графік роботи, маршрут та індекс актуальності.`
    : `Курс валют, графік роботи та маршрут до відділення ${branch.networkName} (${branch.addressUk}).`;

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
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const branch = await getBranchBySlug(slug);
  if (!branch) notFound();

  const { reviews, averageRating, reviewCount } =
    await getApprovedReviewsForBranch(branch.id).catch(() => ({
      reviews: [],
      averageRating: null,
      reviewCount: 0,
    }));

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
    ],
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Link
        href={`/${branch.citySlug}/usd`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-emerald-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Усі обмінники — {branch.cityNameUk}
      </Link>

      {/* Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-slate-900">
                <Link
                  href={`/network/${branch.networkSlug}`}
                  className="transition hover:text-[#0F4C3A]"
                >
                  {branch.networkName}
                </Link>
              </h1>
              {branch.isVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  Верифіковано
                </span>
              )}
            </div>

            <p className="mt-2 flex items-center gap-1.5 text-base font-medium text-slate-700">
              <MapPin className="h-4 w-4 text-emerald-600" />
              {branch.cityNameUk}, {branch.addressUk}
            </p>
            {branch.landmarkUk && (
              <p className="mt-0.5 text-sm text-slate-500">{branch.landmarkUk}</p>
            )}
          </div>

          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              openInfo.isOpen
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-rose-100 text-rose-700'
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-900 transition hover:bg-emerald-100"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-200"
            >
              <Building2 className="h-3.5 w-3.5 text-slate-500" />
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
            <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800">
              Оптовий обмін
            </span>
          )}
          {branch.features.new_bills && (
            <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-medium text-blue-800">
              Купюри нового зразка
            </span>
          )}
          {branch.features.generator && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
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
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E4E2D9] bg-[#F6F5F0] px-5 py-4">
          <div className="max-w-2xl">
            <p className="text-sm font-extrabold text-[#0E1A16]">
              Ви власник або представник цього обмінника?
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#5A6560]">
              Отримайте <strong>безкоштовний статус «Партнер»</strong> на 3 місяці, миттєве
              оновлення курсів і прямі заявки клієнтів у Telegram — просто розмістіть наш
              інформер або кнопку на вашому сайті.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/informer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E1A16] px-4 py-2 text-xs font-bold text-[#C8F169] transition hover:bg-[#13231E]"
            >
              Отримати код інформера →
            </Link>
            <a
              href={`mailto:kursradar.ua@gmail.com?subject=${encodeURIComponent(`Підключення обмінника: ${branch.networkName} (${branch.addressUk})`)}`}
              className="inline-flex items-center rounded-xl border border-[#D8D5C9] bg-white px-3.5 py-2 text-xs font-bold text-[#0E1A16] transition hover:border-[#0E1A16]"
            >
              Написати нам
            </a>
          </div>
        </div>
      )}

      {/* Full Rates Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            Актуальна таблиця курсів (роздріб та опт)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3">Валюта</th>
                <th className="px-6 py-3">Купівля</th>
                <th className="px-6 py-3">Продаж</th>
                <th className="px-6 py-3">Опт (купівля / продаж)</th>
                <th className="px-6 py-3">Оновлено</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {branch.rates.map((r) => {
                const fresh = formatFreshnessUk(r.updatedAt);
                return (
                  <tr key={r.currencyCode} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-bold text-slate-900">
                      {r.currencyCode}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-base font-bold text-slate-800">
                      {formatRate(r.buyRate)} ₴
                    </td>
                    <td className="px-6 py-3.5 font-mono text-base font-bold text-emerald-700">
                      {formatRate(r.sellRate)} ₴
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-700">
                      {r.wholesaleBuyRate && r.wholesaleSellRate ? (
                        <div>
                          <span className="font-semibold text-slate-900">
                            {formatRate(r.wholesaleBuyRate)} / {formatRate(r.wholesaleSellRate)} ₴
                          </span>
                          <span className="ml-1.5 text-slate-500">
                            (від {r.wholesaleMinAmount})
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-500">{fresh.label}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Working Hours */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-emerald-600" />
          <h2 className="text-base font-bold text-slate-900">Графік роботи</h2>
        </div>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs text-slate-500">Пн – Пт</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">
              {branch.workingHours.mon_fri}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs text-slate-500">Субота</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">
              {branch.workingHours.sat}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs text-slate-500">Неділя</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">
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

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-100/70 p-4 text-xs text-slate-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
        <p>
          Перед обміном великої суми рекомендуємо уточнити наявність готівки та актуальний
          оптовий курс за телефоном відділення.
        </p>
      </div>
    </div>
  );
}
