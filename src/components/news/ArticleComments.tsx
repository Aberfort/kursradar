'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, MessageSquare, Send } from 'lucide-react';
import type { ArticleCommentDTO } from '@/lib/data/articles';

interface ArticleCommentsProps {
  articleId: number;
  initialComments: ArticleCommentDTO[];
}

export function ArticleComments({ articleId, initialComments }: ArticleCommentsProps) {
  const [authorName, setAuthorName] = useState('');
  const [content, setContent] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSubmitted(false);
    try {
      const res = await fetch('/api/news/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articleId,
          authorName,
          content,
          website,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не вдалося надіслати коментар');
        return;
      }
      setAuthorName('');
      setContent('');
      setSubmitted(true);
    } catch {
      setError('Помилка мережі. Спробуйте ще раз.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8">
      <div className="flex items-center gap-2">
        <MessageSquare className="h-5 w-5 text-[#0F4C3A]" />
        <h2 className="text-lg font-extrabold tracking-tight text-[#0E1A16]">
          Коментарі ({initialComments.length})
        </h2>
      </div>
      <p className="mt-1 text-xs text-[#5A6560]">
        Усі коментарі проходять попередню модерацію редакцією, щоб зберігати змістовне
        обговорення без спаму.
      </p>

      {/* Approved Comments List */}
      <div className="mt-5 space-y-3">
        {initialComments.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#E4E2D9] bg-[#F6F5F0] px-4 py-5 text-center text-xs text-[#5A6560]">
            Поки немає коментарів — поділіться вашою думкою першим.
          </p>
        ) : (
          initialComments.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-[#EFECE3] bg-[#F6F5F0] p-4"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <strong className="font-bold text-[#0E1A16]">{c.authorName}</strong>
                <span className="font-mono text-[11px] text-[#5A6560]">
                  {new Date(c.createdAt).toLocaleDateString('uk-UA', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#24302B]">
                {c.content}
              </p>
            </div>
          ))
        )}
      </div>

      {/* Add Comment Form */}
      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-3 border-t border-[#EFECE3] pt-5"
      >
        <h3 className="text-sm font-extrabold text-[#0E1A16]">Залишити коментар</h3>

        {/* Honeypot anti-spam */}
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          className="hidden"
          aria-hidden="true"
        />

        <input
          type="text"
          required
          minLength={2}
          maxLength={60}
          placeholder="Ваше ім’я"
          value={authorName}
          onChange={(e) => setAuthorName(e.target.value)}
          className="w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3.5 py-2.5 text-sm text-[#0E1A16] outline-none focus:border-[#0E1A16] focus:bg-white sm:max-w-xs"
        />

        <textarea
          required
          minLength={5}
          maxLength={1500}
          rows={3}
          placeholder="Ваш коментар до статті..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3.5 py-2.5 text-sm text-[#0E1A16] outline-none focus:border-[#0E1A16] focus:bg-white"
        />

        {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}
        {submitted && (
          <p className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F4C3A]/20 bg-[#0F4C3A]/8 px-3.5 py-2 text-xs font-semibold text-[#0F4C3A]">
            <CheckCircle2 className="h-4 w-4" />
            Дякуємо! Коментар надіслано на модерацію і з’явиться після перевірки.
          </p>
        )}

        <div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0E1A16] px-4 py-2.5 text-xs font-extrabold text-[#C8F169] transition hover:bg-[#13231E] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Надіслати на модерацію
          </button>
        </div>
      </form>
    </section>
  );
}
