import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { buildPageMetadata } from '@/lib/seo';

export const revalidate = 86400;

export const metadata: Metadata = buildPageMetadata({
  title: 'Умови використання сервісу',
  description:
    'Правила та умови використання інформаційного сервісу моніторингу курсів валют КурсРадар.',
  path: '/terms',
});

export default async function TermsPage({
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
          Умови використання (Terms of Use)
        </h1>
        <p className="mt-1 text-xs text-slate-500">Останнє оновлення: грудень 2026</p>
      </div>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">1. Статус сервісу</h2>
        <p>
          Вебсайт <strong>КурсРадар</strong> є виключно інформаційно-довідковим агрегатором.
          Сервіс не є банком або небанківською фінансовою установою (НФУ), не здійснює
          операцій із купівлі, продажу чи обміну іноземної валюти та не приймає грошові
          кошти від користувачів.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">2. Інформаційний характер курсів</h2>
        <p>
          Опубліковані на сайті курси валют, адреси, телефони та графіки роботи надаються з
          ознайомчою метою на підставі відкритих даних фінансових установ або інформації,
          переданої партнерами. Готівкові курси на касах можуть змінюватися протягом дня без
          попереднього повідомлення. Запит на фіксацію курсу через сайт не є публічною
          офертою — остаточний курс та наявність готівки підтверджуються безпосередньо
          касиром відділення.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">3. Скарги та індекс актуальності</h2>
        <p>
          Користувачі можуть повідомляти про невідповідність курсу на касі, відсутність
          готівки або зачинене відділення. Заборонено автоматизовану накрутку відгуків чи
          поширення завідомо неправдивої інформації про конкурентів — такі звернення
          модеруються та відхиляються адміністрацією.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">4. Зворотний звʼязок</h2>
        <p>
          Якщо ви є представником фінансової установи та виявили неточність у даних вашого
          відділення або бажаєте видалити/оновити інформацію, зверніться на{' '}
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
