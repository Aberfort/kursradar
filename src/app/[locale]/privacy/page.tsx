import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { buildPageMetadata } from '@/lib/seo';

export const revalidate = 86400;

export const metadata: Metadata = buildPageMetadata({
  title: 'Політика конфіденційності',
  description:
    'Як КурсРадар обробляє геолокацію та технічні дані користувачів відповідно до Закону України «Про захист персональних даних».',
  path: '/privacy',
});

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <article className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Політика конфіденційності (Privacy Policy)
        </h1>
        <p className="mt-1 text-xs text-slate-500">Останнє оновлення: грудень 2026</p>
      </div>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">1. Обробка геолокації</h2>
        <p>
          Коли ви натискаєте кнопку «Поруч зі мною», ваш браузер запитує дозвіл на передачу
          поточних координат. Координати використовуються виключно для розрахунку відстані
          до найближчих пунктів обміну валют і <strong>не зберігаються</strong> на серверах
          КурсРадар та не передаються третім особам.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">
          2. Технічні дані та захист від спаму
        </h2>
        <p>
          Під час надсилання звернення («Курс актуальний» або «Курс не актуальний»), відгуку
          чи коментаря ми зберігаємо лише криптографічний HMAC-SHA256 хеш IP-адреси із
          секретним ключем сервера та щомісячною ротацією, щоб запобігти накруткам та спаму.
          Без секретного ключа сервера неможливо відновити або підібрати вашу реальну
          IP-адресу.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">3. Карти та сторонні сервіси</h2>
        <p>
          Для відображення інтерактивної карти використовуються відкриті векторні тайли
          OpenFreeMap (на базі OpenStreetMap). Шрифти інтерфейсу розміщуються локально на
          нашому домені без зовнішніх запитів до Google Fonts. Перехід за кнопкою «Маршрут»
          відкриває зовнішній сервіс Google Maps або Apple Maps відповідно до їхніх політик
          конфіденційності.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">4. Контакти з питань даних</h2>
        <p>
          З будь-яких питань щодо захисту персональних даних звертайтесь на{' '}
          <a
            href="mailto:kursradar.ua@gmail.com"
            className="font-semibold text-emerald-700 underline"
          >
            kursradar.ua@gmail.com
          </a>
          .
        </p>
      </section>
    </article>
  );
}
