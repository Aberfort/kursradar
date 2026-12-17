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
  Newspaper,
  PlusCircle,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  ARTICLE_CATEGORIES,
  type ArticleCategory,
  type ArticleCommentDTO,
  type ArticleDTO,
} from '@/lib/data/articles';

interface AdminArticlesPanelProps {
  initialArticles: ArticleDTO[];
  initialComments?: ArticleCommentDTO[];
  cities: { slug: string; nameUk: string }[];
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  pending_review: { label: 'На модерації', cls: 'bg-amber-500/15 text-amber-800' },
  published: { label: 'Опубліковано', cls: 'bg-[#0F4C3A]/12 text-[#0F4C3A]' },
  draft: { label: 'Чернетка', cls: 'bg-[#EFECE3] text-[#5A6560]' },
  rejected: { label: 'Відхилено', cls: 'bg-rose-500/12 text-rose-700' },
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
    'rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#0E1A16]';

  return (
    <section className="rounded-2xl border border-[#E4E2D9] bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
            <Newspaper className="h-3.5 w-3.5" /> Контент і модерація
          </span>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#0E1A16]">
            Новинна стрічка та статті PRO-партнерів
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pendingCount > 0 && (
            <span className="rounded-full bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-800">
              Статей на модерації: {pendingCount}
            </span>
          )}
          {pendingCommentsCount > 0 && (
            <span className="rounded-full bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-800">
              Коментарів: {pendingCommentsCount}
            </span>
          )}
          <button
            type="button"
            disabled={busy === 'tg-mpg'}
            onClick={handleTelegramMpgPull}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#0E1A16] bg-white px-3.5 py-2 text-xs font-extrabold text-[#0E1A16] transition hover:bg-[#EFECE3] disabled:opacity-60"
          >
            <Send className={`h-3.5 w-3.5 ${busy === 'tg-mpg' ? 'animate-pulse' : ''}`} />
            {busy === 'tg-mpg' ? 'Публікація в TG...' : 'Новина з @mpg_finance → TG'}
          </button>
          <button
            type="button"
            disabled={busy === 'auto-news'}
            onClick={handleAutoNewsPull}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0E1A16] px-3.5 py-2 text-xs font-extrabold text-[#C8F169] transition hover:bg-[#13231E] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${busy === 'auto-news' ? 'animate-spin' : ''}`}
            />
            {busy === 'auto-news' ? 'Генерація та публікація...' : 'Автостаття (RSS → Сайт + Threads)'}
          </button>
        </div>
      </div>

      {notice && (
        <p
          className={`mt-4 rounded-xl border px-4 py-2.5 text-sm font-semibold ${
            notice.ok
              ? 'border-[#0F4C3A]/20 bg-[#0F4C3A]/8 text-[#0F4C3A]'
              : 'border-rose-300 bg-rose-50 text-rose-700'
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* Create Article Form */}
      <form
        onSubmit={handleCreate}
        className="mt-5 space-y-3 rounded-2xl border border-[#EFECE3] p-5"
      >
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0E1A16]">
          <PlusCircle className="h-4 w-4 text-[#0F4C3A]" />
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
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#3F4A45]">
            <input
              type="checkbox"
              checked={publishNow}
              onChange={(e) => setPublishNow(e.target.checked)}
              className="h-4 w-4 accent-[#0E1A16]"
            />
            Опублікувати одразу
          </label>
          <button
            type="submit"
            disabled={busy === 'create'}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0E1A16] px-4 py-2.5 text-sm font-extrabold text-[#C8F169] transition hover:bg-[#13231E] disabled:opacity-60"
          >
            {busy === 'create' && <Loader2 className="h-4 w-4 animate-spin" />}
            Зберегти статтю
          </button>
        </div>
      </form>

      {/* Articles & Moderation Queue */}
      <div className="mt-6 space-y-3">
        {articles.length === 0 ? (
          <p className="text-sm text-[#5A6560]">Статей ще немає.</p>
        ) : (
          articles.map((art) => {
            const st = STATUS_META[art.status] ?? STATUS_META.draft;
            return (
              <div
                key={art.id}
                className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#EFECE3] bg-[#F6F5F0] p-4"
              >
                <div className="max-w-2xl space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${st.cls}`}>
                      {st.label}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#5A6560]">
                      {ARTICLE_CATEGORIES[art.category]}
                    </span>
                    {art.authorType === 'partner' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0E1A16] px-2 py-0.5 font-mono text-[10px] font-bold text-[#C8F169]">
                        <Crown className="h-3 w-3" />
                        PRO: {art.authorName}
                      </span>
                    )}
                  </div>

                  <h4 className="text-sm font-extrabold text-[#0E1A16]">{art.title}</h4>
                  <p className="text-xs text-[#5A6560]">{art.excerpt}</p>
                  {art.moderationNote && (
                    <p className="text-xs font-semibold text-rose-700">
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
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E4E2D9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F4C3A] hover:border-[#0E1A16]"
                      >
                        <Send className="h-3 w-3" />
                        У TG
                      </button>
                      <button
                        type="button"
                        disabled={busy === `${art.id}-post_threads`}
                        onClick={() => handleModerate(art.id, 'post_threads')}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E4E2D9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0E1A16] hover:border-[#0E1A16]"
                      >
                        <Send className="h-3 w-3" />
                        У Threads
                      </button>
                      <Link
                        href={`/news/${art.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E4E2D9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0E1A16] hover:border-[#0E1A16]"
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
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0E1A16] px-3 py-1.5 text-xs font-bold text-[#C8F169] hover:bg-[#13231E]"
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
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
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
                      className="cursor-pointer rounded-lg border border-[#E4E2D9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#5A6560] hover:text-[#0E1A16]"
                    >
                      У чернетку
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy === `${art.id}-delete`}
                    onClick={() => handleModerate(art.id, 'delete')}
                    aria-label="Видалити статтю"
                    className="cursor-pointer rounded-lg p-1.5 text-[#5A6560] hover:bg-rose-50 hover:text-rose-700"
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
      <div className="mt-8 border-t border-[#EFECE3] pt-6">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#0F4C3A]" />
          <h3 className="text-base font-extrabold text-[#0E1A16]">
            Модерація коментарів ({pendingCommentsCount} нових / {comments.length} усього)
          </h3>
        </div>

        <div className="mt-3 space-y-2.5">
          {comments.length === 0 ? (
            <p className="text-xs text-[#5A6560]">Коментарів до статей ще немає.</p>
          ) : (
            comments.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[#EFECE3] bg-[#F6F5F0] p-4 text-xs"
              >
                <div className="max-w-2xl space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold ${
                        c.status === 'pending'
                          ? 'bg-amber-500/15 text-amber-800'
                          : c.status === 'approved'
                            ? 'bg-[#0F4C3A]/12 text-[#0F4C3A]'
                            : 'bg-rose-500/12 text-rose-700'
                      }`}
                    >
                      {c.status === 'pending'
                        ? 'На модерації'
                        : c.status === 'approved'
                          ? 'Схвалено'
                          : 'Відхилено'}
                    </span>
                    <strong className="text-[#0E1A16]">{c.authorName}</strong>
                    {c.articleTitle && (
                      <span className="text-[#5A6560]">→ {c.articleTitle}</span>
                    )}
                  </div>
                  <p className="text-sm text-[#24302B]">{c.content}</p>
                </div>

                <div className="flex items-center gap-1.5">
                  {c.status !== 'approved' && (
                    <button
                      type="button"
                      disabled={busy === `comment-${c.id}-approve`}
                      onClick={() => handleModerateComment(c.id, 'approve')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0E1A16] px-2.5 py-1.5 font-bold text-[#C8F169] hover:bg-[#13231E]"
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
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 font-bold text-white hover:bg-rose-700"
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
                    className="cursor-pointer rounded-lg p-1.5 text-[#5A6560] hover:bg-rose-50 hover:text-rose-700"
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
