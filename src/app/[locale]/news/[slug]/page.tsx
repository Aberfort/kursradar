import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { ArrowLeft, ArrowRight, ChevronRight, Crown, MapPin } from 'lucide-react';
import {
 ARTICLE_CATEGORIES,
 getApprovedCommentsForArticle,
 getPublishedArticleBySlug,
 getPublishedArticles,
} from '@/lib/data/articles';
import { getCityBySlug } from '@/lib/data/repository';
import { ArticleComments } from '@/components/news/ArticleComments';
import { buildPageMetadata, safeJsonLd, truncateAtWord } from '@/lib/seo';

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
 const article = await getPublishedArticleBySlug(slug);
 if (!article) return {};

 return buildPageMetadata({
 title: truncateAtWord(article.title, 52),
 description: truncateAtWord(article.excerpt, 155),
 path: `/news/${article.slug}`,
 type: 'article',
 publishedTime: article.publishedAt ?? article.createdAt,
 modifiedTime: article.updatedAt,
 image: article.imageUrl || `/news-og/${article.slug}`,
 imageAlt: article.title,
 robots: { index: false, follow: true },
 });
}

export default async function NewsArticlePage({
 params,
}: {
 params: Promise<{ locale: string; slug: string }>;
}) {
 const { locale, slug } = await params;
 setRequestLocale(locale);
 const article = await getPublishedArticleBySlug(slug);
 if (!article) notFound();

 const [linkedCity, approvedComments, allPublished] = await Promise.all([
 article.citySlug ? getCityBySlug(article.citySlug) : Promise.resolve(null),
 getApprovedCommentsForArticle(article.id).catch(() => []),
 getPublishedArticles().catch(() => []),
 ]);
 const relatedArticles = allPublished.filter((a) => a.id !== article.id).slice(0, 3);

 const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(
 /\/$/,
 ''
 );

 const articleImageUrl = article.imageUrl
 ? article.imageUrl.startsWith('http')
 ? article.imageUrl
 : `${siteUrl}${article.imageUrl}`
 : `${siteUrl}/news-og/${article.slug}`;

 const articleJsonLd = {
 '@context': 'https://schema.org',
 '@graph': [
 {
 '@type': 'NewsArticle',
 headline: article.title,
 description: article.excerpt,
 image: [articleImageUrl],
 datePublished: article.publishedAt ?? article.createdAt,
 dateModified: article.updatedAt,
 author: {
 '@type': 'Organization',
 name: article.authorName,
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
 mainEntityOfPage: `${siteUrl}/news/${article.slug}`,
 },
 {
 '@type': 'BreadcrumbList',
 itemListElement: [
 { '@type': 'ListItem', position: 1, name: 'Головна', item: `${siteUrl}/` },
 { '@type': 'ListItem', position: 2, name: 'Новини', item: `${siteUrl}/news` },
 {
 '@type': 'ListItem',
 position: 3,
 name: article.title,
 item: `${siteUrl}/news/${article.slug}`,
 },
 ],
 },
 ],
 };

 const pubDate = new Date(
 article.publishedAt ?? article.createdAt
 ).toLocaleDateString('uk-UA', {
 day: '2-digit',
 month: 'long',
 year: 'numeric',
 });

 const rawBlocks = article.content
 .split(/\n{2,}/)
 .map((b) => b.trim())
 .filter(Boolean);

 // Не дублюємо перший абзац, якщо він повторює лід (excerpt) у шапці статті
 const normalizedExcerpt = article.excerpt.replace(/\s+/g, ' ').trim().toLowerCase();
 const blocks =
 rawBlocks.length > 1 &&
 rawBlocks[0].replace(/\s+/g, ' ').trim().toLowerCase() === normalizedExcerpt
 ? rawBlocks.slice(1)
 : rawBlocks;

 return (
 <article className="mx-auto max-w-3xl space-y-6">
 <script
 type="application/ld+json"
 dangerouslySetInnerHTML={{ __html: safeJsonLd(articleJsonLd) }}
 />

 <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-kr-muted">
 <Link href="/" className="hover:text-kr-accent">
 Головна
 </Link>
 <ChevronRight className="h-3.5 w-3.5 opacity-60" />
 <Link href="/news" className="hover:text-kr-accent">
 Новини
 </Link>
 <ChevronRight className="h-3.5 w-3.5 opacity-60" />
 <span className="truncate font-semibold text-kr-text">{article.title}</span>
 </nav>

 <header className="overflow-hidden rounded-md border border-kr-border bg-kr-surface">
 {article.imageUrl && (
 <div className="aspect-[1200/630] w-full overflow-hidden border-b border-kr-border bg-kr-surface">
 <img
 src={article.imageUrl}
 alt={article.title}
 width={1200}
 height={630}
 loading="eager"
 referrerPolicy="no-referrer"
 className="h-full w-full object-cover"
 />
 </div>
 )}

 <div className="p-6 sm:p-10">
 <div className="flex flex-wrap items-center gap-2">
 <span className="rounded-full bg-kr-surface px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-kr-accent">
 {ARTICLE_CATEGORIES[article.category]}
 </span>
 {article.authorType === 'partner' && (
 <span className="inline-flex items-center gap-1 rounded-full bg-kr-surface px-2.5 py-1 font-mono text-[11px] font-bold text-kr-accent">
 <Crown className="h-3.5 w-3.5" />
 Матеріал партнера
 </span>
 )}
 <span className="font-mono text-xs text-kr-muted">{pubDate}</span>
 </div>

 <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-kr-text sm:text-4xl">
 {article.title}
 </h1>

 <p className="mt-4 text-base leading-relaxed text-kr-muted">{article.excerpt}</p>

 <div className="mt-5 border-t border-kr-border pt-4 text-xs text-kr-muted">
 Автор: <strong className="text-kr-text">{article.authorName}</strong>
 </div>
 </div>
 </header>

 <div className="space-y-4 rounded-md border border-kr-border bg-kr-surface p-6 text-[15px] leading-relaxed text-kr-text sm:p-10">
 {blocks.map((block, idx) => {
 if (block.startsWith('## ')) {
 return (
 <h2
 key={idx}
 className="pt-3 text-xl font-extrabold tracking-tight text-kr-text"
 >
 {block.replace(/^##\s+/, '')}
 </h2>
 );
 }
 if (block.startsWith('- ')) {
 const items = block
 .split('\n')
 .map((l) => l.replace(/^-\s+/, '').trim())
 .filter(Boolean);
 return (
 <ul key={idx} className="list-disc space-y-1.5 pl-5">
 {items.map((it, i) => (
 <li key={i}>{it}</li>
 ))}
 </ul>
 );
 }
 return <p key={idx}>{block}</p>;
 })}

 {article.sourceUrl && (
 <div className="mt-6 border-t border-kr-border pt-4 text-xs text-kr-muted">
 Першоджерело:{' '}
 <a
 href={article.sourceUrl}
 target="_blank"
 rel="noopener noreferrer nofollow"
 className="font-semibold text-kr-accent underline underline-offset-4 hover:text-kr-text"
 >
 {article.sourceName || article.sourceUrl}
 </a>
 </div>
 )}
 </div>

 {/* Contextual CTA */}
 <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-kr-border bg-kr-surface p-6 text-kr-text">
 <div>
 <h2 className="text-base font-extrabold text-white">
 {linkedCity
 ? `Актуальний курс валют ${linkedCity.nameLocativeUk}`
 : 'Перевірте живий курс у вашому місті'}
 </h2>
 <p className="mt-1 text-xs text-kr-muted">
 Порівнюйте роздріб та опт в обмінниках України на інтерактивній карті.
 </p>
 </div>
 <div className="flex flex-wrap gap-2">
 {linkedCity ? (
 <Link
 href={`/${linkedCity.slug}/usd`}
 className="inline-flex items-center gap-1.5 rounded-md bg-kr-accent px-4 py-2.5 text-xs font-extrabold text-kr-text transition hover:opacity-90"
 >
 <MapPin className="h-3.5 w-3.5" />
 Курс {linkedCity.nameLocativeUk}
 <ArrowRight className="h-3.5 w-3.5" />
 </Link>
 ) : (
 <Link
 href="/cities"
 className="inline-flex items-center gap-1.5 rounded-md bg-kr-accent px-4 py-2.5 text-xs font-extrabold text-kr-text transition hover:opacity-90"
 >
 Обрати місто
 <ArrowRight className="h-3.5 w-3.5" />
 </Link>
 )}
 <Link
 href="/converter"
 className="inline-flex items-center gap-1.5 rounded-md border border-kr-border bg-kr-surface/6 px-4 py-2.5 text-xs font-bold text-white transition hover:border-kr-accent"
 >
 Конвертер
 </Link>
 </div>
 </div>

 <ArticleComments articleId={article.id} initialComments={approvedComments} />

 {/* Related Articles */}
 {relatedArticles.length > 0 && (
 <section className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-8">
 <h2 className="text-base font-extrabold text-kr-text">Читайте також</h2>
 <div className="mt-4 grid gap-3 sm:grid-cols-3">
 {relatedArticles.map((rel) => (
 <Link
 key={rel.id}
 href={`/news/${rel.slug}`}
 className="group rounded-md border border-kr-border bg-kr-bg p-4 transition hover:border-kr-accent hover:bg-kr-surface"
 >
 <span className="font-mono text-[10px] font-bold uppercase text-kr-accent">
 {ARTICLE_CATEGORIES[rel.category]}
 </span>
 <h3 className="mt-1.5 line-clamp-3 text-xs font-extrabold leading-snug text-kr-text group-hover:text-kr-accent">
 {rel.title}
 </h3>
 </Link>
 ))}
 </div>
 </section>
 )}

 <Link
 href="/news"
 className="inline-flex items-center gap-1.5 text-sm font-bold text-kr-accent hover:underline"
 >
 <ArrowLeft className="h-4 w-4" />
 Усі новини та аналітика
 </Link>
 </article>
 );
}
