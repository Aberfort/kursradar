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
    <section className="mx-auto my-8 max-w-2xl rounded-[28px] border border-[#E4E2D9] bg-white p-8 text-center shadow-sm sm:p-12">
      <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-[#EFECE3] px-3.5 py-1 font-mono text-xs font-bold text-[#0F4C3A]">
        Помилка 404
      </div>

      <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#0E1A16] sm:text-3xl">
        Сторінку не знайдено
      </h1>

      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#5A6560]">
        Можливо, відділення закрилося або адреса сторінки змінилася. Скористайтеся швидкими
        посиланнями нижче, щоб знайти актуальний курс валют.
      </p>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0E1A16] px-4 py-2.5 text-sm font-extrabold text-[#C8F169] transition hover:bg-[#0F4C3A]"
        >
          <Home className="h-4 w-4" />
          На головну
        </Link>
        <Link
          href="/cities"
          className="inline-flex items-center gap-2 rounded-xl border border-[#D8D5C9] bg-[#F6F5F0] px-4 py-2.5 text-sm font-bold text-[#0E1A16] transition hover:border-[#0E1A16] hover:bg-white"
        >
          <Globe2 className="h-4 w-4 text-[#0F4C3A]" />
          Усі міста
        </Link>
        <Link
          href="/converter"
          className="inline-flex items-center gap-2 rounded-xl border border-[#D8D5C9] bg-[#F6F5F0] px-4 py-2.5 text-sm font-bold text-[#0E1A16] transition hover:border-[#0E1A16] hover:bg-white"
        >
          <Calculator className="h-4 w-4 text-[#0F4C3A]" />
          Конвертер
        </Link>
        <Link
          href="/news"
          className="inline-flex items-center gap-2 rounded-xl border border-[#D8D5C9] bg-[#F6F5F0] px-4 py-2.5 text-sm font-bold text-[#0E1A16] transition hover:border-[#0E1A16] hover:bg-white"
        >
          <Newspaper className="h-4 w-4 text-[#0F4C3A]" />
          Новини
        </Link>
      </div>

      <div className="mt-6 border-t border-[#EFECE3] pt-5">
        <Link
          href="/kyiv/usd"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F4C3A] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Переглянути курс долара у Києві
        </Link>
      </div>
    </section>
  );
}
