'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, Send, Star } from 'lucide-react';
import type { BranchReviewDTO } from '@/lib/data/reviews';

interface BranchReviewsSectionProps {
 branchId: number;
 branchName: string;
 initialReviews: BranchReviewDTO[];
 averageRating: number | null;
}

export function BranchReviewsSection({
 branchId,
 branchName,
 initialReviews,
 averageRating,
}: BranchReviewsSectionProps) {
 const [rating, setRating] = useState(5);
 const [rateMatched, setRateMatched] = useState<boolean | null>(true);
 const [hoverRating, setHoverRating] = useState<number | null>(null);
 const [authorName, setAuthorName] = useState('');
 const [comment, setComment] = useState('');
 const [website, setWebsite] = useState(''); // honeypot
 const [submitting, setSubmitting] = useState(false);
 const [submitted, setSubmitted] = useState(false);
 const [error, setError] = useState<string | null>(null);

 const displayRating = hoverRating ?? rating;

 async function handleSubmit(e: React.FormEvent) {
 e.preventDefault();
 setSubmitting(true);
 setError(null);
 setSubmitted(false);
 try {
 const res = await fetch('/api/reviews', {
 method: 'POST',
 headers: { 'Content-Type': 'application/json' },
 body: JSON.stringify({
 branchId,
 authorName,
 rating,
 rateMatched,
 comment,
 website,
 }),
 });
 const data = await res.json().catch(() => ({}));
 if (!res.ok) {
 setError(data.error || 'Не вдалося надіслати відгук');
 return;
 }
 setAuthorName('');
 setComment('');
 setRating(5);
 setSubmitted(true);
 } catch {
 setError('Помилка мережі. Спробуйте ще раз.');
 } finally {
 setSubmitting(false);
 }
 }

 return (
 <section className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-8">
 <div className="flex flex-wrap items-center justify-between gap-3">
 <div>
 <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-kr-accent">
 Досвід клієнтів
 </span>
 <h2 className="mt-1 text-xl font-extrabold tracking-tight text-kr-text">
 Відгуки про {branchName} ({initialReviews.length})
 </h2>
 </div>

 {averageRating != null && (
 <div className="inline-flex items-center gap-2 rounded-md border border-kr-border bg-kr-bg px-4 py-2">
 <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
 <span className="font-mono text-lg font-extrabold tabular-nums text-kr-text">
 {averageRating.toFixed(1)}
 </span>
 <span className="text-xs text-kr-muted">/ 5</span>
 </div>
 )}
 </div>

 {/* Approved Reviews */}
 <div className="mt-5 space-y-3">
 {initialReviews.length === 0 ? (
 <p className="rounded-md border border-dashed border-kr-border bg-kr-bg px-4 py-6 text-center text-xs text-kr-muted">
 Поки немає відгуків про це відділення — поділіться враженням після обміну.
 </p>
 ) : (
 initialReviews.map((rev) => (
 <div
 key={rev.id}
 className="rounded-md border border-kr-border bg-kr-bg p-4"
 >
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div className="flex items-center gap-2">
 <strong className="text-sm font-bold text-kr-text">
 {rev.authorName}
 </strong>
 <span className="inline-flex items-center gap-0.5">
 {[1, 2, 3, 4, 5].map((n) => (
 <Star
 key={n}
 className={`h-3.5 w-3.5 ${
 n <= rev.rating
 ? 'fill-amber-400 text-amber-400'
 : 'text-kr-border'
 }`}
 />
 ))}
 </span>
 {rev.rateMatched === true && (
 <span className="rounded-full bg-kr-accent/10 px-2 py-0.5 text-[10px] font-bold text-kr-accent">
 Курс збігся
 </span>
 )}
 {rev.rateMatched === false && (
 <span className="rounded-full bg-kr-danger/10 px-2 py-0.5 text-[10px] font-bold text-kr-danger">
 Курс не збігся
 </span>
 )}
 </div>
 <span className="font-mono text-[11px] text-kr-muted">
 {new Date(rev.createdAt).toLocaleDateString('uk-UA', {
 day: '2-digit',
 month: 'short',
 year: 'numeric',
 })}
 </span>
 </div>
 <p className="mt-2 text-sm leading-relaxed text-kr-text">{rev.comment}</p>
 </div>
 ))
 )}
 </div>

 {/* Add Review Form */}
 <form
 onSubmit={handleSubmit}
 className="mt-6 space-y-3 border-t border-kr-border pt-5"
 >
 <h3 className="text-sm font-extrabold text-kr-text">Залишити відгук</h3>

 <input
 type="text"
 tabIndex={-1}
 autoComplete="off"
 value={website}
 onChange={(e) => setWebsite(e.target.value)}
 className="hidden"
 aria-hidden="true"
 />

 <div className="flex flex-wrap items-center gap-3">
 <span className="text-xs font-semibold text-kr-muted">Ваша оцінка:</span>
 <div className="inline-flex items-center gap-1">
 {[1, 2, 3, 4, 5].map((n) => (
 <button
 key={n}
 type="button"
 onMouseEnter={() => setHoverRating(n)}
 onMouseLeave={() => setHoverRating(null)}
 onClick={() => setRating(n)}
 aria-label={`Оцінка ${n} з 5`}
 className="cursor-pointer p-0.5 transition hover:scale-110"
 >
 <Star
 className={`h-5 w-5 ${
 n <= displayRating
 ? 'fill-amber-400 text-amber-400'
 : 'text-kr-border'
 }`}
 />
 </button>
 ))}
 </div>
 <span className="font-mono text-xs font-bold text-kr-text">{rating}/5</span>
 </div>

 <div className="flex flex-wrap items-center gap-2">
 <span className="text-xs font-semibold text-kr-muted">Курс на касі:</span>
 <button
 type="button"
 onClick={() => setRateMatched(true)}
 className={`cursor-pointer rounded-md px-3 py-1 text-xs font-bold transition ${
 rateMatched === true
 ? 'bg-kr-accent text-kr-accent-ink'
 : 'border border-kr-border bg-kr-bg text-kr-muted'
 }`}
 >
 Курс збігся
 </button>
 <button
 type="button"
 onClick={() => setRateMatched(false)}
 className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${
 rateMatched === false
 ? 'bg-rose-700 text-white'
 : 'border border-kr-border bg-kr-bg text-kr-muted'
 }`}
 >
 Курс не збігся
 </button>
 </div>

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
 minLength={10}
 maxLength={1000}
 rows={3}
 placeholder="Чи відповідав курс на касі, як швидко обслужили, чи були нові купюри?"
 value={comment}
 onChange={(e) => setComment(e.target.value)}
 className="w-full rounded-md border border-kr-border bg-kr-bg px-3.5 py-2.5 text-sm text-kr-text outline-none focus:border-kr-accent focus:bg-kr-surface"
 />

 {error && <p className="text-xs font-semibold text-kr-danger">{error}</p>}
 {submitted && (
 <p className="inline-flex items-center gap-1.5 rounded-md border border-kr-accent/30 bg-kr-accent/8 px-3.5 py-2 text-xs font-semibold text-kr-accent">
 <CheckCircle2 className="h-4 w-4" />
 Дякуємо! Відгук надіслано на модерацію і з’явиться після перевірки.
 </p>
 )}

 <button
 type="submit"
 disabled={submitting}
 className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-kr-surface px-4 py-2.5 text-xs font-extrabold text-kr-accent transition hover:bg-kr-surface disabled:opacity-60"
 >
 {submitting ? (
 <Loader2 className="h-3.5 w-3.5 animate-spin" />
 ) : (
 <Send className="h-3.5 w-3.5" />
 )}
 Надіслати відгук
 </button>
 </form>
 </section>
 );
}
