import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import Link from 'next/link';
import { ChevronRight, Code2 } from 'lucide-react';
import { getCities } from '@/lib/data/repository';
import { InformerBuilder } from '@/components/informer/InformerBuilder';
import { buildBreadcrumbJsonLd, buildPageMetadata, safeJsonLd } from '@/lib/seo';

export const revalidate = 1800;

export const metadata: Metadata = buildPageMetadata({
 title: 'Інформер курсів валют для сайту — безкоштовний віджет',
 description:
 'Встановіть безкоштовний живий інформер готівкових курсів USD, EUR та PLN для вашого міста на будь-який сайт або блог за 1 хвилину.',
 path: '/informer',
});

export default async function InformerPage({
 params,
}: {
 params: Promise<{ locale: string }>;
}) {
 const { locale } = await params;
 setRequestLocale(locale);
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
 <script
 type="application/ld+json"
 dangerouslySetInnerHTML={{
 __html: safeJsonLd(
 buildBreadcrumbJsonLd([
 { name: 'Головна', path: '/' },
 { name: 'Інформер курсів', path: '/informer' },
 ])
 ),
 }}
 />
 <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-kr-muted">
 <Link href="/" className="hover:text-kr-accent">
 Головна
 </Link>
 <ChevronRight className="h-3.5 w-3.5 opacity-60" />
 <span className="font-semibold text-kr-text">Інформер курсів</span>
 </nav>

 <section className="relative overflow-hidden rounded-md border border-kr-border bg-kr-surface px-6 py-9 text-kr-text sm:px-10">
 <div
 aria-hidden="true"
 className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-kr-accent/10 blur-3xl"
 />
 <div className="relative max-w-3xl">
 <span className="inline-flex items-center gap-2 rounded-full border border-kr-accent/40 bg-kr-accent/10 px-3.5 py-1 text-xs font-semibold text-kr-accent">
 <Code2 className="h-3.5 w-3.5" />
 Безкоштовний віджет
 </span>
 <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
 Інформер готівкових курсів валют{' '}
 <span className="text-kr-accent">для вашого сайту</span>
 </h1>
 <p className="mt-3 text-sm leading-relaxed text-kr-muted sm:text-base">
 Вставте актуальні курси долара, євро та злотого для будь-якого міста України
 через легкий HTML-віджет. Автоматичне оновлення кожні 30 хвилин, темна та
 світла теми.
 </p>
 </div>
 </section>

 <InformerBuilder cities={cities} siteUrl={siteUrl} />

 {/* Partner Barter Offer */}
 <section className="rounded-md border border-kr-accent/40 bg-kr-surface p-6 text-kr-text sm:p-8">
 <div className="flex flex-wrap items-center justify-between gap-6">
 <div className="max-w-2xl">
 <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-kr-accent">
 Партнерська програма за розміщення віджета
 </span>
 <h2 className="mt-1.5 text-xl font-extrabold text-white sm:text-2xl">
 Безкоштовний статус «Партнер» на 3 місяці для вашого обмінника
 </h2>
 <p className="mt-2 text-sm leading-relaxed text-kr-muted">
 Встановіть наш віджет курсів або компактну HTML-кнопку на своєму сайті (у футері
 чи на головній) і надішліть посилання нам — ми безкоштовно підключимо прямі
 запити клієнтів у Telegram-касир, миттєве оновлення курсів та позначку
 «Партнер» у каталозі.
 </p>
 </div>
 <a
 href="mailto:kursradar.ua@gmail.com?subject=%D0%92%D1%81%D1%82%D0%B0%D0%BD%D0%BE%D0%B2%D0%B8%D0%BB%D0%B8%20%D1%96%D0%BD%D1%84%D0%BE%D1%80%D0%BC%D0%B5%D1%80%20%D0%9A%D1%83%D1%80%D1%81%D0%A0%D0%B0%D0%B4%D0%B0%D1%80%20%E2%80%94%20%D0%BF%D1%96%D0%B4%D0%BA%D0%BB%D1%8E%D1%87%D0%B5%D0%BD%D0%BD%D1%8F%20%D0%BF%D0%B0%D1%80%D1%82%D0%BD%D0%B5%D1%80%D0%B0"
 className="inline-flex shrink-0 items-center gap-2 rounded-md bg-kr-accent px-5 py-3 text-xs font-extrabold text-kr-text transition hover:opacity-90"
 >
 Надіслати посилання на перевірку →
 </a>
 </div>
 </section>

 {/* Trust Badge for Verified Partners */}
 <section className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-8">
 <div className="grid items-center gap-6 lg:grid-cols-12">
 <div className="lg:col-span-7">
 <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-kr-accent">
 Для ліцензованих мереж (НФУ)
 </span>
 <h2 className="mt-1 text-xl font-extrabold text-kr-text">
 Бейдж актуальності «Перевірено КурсРадар»
 </h2>
 <p className="mt-2 text-sm leading-relaxed text-kr-muted">
 Розмістіть компактний бейдж із вашим актуальним індексом на власному сайті.
 Замініть <code className="font-mono text-xs">kyt-kyiv-yaroslavska-47</code>{' '}
 на slug вашого відділення з URL його сторінки на КурсРадар.
 </p>
 <pre className="mt-3 overflow-x-auto rounded-md border border-kr-border bg-kr-bg p-3.5 font-mono text-xs text-kr-text">
 <code>{`<iframe src="${siteUrl}/embed/badge?branch=kyt-kyiv-yaroslavska-47&theme=dark" width="280" height="80" style="border:0;overflow:hidden;border-radius:16px;" loading="lazy" title="Перевірено КурсРадар"></iframe>\n<div style="font-family:sans-serif;font-size:11px;margin-top:4px;"><a href="${siteUrl}/" target="_blank" rel="noopener">Актуальний курс на КурсРадар</a></div>`}</code>
 </pre>
 </div>
 <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-kr-border bg-kr-bg p-5 lg:col-span-5">
 <iframe
 src="/embed/badge?branch=kyt-kyiv-yaroslavska-47&theme=dark"
 width={280}
 height={80}
 className="max-w-full rounded-md border-0"
 title="Бейдж довіри КурсРадар (темний)"
 />
 <iframe
 src="/embed/badge?branch=kyt-kyiv-yaroslavska-47&theme=light"
 width={280}
 height={80}
 className="max-w-full rounded-md border-0"
 title="Бейдж довіри КурсРадар (світлий)"
 />
 </div>
 </div>
 </section>
 </div>
 );
}
