'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  Crown,
  ExternalLink,
  Loader2,
  MessageSquare,
  PlusCircle,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  ARTICLE_CATEGORIES,
  type ArticleCategory,
} from '@/lib/data/article-constants';
import type { ArticleCommentDTO, ArticleDTO } from '@/lib/data/articles';

interface AdminArticlesPanelProps {
  initialArticles: ArticleDTO[];
  initialComments?: ArticleCommentDTO[];
  cities: { slug: string; nameUk: string }[];
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  pending_review: {
    label: 'На модерації',
    cls: 'border border-amber-400/30 bg-amber-400/10 text-amber-300',
  },
  published: {
    label: 'Опубліковано',
    cls: 'border border-kr-accent/30 bg-kr-accent/10 text-kr-accent',
  },
  draft: {
    label: 'Чернетка',
    cls: 'border border-kr-border bg-kr-surface text-kr-muted',
  },
  rejected: {
    label: 'Відхилено',
    cls: 'border border-kr-danger/30 bg-kr-danger/10 text-kr-danger',
  },
};

export function AdminArticlesPanel({
  initialArticles,
  initialComments = [],
  cities,
}: AdminArticlesPanelProps) {
  const router = useRouter();
  const [articles, setArticles] = useState<ArticleDTO[]>(initialArticles);
  const [comments, setComments] = useState<ArticleCommentDTO[]>(initialComments);
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [category, setCategory] = useState<ArticleCategory>('market');
  const [citySlug, setCitySlug] = useState('');
  const [publishNow, setPublishNow] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const pendingCount = articles.filter((a) => a.status === 'pending_review').length;
  const pendingCommentsCount = comments.filter((c) => c.status === 'pending').length;

  async function refreshList() {
    const [artRes, comRes] = await Promise.all([
      fetch('/api/admin/articles', { cache: 'no-store' }),
      fetch('/api/admin/comments', { cache: 'no-store' }),
    ]);
    if (artRes.ok) {
      const data = await artRes.json();
      setArticles(data.articles ?? []);
    }
    if (comRes.ok) {
      const data = await comRes.json();
      setComments(data.comments ?? []);
    }
    router.refresh();
  }

  async function handleAutoNewsPull() {
    setBusy('auto-news');
    setNotice(null);
    try {
      const res = await fetch('/api/cron/sync-news?force=1', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Помилка автозбору новин');
      const channels = [
        data.telegram?.sent
          ? data.telegram.withPhoto
            ? 'Telegram з фото'
            : 'Telegram'
          : null,
        data.threads?.sent
          ? `Threads (${data.threads.postIds?.length ?? 2} пости в гілці)`
          : null,
      ].filter(Boolean);
      setNotice({
        ok: Boolean(data.published),
        text: data.published
          ? `Опубліковано: «${data.article?.title}»${channels.length ? ` → ${channels.join(' + ')}` : ''} (${data.reason})`
          : data.reason || 'Свіжих новин не знайдено',
      });
      await refreshList();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Помилка' });
    } finally {
      setBusy(null);
    }
  }

  async function handleTelegramMpgPull() {
    setBusy('tg-mpg');
    setNotice(null);
    try {
      const res = await fetch('/api/cron/telegram-news?force=1', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.reason || 'Помилка публікації в Telegram');
      setNotice({
        ok: Boolean(data.published),
        text: data.published
          ? `У Telegram опубліковано: «${data.headline}» (${data.reason})`
          : data.reason || 'Свіжих новин у @mpg_finance не знайдено',
      });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Помилка' });
    } finally {
      setBusy(null);
    }
  }

  async function handleModerateComment(
    id: number,
    action: 'approve' | 'reject' | 'delete'
  ) {
    setBusy(`comment-${id}-${action}`);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action }),
      });
      if (!res.ok) throw new Error('Не вдалося оновити коментар');
      await refreshList();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Помилка' });
    } finally {
      setBusy(null);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy('create');
    setNotice(null);
    try {
      const res = await fetch('/api/admin/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          excerpt,
          content,
          imageUrl: imageUrl.trim() || null,
          category,
          citySlug: citySlug || null,
          publishNow,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не вдалося створити статтю');

      setTitle('');
      setExcerpt('');
      setContent('');
      setImageUrl('');
      setCitySlug('');
      setNotice({
        ok: true,
        text: publishNow
          ? data.channelSent
            ? 'Статтю опубліковано на сайті та надіслано в @kursradar_ua'
            : 'Статтю опубліковано в стрічці /news'
          : 'Чернетку збережено',
      });
      await refreshList();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Помилка' });
    } finally {
      setBusy(null);
    }
  }

  async function handleModerate(
    id: number,
    action: 'publish' | 'reject' | 'unpublish' | 'delete' | 'post_telegram' | 'post_threads'
  ) {
    let moderationNote: string | null = null;
    if (action === 'reject') {
      const reason = window.prompt('Причина відхилення (побачить партнер):', '');
      if (reason === null) return;
      moderationNote = reason;
    }

    setBusy(`${id}-${action}`);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/articles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action, moderationNote }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Помилка оновлення');
      if (action === 'post_telegram') {
        setNotice({
          ok: Boolean(data.channelSent),
          text: data.channelSent
            ? 'Статтю надіслано в Telegram-канал @kursradar_ua'
            : data.reason || 'Не вдалося надіслати в канал',
        });
      } else if (action === 'post_threads') {
        setNotice({
          ok: Boolean(data.threadsSent),
          text: data.threadsSent
            ? 'Статтю опубліковано в Threads @kursradar_ua (пост + коментар із посиланням)'
            : data.reason || 'Не вдалося опублікувати в Threads',
        });
      } else if (action === 'publish') {
        const channels = [
          data.channelSent ? 'Telegram' : null,
          data.threadsSent ? 'Threads' : null,
        ].filter(Boolean);
        setNotice({
          ok: true,
          text:
            channels.length > 0
              ? `Статтю опубліковано та надіслано в ${channels.join(' + ')}`
              : 'Статтю опубліковано',
        });
      }
      await refreshList();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Помилка' });
    } finally {
      setBusy(null);
    }
  }

  const field =
    'rounded-md border border-kr-border bg-kr-bg px-3 py-2 text-sm text-kr-text placeholder:text-kr-muted outline-none focus:border-kr-accent';

  return (
    <section className="rounded-md border border-kr-border bg-kr-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-kr-accent">
            Контент і модерація
          </span>
          <h2 className="mt-1 text-lg font-bold tracking-tight text-kr-text">
            Новинна стрічка та статті PRO-партнерів
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pendingCount > 0 && (
            <span className="rounded-md border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 font-mono text-xs font-bold text-amber-300 tabular-nums">
              Статей на модерації: {pendingCount}
            </span>
          )}
          {pendingCommentsCount > 0 && (
            <span className="rounded-md border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 font-mono text-xs font-bold text-amber-300 tabular-nums">
              Коментарів: {pendingCommentsCount}
            </span>
          )}
          <button
            type="button"
            disabled={busy === 'tg-mpg'}
            onClick={handleTelegramMpgPull}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-kr-border bg-kr-bg px-3 py-2 text-xs font-bold text-kr-text transition hover:border-kr-accent hover:bg-kr-surface-hover disabled:cursor-not-allowed disabled:opacity-45"
          >
            {busy === 'tg-mpg' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-kr-accent" />
            ) : (
              <Send className="h-3.5 w-3.5 text-kr-accent" />
            )}
            {busy === 'tg-mpg' ? 'Публікація в TG...' : 'Новина з @mpg_finance → TG'}
          </button>
          <button
            type="button"
            disabled={busy === 'auto-news'}
            onClick={handleAutoNewsPull}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-kr-accent px-3.5 py-2 text-xs font-bold text-kr-accent-ink transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${busy === 'auto-news' ? 'animate-spin' : ''}`}
            />
            {busy === 'auto-news'
              ? 'Генерація та публікація...'
              : 'Автостаття (RSS → Сайт + Threads)'}
          </button>
        </div>
      </div>

      {notice && (
        <p
          className={`mt-4 rounded-md border px-4 py-2.5 text-xs font-semibold ${
            notice.ok
              ? 'border-kr-accent/30 bg-kr-accent/10 text-kr-accent'
              : 'border-kr-danger/30 bg-kr-danger/10 text-kr-danger'
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* Create Article Form */}
      <form
        onSubmit={handleCreate}
        className="mt-5 space-y-3 rounded-md border border-kr-border bg-kr-bg p-5"
      >
        <h3 className="flex items-center gap-2 text-sm font-bold text-kr-text">
          <PlusCircle className="h-4 w-4 text-kr-accent" />
          Додати нову статтю від редакції
        </h3>

        <div className="grid gap-3 sm:grid-cols-12">
          <input
            required
            minLength={5}
            maxLength={160}
            placeholder="Заголовок статті"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`${field} sm:col-span-6`}
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ArticleCategory)}
            className={`${field} sm:col-span-3`}
          >
            {(Object.entries(ARTICLE_CATEGORIES) as Array<[ArticleCategory, string]>).map(
              ([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              )
            )}
          </select>
          <select
            value={citySlug}
            onChange={(e) => setCitySlug(e.target.value)}
            className={`${field} sm:col-span-3`}
          >
            <option value="">Без прив’язки до міста</option>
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
          placeholder="Короткий анонс (1–2 речення для стрічки та SEO-опису)"
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          className={`${field} w-full`}
        />

        <input
          type="url"
          maxLength={1000}
          placeholder="URL зображення статті (необов’язково, для автостатей підтягується з першоджерела)"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          className={`${field} w-full`}
        />

        <textarea
          required
          minLength={30}
          rows={6}
          placeholder="Текст статті (розділяйте абзаци порожнім рядком; підзаголовки починайте з «## », списки — з «- »)"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className={`${field} w-full font-sans`}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-kr-muted">
            <input
              type="checkbox"
              checked={publishNow}
              onChange={(e) => setPublishNow(e.target.checked)}
              className="h-4 w-4 accent-kr-accent"
            />
            Опублікувати одразу
          </label>
          <button
            type="submit"
            disabled={busy === 'create'}
            className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-kr-accent px-4 py-2 text-xs font-bold text-kr-accent-ink transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {busy === 'create' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Зберегти статтю
          </button>
        </div>
      </form>

      {/* Articles & Moderation Queue */}
      <div className="mt-6 divide-y divide-kr-border border-t border-kr-border">
        {articles.length === 0 ? (
          <p className="py-6 text-center text-xs text-kr-muted">Статей ще немає.</p>
        ) : (
          articles.map((art) => {
            const st = STATUS_META[art.status] ?? STATUS_META.draft;
            return (
              <div
                key={art.id}
                className="flex flex-wrap items-start justify-between gap-4 py-4 transition hover:bg-kr-surface-hover/50"
              >
                <div className="max-w-2xl space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${st.cls}`}>
                      {st.label}
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
                      {ARTICLE_CATEGORIES[art.category]}
                    </span>
                    {art.authorType === 'partner' && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-kr-accent/30 bg-kr-accent/10 px-2 py-0.5 font-mono text-[10px] font-bold text-kr-accent">
                        <Crown className="h-3 w-3" />
                        PRO: {art.authorName}
                      </span>
                    )}
                  </div>

                  <h4 className="text-sm font-bold text-kr-text">{art.title}</h4>
                  <p className="text-xs leading-relaxed text-kr-muted">{art.excerpt}</p>
                  {art.moderationNote && (
                    <p className="text-xs font-semibold text-kr-danger">
                      Коментар модератора: {art.moderationNote}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {art.status === 'published' && (
                    <>
                      <button
                        type="button"
                        disabled={busy === `${art.id}-post_telegram`}
                        onClick={() => handleModerate(art.id, 'post_telegram')}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-kr-border bg-kr-bg px-2.5 py-1.5 text-xs font-bold text-kr-accent transition hover:border-kr-accent hover:bg-kr-surface-hover disabled:opacity-45"
                      >
                        <Send className="h-3 w-3" />
                        У TG
                      </button>
                      <button
                        type="button"
                        disabled={busy === `${art.id}-post_threads`}
                        onClick={() => handleModerate(art.id, 'post_threads')}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-kr-border bg-kr-bg px-2.5 py-1.5 text-xs font-bold text-kr-text transition hover:border-kr-accent hover:bg-kr-surface-hover disabled:opacity-45"
                      >
                        <Send className="h-3 w-3" />
                        У Threads
                      </button>
                      <Link
                        href={`/news/${art.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 rounded-md border border-kr-border bg-kr-bg px-2.5 py-1.5 text-xs font-bold text-kr-text transition hover:border-kr-accent hover:bg-kr-surface-hover"
                      >
                        Відкрити
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </>
                  )}

                  {art.status !== 'published' && (
                    <button
                      type="button"
                      disabled={busy === `${art.id}-publish`}
                      onClick={() => handleModerate(art.id, 'publish')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-kr-accent px-3 py-1.5 text-xs font-bold text-kr-accent-ink transition hover:opacity-90 disabled:opacity-45"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Опублікувати
                    </button>
                  )}

                  {art.status === 'pending_review' && (
                    <button
                      type="button"
                      disabled={busy === `${art.id}-reject`}
                      onClick={() => handleModerate(art.id, 'reject')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-kr-danger/40 bg-kr-danger/15 px-3 py-1.5 text-xs font-bold text-kr-danger transition hover:bg-kr-danger/25 disabled:opacity-45"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Відхилити
                    </button>
                  )}

                  {art.status === 'published' && (
                    <button
                      type="button"
                      disabled={busy === `${art.id}-unpublish`}
                      onClick={() => handleModerate(art.id, 'unpublish')}
                      className="cursor-pointer rounded-md border border-kr-border bg-kr-bg px-2.5 py-1.5 text-xs font-bold text-kr-muted transition hover:border-kr-muted hover:text-kr-text disabled:opacity-45"
                    >
                      У чернетку
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy === `${art.id}-delete`}
                    onClick={() => handleModerate(art.id, 'delete')}
                    aria-label="Видалити статтю"
                    className="cursor-pointer rounded-md p-1.5 text-kr-muted transition hover:bg-kr-danger/10 hover:text-kr-danger disabled:opacity-45"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Comments Moderation Queue */}
      <div className="mt-8 border-t border-kr-border pt-6">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-kr-accent" />
          <h3 className="text-base font-bold text-kr-text">
            Модерація коментарів ({pendingCommentsCount} нових / {comments.length} усього)
          </h3>
        </div>

        <div className="mt-3 divide-y divide-kr-border">
          {comments.length === 0 ? (
            <p className="py-5 text-xs text-kr-muted">Коментарів до статей ще немає.</p>
          ) : (
            comments.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3.5 text-xs"
              >
                <div className="max-w-2xl space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                        c.status === 'pending'
                          ? 'border border-amber-400/30 bg-amber-400/10 text-amber-300'
                          : c.status === 'approved'
                            ? 'border border-kr-accent/30 bg-kr-accent/10 text-kr-accent'
                            : 'border border-kr-danger/30 bg-kr-danger/10 text-kr-danger'
                      }`}
                    >
                      {c.status === 'pending'
                        ? 'На модерації'
                        : c.status === 'approved'
                          ? 'Схвалено'
                          : 'Відхилено'}
                    </span>
                    <strong className="text-kr-text">{c.authorName}</strong>
                    {c.articleTitle && (
                      <span className="text-kr-muted">→ {c.articleTitle}</span>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed text-kr-text">{c.content}</p>
                </div>

                <div className="flex items-center gap-1.5">
                  {c.status !== 'approved' && (
                    <button
                      type="button"
                      disabled={busy === `comment-${c.id}-approve`}
                      onClick={() => handleModerateComment(c.id, 'approve')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-kr-accent px-2.5 py-1.5 font-bold text-kr-accent-ink transition hover:opacity-90 disabled:opacity-45"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Схвалити
                    </button>
                  )}
                  {c.status === 'pending' && (
                    <button
                      type="button"
                      disabled={busy === `comment-${c.id}-reject`}
                      onClick={() => handleModerateComment(c.id, 'reject')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-kr-danger/40 bg-kr-danger/15 px-2.5 py-1.5 font-bold text-kr-danger transition hover:bg-kr-danger/25 disabled:opacity-45"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Відхилити
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy === `comment-${c.id}-delete`}
                    onClick={() => handleModerateComment(c.id, 'delete')}
                    aria-label="Видалити коментар"
                    className="cursor-pointer rounded-md p-1.5 text-kr-muted transition hover:bg-kr-danger/10 hover:text-kr-danger disabled:opacity-45"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
