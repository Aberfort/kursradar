import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ChevronRight, Crown, Newspaper } from 'lucide-react';
import {
  ARTICLE_CATEGORIES,
  getPublishedArticles,
  type ArticleCategory,
} from '@/lib/data/articles';
import { buildPageMetadata } from '@/lib/seo';

export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: 'Новини та аналітика валютного ринку України',
  description:
    'Актуальні новини валютного ринку України, рішення НБУ, поради щодо вигідного обміну готівки та новини партнерських мереж обмінників.',
  path: '/news',
});

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  const activeCategory =
    category && category in ARTICLE_CATEGORIES ? (category as ArticleCategory) : undefined;

  const list = await getPublishedArticles(activeCategory);

  return (
    <div className="space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-[#5A6560]">
        <Link href="/" className="hover:text-[#0F4C3A]">
          Головна
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <span className="font-semibold text-[#0E1A16]">Новини та аналітика</span>
      </nav>

      {/* Editorial Dark Hero */}
      <section className="relative overflow-hidden rounded-[28px] border border-[#1E332B] bg-[#0E1A16] px-6 py-9 text-[#F6F5F0] shadow-xl sm:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#C8F169]/10 blur-3xl"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#C8F169]/30 bg-[#C8F169]/10 px-3.5 py-1 text-xs font-semibold text-[#C8F169]">
              <Newspaper className="h-3.5 w-3.5" />
              Редакція та PRO-партнери
            </span>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
              Новини та аналітика{' '}
              <span className="text-[#C8F169]">валютного ринку України</span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#B4C1BB] sm:text-base">
              Огляди готівкового ринку, рішення НБУ, практичні поради щодо обміну великих
              сум і перевірені публікації від ліцензованих мереж обмінників.
            </p>
          </div>

          <Link
            href="/partner"
            className="inline-flex items-center gap-2 rounded-xl border border-[#C8F169]/35 bg-[#C8F169]/10 px-4 py-2.5 text-xs font-bold text-[#C8F169] transition hover:bg-[#C8F169] hover:text-[#0E1A16]"
          >
            <Crown className="h-4 w-4" />
            Подати статтю (PRO)
          </Link>
        </div>
      </section>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/news"
          className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
            !activeCategory
              ? 'bg-[#0E1A16] text-[#C8F169]'
              : 'border border-[#E4E2D9] bg-white text-[#3F4A45] hover:border-[#0E1A16]'
          }`}
        >
          Усі публікації
        </Link>
        {(Object.entries(ARTICLE_CATEGORIES) as Array<[ArticleCategory, string]>).map(
          ([key, label]) => (
            <Link
              key={key}
              href={`/news?category=${key}`}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                activeCategory === key
                  ? 'bg-[#0E1A16] text-[#C8F169]'
                  : 'border border-[#E4E2D9] bg-white text-[#3F4A45] hover:border-[#0E1A16]'
              }`}
            >
              {label}
            </Link>
          )
        )}
      </div>

      {/* Articles Grid */}
      {list.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#D8D5C9] bg-white px-6 py-12 text-center">
          <p className="text-base font-extrabold text-[#0E1A16]">
            У цій рубриці поки немає опублікованих матеріалів
          </p>
          <p className="mt-1 text-xs text-[#5A6560]">
            Редакція КурсРадар та PRO-партнери регулярно додають нові огляди ринку.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {list.map((article) => {
            const pubDate = new Date(
              article.publishedAt ?? article.createdAt
            ).toLocaleDateString('uk-UA', {
              day: '2-digit',
              month: 'long',
              year: 'numeric',
            });
            return (
              <Link
                key={article.id}
                href={`/news/${article.slug}`}
                className="group flex flex-col justify-between rounded-3xl border border-[#E4E2D9] bg-white p-6 transition duration-200 hover:-translate-y-0.5 hover:border-[#0E1A16] hover:shadow-[0_12px_30px_rgba(14,26,22,0.08)]"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#EFECE3] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0F4C3A]">
                      {ARTICLE_CATEGORIES[article.category]}
                    </span>
                    {article.authorType === 'partner' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0E1A16] px-2 py-0.5 font-mono text-[10px] font-bold text-[#C8F169]">
                        <Crown className="h-3 w-3" />
                        Партнер
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 text-lg font-extrabold leading-snug tracking-tight text-[#0E1A16] group-hover:text-[#0F4C3A]">
                    {article.title}
                  </h2>

                  <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#5A6560]">
                    {article.excerpt}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#EFECE3] pt-4 text-xs text-[#5A6560]">
                  <div>
                    <span className="block font-semibold text-[#0E1A16]">
                      {article.authorName}
                    </span>
                    <span className="font-mono text-[11px]">{pubDate}</span>
                  </div>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F6F5F0] text-[#0E1A16] transition group-hover:bg-[#0E1A16] group-hover:text-[#C8F169]">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
