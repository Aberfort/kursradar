import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { CheckCircle2, ChevronRight, Code2, ShieldCheck, Store } from 'lucide-react';
import { CONTACT_EMAIL } from '@/lib/contact';
import { buildPageMetadata } from '@/lib/seo';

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
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-[#5A6560]">
        <Link href="/" className="hover:text-[#0F4C3A]">
          Головна
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <span className="font-semibold text-[#0E1A16]">Для обмінників</span>
      </nav>

      {/* Hero */}
      <section className="rounded-[28px] border border-[#1E332B] bg-[#0E1A16] px-6 py-9 text-[#F6F5F0] shadow-xl sm:px-10">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#C8F169]/30 bg-[#C8F169]/10 px-3.5 py-1 text-xs font-semibold text-[#C8F169]">
          <Store className="h-3.5 w-3.5" />
          Для ліцензованих пунктів обміну (НФУ)
        </span>
        <h1 className="mt-4 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
          Немає сайту з курсом або хочете більше клієнтів?{' '}
          <span className="text-[#C8F169]">Додайте касу безкоштовно</span>
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#B4C1BB] sm:text-base">
          КурсРадар об’єднує реальні готівкові курси по 20 містах України. Ми{' '}
          <strong className="text-white">не продаємо перше місце у видачі</strong> —
          сортування завжди чесне за курсом, тому користувачі довіряють нашим цифрам.
        </p>
      </section>

      {/* 3 Honest Tiers */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Free */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#E4E2D9] bg-white p-6">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
              Базовий
            </span>
            <h2 className="mt-1 text-xl font-extrabold text-[#0E1A16]">
              Безкоштовний кабінет
            </h2>
            <p className="mt-1 font-mono text-2xl font-extrabold text-[#0E1A16]">0 ₴ / міс</p>
            <p className="mt-2 text-xs leading-relaxed text-[#5A6560]">
              Ідеально для локальних обмінників без власного сайту або XML-фіду.
            </p>
            <ul className="mt-4 space-y-2.5 text-xs text-[#24302B]">
              {[
                'Окрема SEO-сторінка для кожного відділення та мережі',
                'Миттєве оновлення курсів (роздріб + опт) у кабінеті або Telegram-боті',
                'Відображення на інтерактивній карті міста',
                'Автоматична звірка з реєстром ПОВ НБУ',
              ].map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F4C3A]" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <a
            href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Підключення безкоштовного кабінету обмінника')}`}
            className="mt-6 inline-flex items-center justify-center rounded-xl border border-[#0E1A16] bg-white px-4 py-2.5 text-xs font-extrabold text-[#0E1A16] transition hover:bg-[#0E1A16] hover:text-[#C8F169]"
          >
            Подати заявку на підключення
          </a>
        </div>

        {/* Barter Partner */}
        <div className="flex flex-col justify-between rounded-3xl border-2 border-[#0E1A16] bg-[#0E1A16] p-6 text-[#F6F5F0] shadow-lg">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#C8F169]">
              Рекомендуємо • Бартер
            </span>
            <h2 className="mt-1 text-xl font-extrabold text-white">
              Партнер за віджет
            </h2>
            <p className="mt-1 font-mono text-2xl font-extrabold text-[#C8F169]">
              0 ₴ / 3 місяці
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#B4C1BB]">
              Встановіть наш легкий інформер або 1-рядкову HTML-кнопку на своєму сайті й
              отримайте повний партнерський функціонал.
            </p>
            <ul className="mt-4 space-y-2.5 text-xs text-[#E6ECE9]">
              {[
                'Усе з базового безкоштовного кабінету',
                'Прямі запити клієнтів на обмін у Telegram вашому касиру',
                'Позначка «Партнер» на картках і сторінці мережі',
                'Статистика переглядів, маршрутів і кліків по телефону',
              ].map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C8F169]" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <Link
            href="/informer"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8F169] px-4 py-2.5 text-xs font-extrabold text-[#0E1A16] transition hover:bg-[#d8fa88]"
          >
            <Code2 className="h-4 w-4" />
            Взяти код інформера →
          </Link>
        </div>

        {/* PRO */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#E4E2D9] bg-white p-6">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
              Мережам (PRO)
            </span>
            <h2 className="mt-1 text-xl font-extrabold text-[#0E1A16]">
              Автоматизація та бренд
            </h2>
            <p className="mt-1 font-mono text-2xl font-extrabold text-[#0E1A16]">
              Індивідуально
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#5A6560]">
              Для мереж із 3+ відділеннями без примусового автопідняття, як на дошках
              оголошень.
            </p>
            <ul className="mt-4 space-y-2.5 text-xs text-[#24302B]">
              {[
                'Автосинхронізація курсів із вашого JSON/XML API кожні 15 хв',
                'Офіційні відповіді на відгуки клієнтів',
                'Публікація новин та акцій мережі у стрічці /news',
                'Окремо позначене партнерське розміщення без спотворення сортування за курсом',
              ].map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0F4C3A]" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <a
            href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Запит на PRO-підключення мережі обмінників')}`}
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#0E1A16] px-4 py-2.5 text-xs font-extrabold text-[#C8F169] transition hover:bg-[#13231E]"
          >
            Обговорити підключення
          </a>
        </div>
      </div>
    </div>
  );
}
