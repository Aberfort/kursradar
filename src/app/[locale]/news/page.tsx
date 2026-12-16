import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { ChevronRight, Newspaper } from 'lucide-react';
import { getPublishedArticles } from '@/lib/data/articles';
import { NewsDirectoryClient } from '@/components/news/NewsDirectoryClient';
import { buildPageMetadata } from '@/lib/seo';

export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: 'Новини та аналітика валютного ринку України',
  description:
    'Актуальні новини валютного ринку України, рішення НБУ, поради щодо вигідного обміну готівки та огляди курсів.',
  path: '/news',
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
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#C8F169]/30 bg-[#C8F169]/10 px-3.5 py-1 text-xs font-semibold text-[#C8F169]">
            <Newspaper className="h-3.5 w-3.5" />
            Редакція КурсРадар
          </span>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
            Новини та аналітика{' '}
            <span className="text-[#C8F169]">валютного ринку України</span>
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#B4C1BB] sm:text-base">
            Огляди готівкового ринку, рішення НБУ, практичні поради щодо обміну валюти та
            ключові події, що впливають на курс гривні.
          </p>
        </div>
      </section>

      <NewsDirectoryClient articles={list} />
    </div>
  );
}
