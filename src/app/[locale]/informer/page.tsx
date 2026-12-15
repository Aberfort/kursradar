import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Code2 } from 'lucide-react';
import { getCities } from '@/lib/data/repository';
import { InformerBuilder } from '@/components/informer/InformerBuilder';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Інформер курсів валют для сайту — безкоштовний віджет',
  description:
    'Встановіть безкоштовний живий інформер готівкових курсів USD, EUR та PLN для вашого міста на будь-який сайт або блог за 1 хвилину.',
  alternates: {
    canonical: '/informer',
  },
};

export default async function InformerPage() {
  const rawCities = await getCities();
  const cities = [...rawCities].sort(
    (a, b) => b.branchCount - a.branchCount || b.population - a.population
  );
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(
    /\/$/,
    ''
  );

  return (
    <div className="space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-[#5A6560]">
        <Link href="/" className="hover:text-[#0F4C3A]">
          Головна
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <span className="font-semibold text-[#0E1A16]">Інформер курсів</span>
      </nav>

      <section className="relative overflow-hidden rounded-[28px] border border-[#1E332B] bg-[#0E1A16] px-6 py-9 text-[#F6F5F0] shadow-xl sm:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#C8F169]/10 blur-3xl"
        />
        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#C8F169]/30 bg-[#C8F169]/10 px-3.5 py-1 text-xs font-semibold text-[#C8F169]">
            <Code2 className="h-3.5 w-3.5" />
            Безкоштовний віджет
          </span>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
            Інформер готівкових курсів валют{' '}
            <span className="text-[#C8F169]">для вашого сайту</span>
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#B4C1BB] sm:text-base">
            Вставте актуальні курси долара, євро та злотого для будь-якого міста України
            через легкий HTML-віджет. Автоматичне оновлення кожні 30 хвилин, темна та
            світла теми.
          </p>
        </div>
      </section>

      <InformerBuilder cities={cities} siteUrl={siteUrl} />
    </div>
  );
}
