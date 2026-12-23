'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Loader2, Lock, Newspaper, Send } from 'lucide-react';
import { ARTICLE_CATEGORIES } from '@/lib/data/article-constants';
import type { ArticleDTO } from '@/lib/data/articles';

interface PartnerArticlesPanelProps {
  isPro: boolean;
  initialArticles: ArticleDTO[];
  cities: { slug: string; nameUk: string }[];
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  pending_review: { label: 'На модерації', cls: 'bg-amber-500/15 text-amber-300' },
  published: { label: 'Опубліковано', cls: 'bg-kr-accent/15 text-kr-accent' },
  draft: { label: 'Чернетка', cls: 'bg-kr-bg text-kr-muted' },
  rejected: { label: 'Відхилено', cls: 'bg-kr-danger/15 text-kr-danger' },
};

export function PartnerArticlesPanel({
  isPro,
  initialArticles,
  cities,
}: PartnerArticlesPanelProps) {
  const [articles, setArticles] = useState<ArticleDTO[]>(initialArticles);
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<'partners' | 'market' | 'tips'>('partners');
  const [citySlug, setCitySlug] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/partner/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          excerpt,
          content,
          category,
          citySlug: citySlug || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не вдалося подати статтю');

      setTitle('');
      setExcerpt('');
      setContent('');
      setCitySlug('');
      setNotice({
        ok: true,
        text: 'Статтю відправлено на модерацію редакції КурсРадар.',
      });

      const listRes = await fetch('/api/partner/articles', { cache: 'no-store' });
      if (listRes.ok) {
        const listData = await listRes.json();
        setArticles(listData.articles ?? []);
      }
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Помилка' });
    } finally {
      setBusy(false);
    }
  }

  const field =
    'rounded-md border border-kr-border bg-kr-bg px-3.5 py-2.5 text-sm text-kr-text outline-none focus:border-kr-accent';

  return (
    <section className="rounded-md border border-kr-border bg-kr-surface p-6">
      <div className="flex items-center gap-2">
        <Newspaper className="h-5 w-5 text-kr-accent" />
        <h2 className="text-xl font-extrabold tracking-tight text-kr-text">
          Публікації у стрічці новин
        </h2>
        {!isPro && <Lock className="h-4 w-4 text-kr-muted" />}
      </div>
      <p className="mt-1 text-xs leading-relaxed text-kr-muted">
        Діліться новинами мережі, відкриттям нових відділень або аналітикою ринку. Усі
        публікації проходять премодерацію редакції перед появою на{' '}
        <Link href="/news" className="font-semibold text-kr-accent underline">
          /news
        </Link>
        .
      </p>

      {!isPro ? (
        <p className="mt-4 rounded-md border border-kr-border bg-kr-bg px-4 py-3 text-sm text-kr-muted">
          Подання власних статей доступне партнерам на тарифі <strong className="text-kr-text">PRO</strong>.
        </p>
      ) : (
        <>
          {notice && (
            <p
              className={`mt-4 rounded-md border px-4 py-2.5 text-sm font-semibold ${
                notice.ok
                  ? 'border-kr-accent/30 bg-kr-accent/10 text-kr-accent'
                  : 'border-kr-danger/40 bg-kr-danger/10 text-kr-danger'
              }`}
            >
              {notice.text}
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-12">
              <input
                required
                minLength={5}
                maxLength={160}
                placeholder="Заголовок новини чи статті"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={`${field} sm:col-span-6`}
              />
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as 'partners' | 'market' | 'tips')
                }
                className={`${field} sm:col-span-3`}
              >
                <option value="partners">Новини партнерів</option>
                <option value="market">Аналітика ринку</option>
                <option value="tips">Поради щодо обміну</option>
              </select>
              <select
                value={citySlug}
                onChange={(e) => setCitySlug(e.target.value)}
                className={`${field} sm:col-span-3`}
              >
                <option value="">Уся Україна</option>
                {cities.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.nameUk}
                  </option>
                ))}
              </select>
            </div>

            <input
              required
              minLength={10}
              maxLength={360}
              placeholder="Короткий анонс (1–2 речення)"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              className={`${field} w-full`}
            />

            <textarea
              required
              minLength={40}
              rows={5}
              placeholder="Текст статті (розділяйте абзаци порожнім рядком)"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className={`${field} w-full`}
            />

            <button
              type="submit"
              disabled={busy}
              className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-kr-accent px-4 py-2.5 text-sm font-extrabold text-kr-accent-ink transition hover:opacity-90 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Надіслати на модерацію
            </button>
          </form>

          {articles.length > 0 && (
            <div className="mt-6 space-y-2.5 border-t border-kr-border pt-5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-kr-muted">
                Ваші подані статті
              </h3>
              {articles.map((art) => {
                const st = STATUS_META[art.status] ?? STATUS_META.pending_review;
                return (
                  <div
                    key={art.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-kr-border bg-kr-bg px-4 py-3 text-xs"
                  >
                    <div>
                      <span className={`rounded-md px-2 py-0.5 font-bold ${st.cls}`}>
                        {st.label}
                      </span>
                      <span className="ml-2 font-mono text-kr-muted">
                        {ARTICLE_CATEGORIES[art.category]}
                      </span>
                      <p className="mt-1 text-sm font-bold text-kr-text">{art.title}</p>
                      {art.moderationNote && (
                        <p className="mt-0.5 text-xs text-kr-danger">
                          Модератор: {art.moderationNote}
                        </p>
                      )}
                    </div>
                    {art.status === 'published' && (
                      <Link
                        href={`/news/${art.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 font-bold text-kr-accent hover:underline"
                      >
                        Читати
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
