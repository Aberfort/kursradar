import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Умови використання сервісу',
  description:
    'Правила та умови використання інформаційного сервісу моніторингу курсів валют КурсРадар.',
  alternates: {
    canonical: '/terms',
  },
};

export default function TermsPage() {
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
          попереднього повідомлення. Перед обміном великих сум рекомендуємо уточнювати
          наявність готівки та актуальний курс безпосередньо у відділенні.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">3. Скарги та індекс довіри</h2>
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
            href="mailto:admin@kursradar.com.ua"
            className="font-semibold text-emerald-700 underline"
          >
            admin@kursradar.com.ua
          </a>
          .
        </p>
      </section>
    </article>
  );
}
