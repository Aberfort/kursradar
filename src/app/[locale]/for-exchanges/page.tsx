import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { CheckCircle2, ChevronRight, Code2, ShieldCheck, Store } from 'lucide-react';
import { CONTACT_EMAIL } from '@/lib/contact';
import { buildBreadcrumbJsonLd, buildPageMetadata, safeJsonLd } from '@/lib/seo';

export const revalidate = 86400;

export const metadata: Metadata = buildPageMetadata({
 title: 'Для власників обмінників — безкоштовне підключення',
 description:
 'Підключіть мережу обмінників до КурсРадар безкоштовно: оновлення курсів через кабінет або Telegram-бот, статус Партнер за віджет і чесне сортування.',
 path: '/for-exchanges',
});

export default async function ForExchangesPage({
 params,
}: {
 params: Promise<{ locale: string }>;
}) {
 const { locale } = await params;
 setRequestLocale(locale);

 return (
 <div className="space-y-8">
 <script
 type="application/ld+json"
 dangerouslySetInnerHTML={{
 __html: safeJsonLd(
 buildBreadcrumbJsonLd([
 { name: 'Головна', path: '/' },
 { name: 'Для обмінників', path: '/for-exchanges' },
 ])
 ),
 }}
 />
 <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-kr-muted">
 <Link href="/" className="hover:text-kr-accent">
 Головна
 </Link>
 <ChevronRight className="h-3.5 w-3.5 opacity-60" />
 <span className="font-semibold text-kr-text">Для обмінників</span>
 </nav>

 {/* Hero */}
 <section className="rounded-md border border-kr-border bg-kr-surface px-6 py-9 text-kr-text sm:px-10">
 <span className="inline-flex items-center gap-2 rounded-full border border-kr-accent/40 bg-kr-accent/10 px-3.5 py-1 text-xs font-semibold text-kr-accent">
 <Store className="h-3.5 w-3.5" />
 Для ліцензованих пунктів обміну (НФУ)
 </span>
 <h1 className="mt-4 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight text-kr-text sm:text-4xl">
 Немає сайту з курсом або хочете більше клієнтів?{' '}
 <span className="text-kr-accent">Додайте касу безкоштовно</span>
 </h1>
 <p className="mt-3 max-w-2xl text-sm leading-relaxed text-kr-muted sm:text-base">
 КурсРадар об’єднує реальні готівкові курси по 30 містах України. Базове сортування
 завжди йде за найвигіднішим курсом, а PRO-партнери можуть закріплюватися вгорі
 списку з чіткою позначкою <strong className="text-white">«Партнер»</strong> — без
 прихованої реклами.
 </p>
 </section>

 {/* 3 Honest Tiers */}
 <div className="grid gap-5 lg:grid-cols-3">
 {/* Free */}
 <div className="flex flex-col justify-between rounded-md border border-kr-border bg-kr-surface p-6">
 <div>
 <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-kr-accent">
 Базовий
 </span>
 <h2 className="mt-1 text-xl font-extrabold text-kr-text">
 Безкоштовний кабінет
 </h2>
 <p className="mt-1 font-mono text-2xl font-extrabold text-kr-text">0 ₴ / міс</p>
 <p className="mt-2 text-xs leading-relaxed text-kr-muted">
 Ідеально для локальних обмінників без власного сайту або XML-фіду.
 </p>
 <ul className="mt-4 space-y-2.5 text-xs text-kr-text">
 {[
 'Окрема SEO-сторінка для кожного відділення та мережі',
 'Миттєве оновлення курсів (роздріб + опт) у кабінеті або Telegram-боті',
 'Відображення на інтерактивній карті міста',
 'Автоматична звірка з реєстром ПОВ НБУ',
 ].map((t) => (
 <li key={t} className="flex items-start gap-2">
 <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-kr-accent" />
 <span>{t}</span>
 </li>
 ))}
 </ul>
 </div>
 <a
 href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Підключення безкоштовного кабінету обмінника')}`}
 className="mt-6 inline-flex items-center justify-center rounded-md border border-kr-border bg-kr-surface px-4 py-2.5 text-xs font-extrabold text-kr-text transition hover:bg-kr-accent hover:text-kr-accent-ink"
 >
 Подати заявку на підключення
 </a>
 </div>

 {/* Barter Partner */}
 <div className="flex flex-col justify-between rounded-md border-2 border-kr-border bg-kr-surface p-6 text-kr-text ">
 <div>
 <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-kr-accent">
 Рекомендуємо • Бартер
 </span>
 <h2 className="mt-1 text-xl font-extrabold text-kr-text">
 Партнер за віджет
 </h2>
 <p className="mt-1 font-mono text-2xl font-extrabold text-kr-accent">
 0 ₴ / 3 місяці
 </p>
 <p className="mt-2 text-xs leading-relaxed text-kr-muted">
 Встановіть наш легкий інформер або 1-рядкову HTML-кнопку на своєму сайті й
 отримайте повний партнерський функціонал.
 </p>
 <ul className="mt-4 space-y-2.5 text-xs text-kr-text">
 {[
 'Усе з базового безкоштовного кабінету',
 'Прямі запити клієнтів на обмін у Telegram вашому касиру',
 'Позначка «Партнер» на картках і сторінці мережі',
 'Статистика переглядів, маршрутів і кліків по телефону',
 ].map((t) => (
 <li key={t} className="flex items-start gap-2">
 <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-kr-accent" />
 <span>{t}</span>
 </li>
 ))}
 </ul>
 </div>
 <Link
 href="/informer"
 className="mt-6 inline-flex items-center justify-center gap-2 rounded-md bg-kr-accent px-4 py-2.5 text-xs font-extrabold text-kr-accent-ink transition hover:opacity-90"
 >
 <Code2 className="h-4 w-4" />
 Взяти код інформера →
 </Link>
 </div>

 {/* PRO */}
 <div className="flex flex-col justify-between rounded-md border border-kr-border bg-kr-surface p-6">
 <div>
 <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-kr-accent">
 Мережам (PRO)
 </span>
 <h2 className="mt-1 text-xl font-extrabold text-kr-text">
 Автоматизація та бренд
 </h2>
 <p className="mt-1 font-mono text-2xl font-extrabold text-kr-text">
 від 1 900 ₴ / міс
 </p>
 <p className="mt-2 text-xs leading-relaxed text-kr-muted">
 До 5 відділень у базовому PRO; для більших мереж — прозорий розрахунок за
 кількістю міст і точок.
 </p>
 <ul className="mt-4 space-y-2.5 text-xs text-kr-text">
 {[
 'Автосинхронізація курсів із вашого JSON/XML API кожні 15 хв',
 'Закріплене розміщення вгорі списку міста з позначкою «Партнер»',
 'Офіційні відповіді на відгуки клієнтів',
 'Публікація новин та акцій мережі у стрічці /news',
 ].map((t) => (
 <li key={t} className="flex items-start gap-2">
 <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-kr-accent" />
 <span>{t}</span>
 </li>
 ))}
 </ul>
 </div>
 <a
 href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Запит на PRO-підключення мережі обмінників')}`}
 className="mt-6 inline-flex items-center justify-center rounded-md bg-kr-surface px-4 py-2.5 text-xs font-extrabold text-kr-accent transition hover:bg-kr-surface"
 >
 Обговорити підключення
 </a>
 </div>
 </div>

 <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-kr-border bg-kr-surface px-5 py-4 text-xs text-kr-muted">
 <span>Вже маєте підключений акаунт мережі обмінників?</span>
 <Link
 href="/partner"
 rel="nofollow"
 className="font-mono font-semibold text-kr-accent underline-offset-4 hover:underline"
 >
 Увійти в кабінет партнера →
 </Link>
 </div>
 </div>
 );
}
