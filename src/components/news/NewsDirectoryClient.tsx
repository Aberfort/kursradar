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
 ? 'bg-kr-accent text-kr-accent-ink'
 : 'border border-kr-border bg-kr-surface text-kr-muted hover:border-kr-accent'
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
 ? 'bg-kr-accent text-kr-accent-ink'
 : 'border border-kr-border bg-kr-surface text-kr-muted hover:border-kr-accent'
 }`}
 >
 {label}
 </button>
 )
 )}
 </div>

 {visible.length === 0 ? (
 <div className="rounded-md border border-dashed border-kr-border bg-kr-surface px-6 py-12 text-center">
 <p className="text-base font-extrabold text-kr-text">
 У цій рубриці поки немає опублікованих матеріалів
 </p>
 <p className="mt-1 text-xs text-kr-muted">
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
 className="group flex flex-col justify-between overflow-hidden rounded-md border border-kr-border bg-kr-surface transition duration-200 hover:-translate-y-0.5 hover:border-kr-accent hover:shadow-[0_12px_30px_rgba(14,26,22,0.08)]"
 >
 <div>
 {article.imageUrl && (
 <div className="aspect-[1200/630] w-full overflow-hidden border-b border-kr-border bg-kr-bg">
 <img
 src={article.imageUrl}
 alt={article.title}
 width={1200}
 height={630}
 loading="lazy"
 referrerPolicy="no-referrer"
 onError={(e) => {
 const parent = e.currentTarget.parentElement;
 if (parent) parent.style.display = 'none';
 }}
 className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
 />
 </div>
 )}

 <div className="p-6 pb-0">
 <div className="flex flex-wrap items-center gap-2">
 <span className="rounded-full bg-kr-bg px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-kr-accent">
 {CATEGORY_LABELS[article.category]}
 </span>
 {article.authorType === 'partner' && (
 <span className="inline-flex items-center gap-1 rounded-full bg-kr-bg px-2 py-0.5 font-mono text-[10px] font-bold text-kr-accent">
 <Crown className="h-3 w-3" />
 Партнер
 </span>
 )}
 </div>

 <h2 className="mt-3 text-lg font-extrabold leading-snug tracking-tight text-kr-text group-hover:text-kr-accent">
 {article.title}
 </h2>

 <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-kr-muted">
 {article.excerpt}
 </p>
 </div>
 </div>

 <div className="mx-6 mt-5 mb-6 flex items-center justify-between border-t border-kr-border pt-4 text-xs text-kr-muted">
 <div>
 <span className="block font-semibold text-kr-text">
 {article.authorName}
 </span>
 <span className="font-mono text-[11px]">{pubDate}</span>
 </div>
 <span className="flex h-7 w-7 items-center justify-center rounded-full bg-kr-bg text-kr-text transition group-hover:bg-kr-bg group-hover:text-kr-accent">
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
