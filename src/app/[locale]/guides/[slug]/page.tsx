import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import {
  getAllGuides,
  getDynamicGuides,
  getGuideBySlug,
  GUIDE_CATEGORY_LABELS,
} from '@/content/guides';
import { GuideLiveWidget } from '@/components/guides/GuideLiveWidget';
import { buildBreadcrumbJsonLd, buildPageMetadata, safeJsonLd } from '@/lib/seo';

export const revalidate = 1800;

export function generateStaticParams() {
  return getDynamicGuides().map((guide) => ({
    locale: 'uk',
    slug: guide.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) return {};

  return buildPageMetadata({
    title: guide.seoTitle,
    description: guide.seoDescription,
    path: guide.href,
    type: 'article',
    publishedTime: `${guide.publishedAt}T09:00:00+02:00`,
    modifiedTime: `${guide.updatedAt}T09:00:00+02:00`,
  });
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const guide = getGuideBySlug(slug);
  if (!guide) notFound();

  const otherGuides = getAllGuides()
    .filter((g) => g.slug !== guide.slug)
    .slice(0, 3);

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
  ).replace(/\/$/, '');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: guide.title,
        description: guide.seoDescription,
        datePublished: `${guide.publishedAt}T09:00:00+02:00`,
        dateModified: `${guide.updatedAt}T09:00:00+02:00`,
        inLanguage: 'uk-UA',
        author: {
          '@type': 'Organization',
          name: 'Редакція КурсРадар',
          url: `${siteUrl}/about`,
        },
        publisher: {
          '@type': 'Organization',
          name: 'КурсРадар',
          url: siteUrl,
          logo: {
            '@type': 'ImageObject',
            url: `${siteUrl}/icon-512.png`,
          },
        },
        mainEntityOfPage: `${siteUrl}${guide.href}`,
      },
      {
        '@type': 'FAQPage',
        mainEntity: guide.faq.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
      buildBreadcrumbJsonLd([
        { name: 'Головна', path: '/' },
        { name: 'Гайди', path: '/guides' },
        { name: guide.seoTitle, path: guide.href },
      ]),
    ],
  };

  const updatedFormatted = new Date(guide.updatedAt).toLocaleDateString('uk-UA', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <article className="mx-auto max-w-4xl space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-kr-muted">
        <Link href="/" className="hover:text-kr-accent">
          Головна
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <Link href="/guides" className="hover:text-kr-accent">
          Гайди
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <span className="truncate font-semibold text-kr-text">{guide.seoTitle}</span>
      </nav>

      {/* Header */}
      <header className="border-b border-kr-border pb-7">
        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-kr-muted">
          <span className="uppercase tracking-wider text-kr-accent">
            {GUIDE_CATEGORY_LABELS[guide.category]}
          </span>
          <span className="text-kr-border">/</span>
          <span>Оновлено: {updatedFormatted}</span>
          <span className="text-kr-border">/</span>
          <span>{guide.readingMinutes} хв читання</span>
        </div>

        <h1 className="mt-3 text-2xl font-bold leading-tight tracking-tight text-kr-text sm:text-4xl">
          {guide.title}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-kr-muted sm:text-base">
          {guide.shortDescription}
        </p>

        {/* TL;DR summary box for fast scanning & AI Overviews */}
        <div className="mt-6 rounded-2xl border border-kr-accent/30 bg-kr-accent-soft px-5 py-4">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-kr-accent">
            Головне коротко
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-kr-text">{guide.tldr}</p>
        </div>
      </header>

      {/* Table of Contents */}
      <nav aria-label="Зміст гайда" className="kr-card rounded-2xl p-5 sm:p-6">
        <p className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
          Зміст матеріалу
        </p>
        <ol className="mt-3 grid gap-2 sm:grid-cols-2">
          {guide.sections.map((sec, idx) => (
            <li key={sec.id}>
              <a
                href={`#${sec.id}`}
                className="group flex items-baseline gap-2 text-sm text-kr-muted transition hover:text-kr-accent"
              >
                <span className="font-mono text-xs text-kr-accent">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="group-hover:underline underline-offset-4">{sec.heading}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {/* Optional Live Market Data Module */}
      {guide.liveWidget && <GuideLiveWidget variant={guide.liveWidget} />}

      {/* Main Content Sections */}
      <div className="space-y-10">
        {guide.sections.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-24 space-y-4">
            <h2 className="text-xl font-bold leading-snug tracking-tight text-kr-text sm:text-2xl">
              {section.heading}
            </h2>

            {section.paragraphs.map((p, idx) => (
              <p key={idx} className="text-sm leading-relaxed text-kr-muted sm:text-[15px]">
                {p}
              </p>
            ))}

            {section.bullets && section.bullets.length > 0 && (
              <ul className="space-y-2.5 border-l border-kr-border pl-4">
                {section.bullets.map((item, idx) => (
                  <li key={idx} className="text-sm leading-relaxed text-kr-text sm:text-[15px]">
                    <span className="mr-2 font-mono text-kr-accent">—</span>
                    {item}
                  </li>
                ))}
              </ul>
            )}

            {section.table && (
              <div className="kr-card overflow-hidden rounded-2xl">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-kr-border bg-kr-surface-muted/60 font-mono text-[11px] uppercase tracking-wider text-kr-muted">
                        {section.table.headers.map((header, idx) => (
                          <th key={idx} className="px-4 py-3 font-semibold">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-kr-border">
                      {section.table.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="transition hover:bg-kr-surface-hover">
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`px-4 py-3.5 align-top leading-relaxed ${
                                cIdx === 0 ? 'font-semibold text-kr-text' : 'text-kr-muted'
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {section.callout && (
              <div
                className={`rounded-2xl border bg-kr-surface px-5 py-4 ${
                  section.callout.tone === 'danger'
                    ? 'border-kr-danger/40 bg-kr-danger/5'
                    : section.callout.tone === 'accent'
                      ? 'border-kr-accent/35 bg-kr-accent-soft'
                      : 'border-kr-border'
                }`}
              >
                <p
                  className={`font-mono text-[11px] font-semibold uppercase tracking-wider ${
                    section.callout.tone === 'danger'
                      ? 'text-kr-danger'
                      : section.callout.tone === 'accent'
                        ? 'text-kr-accent'
                        : 'text-kr-text'
                  }`}
                >
                  {section.callout.title}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-kr-muted">
                  {section.callout.body}
                </p>
              </div>
            )}
          </section>
        ))}
      </div>

      {/* FAQ Section */}
      {guide.faq.length > 0 && (
        <section id="faq" className="border-t border-kr-border pt-8">
          <p className="font-mono text-[11px] uppercase tracking-wider text-kr-accent">
            Часті запитання
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-kr-text sm:text-2xl">
            Відповіді на практичні питання
          </h2>

          <div className="mt-5 divide-y divide-kr-border border-y border-kr-border">
            {guide.faq.map((item, idx) => (
              <div key={idx} className="py-4">
                <h3 className="text-sm font-bold text-kr-text sm:text-base">{item.question}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-kr-muted">{item.answer}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Contextual Commercial Links */}
      {guide.relatedLinks.length > 0 && (
        <section className="border-t border-kr-border pt-8">
          <p className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
            Корисні інструменти по темі
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {guide.relatedLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group flex flex-col justify-between border border-kr-border bg-kr-surface p-4 transition hover:border-kr-accent hover:bg-kr-surface-hover"
              >
                <div>
                  <span className="block text-sm font-bold text-kr-text group-hover:text-kr-accent">
                    {link.label}
                  </span>
                  <span className="mt-1.5 block text-xs leading-relaxed text-kr-muted">
                    {link.description}
                  </span>
                </div>
                <span className="mt-3 font-mono text-xs font-semibold text-kr-accent">
                  Перейти →
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Other Guides */}
      {otherGuides.length > 0 && (
        <section className="border-t border-kr-border pt-8">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
                Читайте також
              </p>
              <h2 className="mt-1 text-lg font-bold text-kr-text">Інші гайди КурсРадар</h2>
            </div>
            <Link
              href="/guides"
              className="font-mono text-xs font-semibold text-kr-accent underline-offset-4 hover:underline"
            >
              Усі гайди →
            </Link>
          </div>

          <div className="mt-4 grid gap-5 md:grid-cols-3">
            {otherGuides.map((other) => (
              <Link
                key={other.slug}
                href={other.href}
                className="group flex flex-col justify-between border-t border-kr-border pt-3.5 transition hover:border-kr-accent"
              >
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-kr-muted">
                    {GUIDE_CATEGORY_LABELS[other.category]}
                  </span>
                  <h3 className="mt-2 line-clamp-2 text-sm font-bold leading-snug text-kr-text group-hover:text-kr-accent">
                    {other.title}
                  </h3>
                </div>
                <span className="mt-3 font-mono text-xs font-semibold text-kr-text group-hover:text-kr-accent">
                  Читати →
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Editorial YMYL Disclaimer */}
      <footer className="border-t border-kr-border pt-5 text-xs leading-relaxed text-kr-muted">
        Матеріал підготовлено редакцією{' '}
        <Link href="/about" className="text-kr-accent underline-offset-4 hover:underline">
          КурсРадар
        </Link>{' '}
        в інформаційно-довідкових цілях. Перед проведенням валютної операції уточнюйте
        актуальний курс, ліміти та наявність купюр безпосередньо в касі.
      </footer>
    </article>
  );
}
