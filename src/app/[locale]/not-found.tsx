import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Calculator, Globe2, Home, Newspaper } from 'lucide-react';

export const metadata: Metadata = {
 title: 'Сторінку не знайдено (404)',
 description: 'Запитувана сторінка на КурсРадар не знайдена або була переміщена.',
 robots: {
 index: false,
 follow: false,
 },
};

export default function LocaleNotFound() {
 return (
 <section className="mx-auto my-8 max-w-2xl rounded-md border border-kr-border bg-kr-surface p-8 text-center sm:p-12">
 <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-kr-surface px-3.5 py-1 font-mono text-xs font-bold text-kr-accent">
 Помилка 404
 </div>

 <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-kr-text sm:text-3xl">
 Сторінку не знайдено
 </h1>

 <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-kr-muted">
 Можливо, відділення закрилося або адреса сторінки змінилася. Скористайтеся швидкими
 посиланнями нижче, щоб знайти актуальний курс валют.
 </p>

 <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
 <Link
 href="/"
 className="inline-flex items-center gap-2 rounded-md bg-kr-surface px-4 py-2.5 text-sm font-extrabold text-kr-accent transition hover:bg-kr-accent"
 >
 <Home className="h-4 w-4" />
 На головну
 </Link>
 <Link
 href="/cities"
 className="inline-flex items-center gap-2 rounded-md border border-kr-border bg-kr-bg px-4 py-2.5 text-sm font-bold text-kr-text transition hover:border-kr-accent hover:bg-kr-surface"
 >
 <Globe2 className="h-4 w-4 text-kr-accent" />
 Усі міста
 </Link>
 <Link
 href="/converter"
 className="inline-flex items-center gap-2 rounded-md border border-kr-border bg-kr-bg px-4 py-2.5 text-sm font-bold text-kr-text transition hover:border-kr-accent hover:bg-kr-surface"
 >
 <Calculator className="h-4 w-4 text-kr-accent" />
 Конвертер
 </Link>
 <Link
 href="/news"
 className="inline-flex items-center gap-2 rounded-md border border-kr-border bg-kr-bg px-4 py-2.5 text-sm font-bold text-kr-text transition hover:border-kr-accent hover:bg-kr-surface"
 >
 <Newspaper className="h-4 w-4 text-kr-accent" />
 Новини
 </Link>
 </div>

 <div className="mt-6 border-t border-kr-border pt-5">
 <Link
 href="/kyiv/usd"
 className="inline-flex items-center gap-1.5 text-xs font-bold text-kr-accent hover:underline"
 >
 <ArrowLeft className="h-3.5 w-3.5" />
 Переглянути курс долара у Києві
 </Link>
 </div>
 </section>
 );
}
