import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  Clock,
  Mail,
  Radar,
  ShieldCheck,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'Про сервіс та методологію перевірки курсів',
  description:
    'Як працює КурсРадар: джерела курсів валют, перевірка ліцензій НБУ, формула індексу довіри та захист від неактуальних курсів в обмінниках України.',
  alternates: {
    canonical: '/about',
  },
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="rounded-3xl bg-slate-900 px-6 py-10 text-white sm:px-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
          <Radar className="h-3.5 w-3.5" />
          Про проєкт КурсРадар
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Чесний моніторинг готівкових курсів валют в Україні
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
          КурсРадар — незалежний інформаційний агрегатор пунктів обміну валют. Наша мета —
          допомогти швидко знайти найближчий легальний обмінник із реальним курсом на касі,
          прозорими оптовими умовами та зрозумілим рейтингом довіри.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <Building2 className="h-6 w-6 text-emerald-600" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            Лише ліцензовані установи (НФУ)
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Ми додаємо до каталогу пункти обміну, що належать фінансовим компаніям із
            ліцензією Національного банку України (НБУ) на здійснення валютних операцій.
            Для орієнтира ринку поруч завжди відображаються офіційний курс НБУ та курси
            провідних банків.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <Clock className="h-6 w-6 text-blue-600" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            Актуальність та автооновлення
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Курси оновлюються автоматично кожні 30 хвилин у робочий час з офіційних джерел
            мереж обмінників, а партнерські каси можуть оновлювати котирування миттєво через
            авторизований Telegram-бот. Біля кожного курсу показано точний час оновлення.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          <h2 className="text-xl font-bold text-slate-900">
            Методологія індексу довіри та антифрод
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Щоб захистити користувачів від «рекламних» занижених курсів і технічних помилок,
          у КурсРадар працюють два рівні перевірки:
        </p>

        <ul className="mt-4 space-y-3 text-sm text-slate-700">
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              <strong>Автоматичний карантин аномалій:</strong> якщо новий курс відхиляється
              від медіани ринку по місту більше ніж на ±4% (для USD/EUR) або ±6% (для
              PLN/GBP/CHF), система автоматично приховує його до ручної перевірки модератором.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              <strong>Індекс довіри (0–100%):</strong> враховує наявність ліцензії НБУ,
              статус верифікації, свіжість останнього оновлення та реальні підтвердження чи
              скарги відвідувачів («Курс актуальний» / «Курс не актуальний»).
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              <strong>Прозорість опту:</strong> при введенні суми в калькуляторі система
              автоматично застосовує оптовий курс лише тих обмінників, чий мінімальний поріг
              опту (наприклад, від $500 або $1000) відповідає вашій сумі.
            </span>
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6">
        <div className="flex items-center gap-2">
          <Mail className="h-5 w-5 text-emerald-700" />
          <h2 className="text-lg font-bold text-slate-900">
            Для власників обмінників та звʼязок із редакцією
          </h2>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          Хочете додати вашу ліцензовану мережу обмінників у Київ, Львів, Полтаву чи інше
          місто України, пройти верифікацію або налаштувати пряму передачу курсів через
          Telegram-бот чи API? Напишіть нам на{' '}
          <a
            href="mailto:kursradar.ua@gmail.com"
            className="font-semibold text-emerald-800 underline"
          >
            kursradar.ua@gmail.com
          </a>
          .
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold">
          <Link
            href="/kyiv/usd"
            className="rounded-lg bg-emerald-600 px-3.5 py-2 text-white hover:bg-emerald-700"
          >
            Обмінники Києва
          </Link>
          <Link
            href="/lviv/usd"
            className="rounded-lg bg-white px-3.5 py-2 text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Обмінники Львова
          </Link>
          <Link
            href="/poltava/usd"
            className="rounded-lg bg-white px-3.5 py-2 text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Обмінники Полтави
          </Link>
        </div>
      </section>
    </div>
  );
}
