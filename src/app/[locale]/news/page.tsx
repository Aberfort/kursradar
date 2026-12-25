import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { ChevronRight, Newspaper } from 'lucide-react';
import { getPublishedArticles } from '@/lib/data/articles';
import { NewsDirectoryClient } from '@/components/news/NewsDirectoryClient';
import { buildBreadcrumbJsonLd, buildPageMetadata, safeJsonLd } from '@/lib/seo';

export const revalidate = 1800;

export const metadata: Metadata = buildPageMetadata({
 title: 'Новини та аналітика валютного ринку України',
 description:
 'Актуальні новини валютного ринку України, рішення НБУ, поради щодо вигідного обміну готівки та огляди курсів.',
 path: '/news',
 robots: { index: false, follow: true },
});

export default async function NewsPage({
 params,
}: {
 params: Promise<{ locale: string }>;
}) {
 const { locale } = await params;
 setRequestLocale(locale);

 const list = await getPublishedArticles();

 return (
 <div className="space-y-8">
 <script
 type="application/ld+json"
 dangerouslySetInnerHTML={{
 __html: safeJsonLd(
 buildBreadcrumbJsonLd([
 { name: 'Головна', path: '/' },
 { name: 'Новини та аналітика', path: '/news' },
 ])
 ),
 }}
 />
 <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-kr-muted">
 <Link href="/" className="hover:text-kr-accent">
 Головна
 </Link>
 <ChevronRight className="h-3.5 w-3.5 opacity-60" />
 <span className="font-semibold text-kr-text">Новини та аналітика</span>
 </nav>

 {/* Editorial Dark Hero */}
 <section className="relative overflow-hidden rounded-md border border-kr-border bg-kr-surface px-6 py-9 text-kr-text sm:px-10">
 <div
 aria-hidden="true"
 className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-kr-accent/10 blur-3xl"
 />
 <div className="relative max-w-2xl">
 <span className="inline-flex items-center gap-2 rounded-full border border-kr-accent/40 bg-kr-accent/10 px-3.5 py-1 text-xs font-semibold text-kr-accent">
 <Newspaper className="h-3.5 w-3.5" />
 Редакція КурсРадар
 </span>
 <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
 Новини та аналітика{' '}
 <span className="text-kr-accent">валютного ринку України</span>
 </h1>
 <p className="mt-3 text-sm leading-relaxed text-kr-muted sm:text-base">
 Огляди готівкового ринку, рішення НБУ, практичні поради щодо обміну валюти та
 ключові події, що впливають на курс гривні.
 </p>
 </div>
 </section>

 <NewsDirectoryClient articles={list} />
 </div>
 );
}
