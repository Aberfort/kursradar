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
 <section className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-8">
 <div className="flex items-center gap-2">
 <MessageSquare className="h-5 w-5 text-kr-accent" />
 <h2 className="text-lg font-extrabold tracking-tight text-kr-text">
 Коментарі ({initialComments.length})
 </h2>
 </div>
 <p className="mt-1 text-xs text-kr-muted">
 Усі коментарі проходять попередню модерацію редакцією, щоб зберігати змістовне
 обговорення без спаму.
 </p>

 {/* Approved Comments List */}
 <div className="mt-5 space-y-3">
 {initialComments.length === 0 ? (
 <p className="rounded-md border border-dashed border-kr-border bg-kr-bg px-4 py-5 text-center text-xs text-kr-muted">
 Поки немає коментарів — поділіться вашою думкою першим.
 </p>
 ) : (
 initialComments.map((c) => (
 <div
 key={c.id}
 className="rounded-md border border-kr-border bg-kr-bg p-4"
 >
 <div className="flex items-center justify-between gap-2 text-xs">
 <strong className="font-bold text-kr-text">{c.authorName}</strong>
 <span className="font-mono text-[11px] text-kr-muted">
 {new Date(c.createdAt).toLocaleDateString('uk-UA', {
 day: '2-digit',
 month: 'short',
 year: 'numeric',
 })}
 </span>
 </div>
 <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-kr-text">
 {c.content}
 </p>
 </div>
 ))
 )}
 </div>

 {/* Add Comment Form */}
 <form
 onSubmit={handleSubmit}
 className="mt-6 space-y-3 border-t border-kr-border pt-5"
 >
 <h3 className="text-sm font-extrabold text-kr-text">Залишити коментар</h3>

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
 className="w-full rounded-md border border-kr-border bg-kr-bg px-3.5 py-2.5 text-sm text-kr-text outline-none focus:border-kr-accent focus:bg-kr-surface sm:max-w-xs"
 />

 <textarea
 required
 minLength={5}
 maxLength={1500}
 rows={3}
 placeholder="Ваш коментар до статті..."
 value={content}
 onChange={(e) => setContent(e.target.value)}
 className="w-full rounded-md border border-kr-border bg-kr-bg px-3.5 py-2.5 text-sm text-kr-text outline-none focus:border-kr-accent focus:bg-kr-surface"
 />

 {error && <p className="text-xs font-semibold text-kr-danger">{error}</p>}
 {submitted && (
 <p className="inline-flex items-center gap-1.5 rounded-md border border-kr-accent/30 bg-kr-accent/8 px-3.5 py-2 text-xs font-semibold text-kr-accent">
 <CheckCircle2 className="h-4 w-4" />
 Дякуємо! Коментар надіслано на модерацію і з’явиться після перевірки.
 </p>
 )}

 <div>
 <button
 type="submit"
 disabled={submitting}
 className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-kr-bg px-4 py-2.5 text-xs font-extrabold text-kr-accent transition hover:bg-kr-surface disabled:opacity-60"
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
