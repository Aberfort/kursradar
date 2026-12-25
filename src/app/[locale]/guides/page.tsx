import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import { getAllGuides, GUIDE_CATEGORY_LABELS } from '@/content/guides';
import { buildBreadcrumbJsonLd, buildPageMetadata, safeJsonLd } from '@/lib/seo';

export const revalidate = 3600;

export function generateStaticParams() {
  return [{ locale: 'uk' }];
}

export const metadata: Metadata = buildPageMetadata({
  title: 'Гайди з обміну валют в Україні — безпека, правила НБУ, вигода',
  description:
    'Практичні інструкції КурсРадар: як не потрапити на шахраїв в обмінниках, банк чи обмінник, де здати старі долари та як обміняти валюту перед кордоном.',
  path: '/guides',
});

export default async function GuidesIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const guides = getAllGuides();
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
  ).replace(/\/$/, '');

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: 'Гайди з обміну валют в Україні — КурсРадар',
        description:
          'Практичні посібники з безпечного та вигідного обміну готівкової валюти в Україні.',
        url: `${siteUrl}/guides`,
        hasPart: guides.map((g) => ({
          '@type': 'Article',
          headline: g.title,
          url: `${siteUrl}${g.href}`,
        })),
      },
      buildBreadcrumbJsonLd([
        { name: 'Головна', path: '/' },
        { name: 'Гайди', path: '/guides' },
      ]),
    ],
  };

  return (
    <div className="space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-kr-muted">
        <Link href="/" className="hover:text-kr-accent">
          Головна
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <span className="font-semibold text-kr-text">Гайди</span>
      </nav>

      {/* Swiss Terminal Header */}
      <section className="border-b border-kr-border pb-8">
        <p className="font-mono text-[11px] uppercase tracking-wider text-kr-accent">
          Довідник КурсРадар • {guides.length} практичних матеріалів
        </p>
        <h1 className="mt-3 max-w-3xl text-3xl font-bold leading-tight tracking-tight text-kr-text sm:text-4xl">
          Гайди з безпечного та вигідного обміну валют
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-kr-muted sm:text-base">
          Унікальні інструкції на основі правил НБУ та живих даних ринку: як перевірити
          обмінник перед візитом, не переплатити на спреді та уникнути типових схем обману.
        </p>
      </section>

      {/* Guides Grid — Obsidian Grid hairline cards */}
      <section aria-label="Список гайдів">
        <div className="grid gap-6 md:grid-cols-2">
          {guides.map((guide) => {
            const updatedLabel = new Date(guide.updatedAt).toLocaleDateString('uk-UA', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });

            return (
              <Link
                key={guide.slug}
                href={guide.href}
                className="group flex flex-col justify-between border-t border-kr-border bg-kr-surface/40 p-5 transition hover:border-kr-accent hover:bg-kr-surface-hover"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-kr-muted">
                    <span className="uppercase tracking-wider text-kr-accent">
                      {GUIDE_CATEGORY_LABELS[guide.category]}
                    </span>
                    <div className="flex items-center gap-2">
                      {guide.badge && (
                        <span className="rounded-md border border-kr-border bg-kr-bg px-2 py-0.5 text-[10px] font-semibold text-kr-text">
                          {guide.badge}
                        </span>
                      )}
                      <span>{guide.readingMinutes} хв читання</span>
                    </div>
                  </div>

                  <h2 className="mt-3 text-lg font-bold leading-snug text-kr-text group-hover:text-kr-accent">
                    {guide.title}
                  </h2>

                  <p className="mt-2.5 text-sm leading-relaxed text-kr-muted">
                    {guide.shortDescription}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-kr-border pt-3.5 font-mono text-xs">
                  <span className="text-kr-muted">Оновлено: {updatedLabel}</span>
                  <span className="font-semibold text-kr-text group-hover:text-kr-accent">
                    Читати гайд →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Commercial Transition Strip */}
      <section className="border-t border-kr-border pt-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
              Перейти до живих котирувань
            </p>
            <p className="mt-1 text-sm text-kr-text">
              Порівняйте роздрібні та оптові курси в ліцензованих касах вашого міста.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/kyiv/usd"
              className="rounded-md bg-kr-accent px-4 py-2 font-mono text-xs font-bold text-kr-accent-ink transition hover:opacity-90"
            >
              Курс USD у Києві
            </Link>
            <Link
              href="/converter"
              className="rounded-md border border-kr-border bg-kr-surface px-4 py-2 font-mono text-xs font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
            >
              Конвертер валют
            </Link>
            <Link
              href="/banks"
              className="rounded-md border border-kr-border bg-kr-surface px-4 py-2 font-mono text-xs font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
            >
              Курси банків
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
