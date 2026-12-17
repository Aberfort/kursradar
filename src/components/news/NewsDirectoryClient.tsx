'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Crown } from 'lucide-react';
import type { ArticleCategory, ArticleDTO } from '@/lib/data/articles';

const CATEGORY_LABELS: Record<ArticleCategory, string> = {
  market: 'Ринок валют',
  nbu: 'Рішення НБУ',
  tips: 'Поради клієнтам',
  partners: 'Новини партнерів',
};

export function NewsDirectoryClient({ articles }: { articles: ArticleDTO[] }) {
  const [activeCategory, setActiveCategory] = useState<ArticleCategory | null>(null);

  const visible = activeCategory
    ? articles.filter((a) => a.category === activeCategory)
    : articles;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveCategory(null)}
          className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition ${
            !activeCategory
              ? 'bg-[#0E1A16] text-[#C8F169]'
              : 'border border-[#E4E2D9] bg-white text-[#3F4A45] hover:border-[#0E1A16]'
          }`}
        >
          Усі публікації ({articles.length})
        </button>
        {(Object.entries(CATEGORY_LABELS) as Array<[ArticleCategory, string]>).map(
          ([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveCategory(key)}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition ${
                activeCategory === key
                  ? 'bg-[#0E1A16] text-[#C8F169]'
                  : 'border border-[#E4E2D9] bg-white text-[#3F4A45] hover:border-[#0E1A16]'
              }`}
            >
              {label}
            </button>
          )
        )}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#D8D5C9] bg-white px-6 py-12 text-center">
          <p className="text-base font-extrabold text-[#0E1A16]">
            У цій рубриці поки немає опублікованих матеріалів
          </p>
          <p className="mt-1 text-xs text-[#5A6560]">
            Редакція КурсРадар регулярно додає нові огляди валютного ринку.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((article) => {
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
                className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-[#E4E2D9] bg-white transition duration-200 hover:-translate-y-0.5 hover:border-[#0E1A16] hover:shadow-[0_12px_30px_rgba(14,26,22,0.08)]"
              >
                <div>
                  <div className="aspect-[1200/630] w-full overflow-hidden border-b border-[#EFECE3] bg-[#0E1A16]">
                    <img
                      src={`/news-og/${article.slug}?variant=cover`}
                      alt={article.title}
                      width={1200}
                      height={630}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                    />
                  </div>

                  <div className="p-6 pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#EFECE3] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0F4C3A]">
                        {CATEGORY_LABELS[article.category]}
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
                </div>

                <div className="mx-6 mt-5 mb-6 flex items-center justify-between border-t border-[#EFECE3] pt-4 text-xs text-[#5A6560]">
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
    </>
  );
}
