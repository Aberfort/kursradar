import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import {
  ArrowRight,
  BellRing,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  Mail,
  MapPin,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { getBenchmarks, getCities } from '@/lib/data/repository';
import { buildPageMetadata } from '@/lib/seo';
import { formatRate } from '@/lib/utils';

export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: 'Про сервіс та методологію перевірки курсів',
  description:
    'Як працює КурсРадар: джерела курсів валют, перевірка ліцензій НБУ, формула індексу актуальності даних та захист від неактуальних курсів в обмінниках України.',
  path: '/about',
});

const TRUST_FACTORS = [
  {
    label: 'Базовий індекс актуальності каси в каталозі',
    delta: '75',
    tone: 'neutral' as const,
  },
  {
    label: 'Верифікований партнер із підтвердженою адресою каси',
    delta: '+10',
    tone: 'positive' as const,
  },
  {
    label: 'Свіже оновлення курсу (до 30 хв / до 3 год)',
    delta: '+10 / +5',
    tone: 'positive' as const,
  },
  {
    label: 'Підтвердження актуальності від відвідувачів (+2 за звіт)',
    delta: 'до +8',
    tone: 'positive' as const,
  },
  {
    label: 'Застарілий курс (понад 12 годин без оновлення)',
    delta: '-15',
    tone: 'negative' as const,
  },
  {
    label: 'Підтверджена модератором скарга на невідповідність курсу',
    delta: '-12',
    tone: 'negative' as const,
  },
];

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [cities, benchmarks] = await Promise.all([getCities(), getBenchmarks()]);
  const totalBranches = cities.reduce((acc, c) => acc + c.branchCount, 0);

  const nbuRates = benchmarks.filter(
    (b) => b.providerKey === 'nbu' && ['USD', 'EUR', 'PLN', 'GBP'].includes(b.currencyCode)
  );

  return (
    <div className="space-y-10">
      {/* Editorial Dark Hero */}
      <section className="relative overflow-hidden rounded-[28px] border border-[#1E332B] bg-[#0E1A16] px-6 py-10 text-[#F6F5F0] shadow-xl sm:px-10 sm:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#C8F169]/10 blur-3xl"
        />

        <div className="relative max-w-4xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#C8F169]/30 bg-[#C8F169]/10 px-3.5 py-1 text-xs font-semibold text-[#C8F169]">
            <Radar className="h-3.5 w-3.5" />
            Методологія та прозорість ринку
          </span>

          <h1 className="mt-5 text-3xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl">
            Чесний моніторинг готівкових курсів{' '}
            <span className="text-[#C8F169]">без сюрпризів на касі</span>
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#B4C1BB]">
            КурсРадар — незалежний інформаційний агрегатор пунктів обміну валют в Україні.
            Ми об’єднуємо реальні роздрібні й оптові котирування легальних мереж, рахуємо
            чисту вигоду з урахуванням відстані та відсіюємо фейкові курси через
            автоматичний карантин.
          </p>

          {/* Live Platform KPI Strip */}
          <div className="mt-8 grid grid-cols-2 gap-4 border-t border-white/10 pt-6 sm:grid-cols-4">
            <div>
              <span className="block font-mono text-2xl font-extrabold tabular-nums text-white">
                {totalBranches}
              </span>
              <span className="text-xs text-[#9BA8A2]">активних відділень у базі</span>
            </div>
            <div>
              <span className="block font-mono text-2xl font-extrabold tabular-nums text-[#C8F169]">
                {cities.length}
              </span>
              <span className="text-xs text-[#9BA8A2]">міст України на карті</span>
            </div>
            <div>
              <span className="block font-mono text-2xl font-extrabold tabular-nums text-white">
                30 хв
              </span>
              <span className="text-xs text-[#9BA8A2]">цикл автосинхронізації</span>
            </div>
            <div>
              <span className="block font-mono text-2xl font-extrabold tabular-nums text-[#C8F169]">
                15–100%
              </span>
              <span className="text-xs text-[#9BA8A2]">індекс актуальності даних</span>
            </div>
          </div>
        </div>
      </section>

      {/* Core Principles 2x2 Grid */}
      <section>
        <div className="mb-5">
          <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
            Принципи роботи
          </span>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0E1A16] sm:text-3xl">
            Як формується видача обмінників
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-7">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0E1A16] text-[#C8F169]">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-[#0E1A16]">
              Автоматична звірка з реєстром ПОВ НБУ
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#5A6560]">
              Мережі в каталозі щоденно звіряються з відкритим Реєстром пунктів обміну
              іноземної валюти НБУ (bank.gov.ua/ua/supervision/ree-pov). Підтверджені
              установи отримують бейдж із датою останньої перевірки в реєстрі замість
              штучних бонусів до рейтингу.
            </p>
          </div>

          <div className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-7">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F4C3A]/10 text-[#0F4C3A]">
              <Clock className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-[#0E1A16]">
              Жива синхронізація та Telegram-касири
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#5A6560]">
              Кожні 30 хвилин автоматичний збирач оновлює курси з офіційних ресурсів мереж
              обмінників, а авторизовані партнери можуть коригувати котирування миттєво через
              Telegram-бот. Біля кожної пропозиції видно точний час останнього оновлення.
            </p>
          </div>

          <div className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-7">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/12 text-amber-700">
              <Compass className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-[#0E1A16]">
              Розумний геопошук та автоматичний опт
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#5A6560]">
              Режим «Оптимальні» зіставляє курсову вигоду на вашу суму з відстанню до каси,
              щоб не їхати через усе місто заради копійчаної різниці. Якщо сума перевищує
              поріг відділення (наприклад, $500 або $1000), система сама перемикає картку на
              оптовий тариф.
            </p>
          </div>

          <div className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-7">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-800">
              <Zap className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-[#0E1A16]">
              Фільтри під реалії українського ринку
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#5A6560]">
              Можна миттєво відфільтрувати каси, що працюють на генераторі під час
              відключень світла, відкриті просто зараз, видають купюри нового зразка або
              розташовані в межах обраного району.
            </p>
          </div>
        </div>
      </section>

      {/* Trust Score Formula & Anti-Fraud Quarantine */}
      <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
              Алгоритм якості даних
            </span>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0E1A16]">
              Формула індексу довіри та карантин аномалій
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E2D9] bg-[#F6F5F0] px-3 py-1 font-mono text-xs font-bold text-[#0F4C3A]">
            <ShieldCheck className="h-4 w-4" />
            Дворівневий антифрод
          </span>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left: Trust Score Breakdown */}
          <div className="lg:col-span-7">
            <h3 className="text-sm font-extrabold text-[#0E1A16]">
              Як обчислюється Індекс актуальності даних (15–100%)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#5A6560]">
              Показник відображає повноту та свіжість даних каси без штучних бонусів за
              наявність ліцензії (звірка з реєстром ПОВ НБУ виводиться окремим бейджем із
              датою перевірки).
            </p>

            <div className="mt-4 space-y-2">
              {TRUST_FACTORS.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#EFECE3] bg-[#F6F5F0] px-3.5 py-2.5 text-xs"
                >
                  <span className="font-medium text-[#3F4A45]">{item.label}</span>
                  <span
                    className={`shrink-0 rounded-lg px-2 py-0.5 font-mono font-bold tabular-nums ${
                      item.tone === 'positive'
                        ? 'bg-[#0F4C3A]/10 text-[#0F4C3A]'
                        : item.tone === 'negative'
                          ? 'bg-rose-500/10 text-rose-700'
                          : 'bg-white text-[#0E1A16] ring-1 ring-[#E4E2D9]'
                    }`}
                  >
                    {item.delta}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Anti-fraud Quarantine Rules */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-5">
            <div className="rounded-2xl border border-[#E4E2D9] bg-[#F6F5F0] p-5">
              <div className="flex items-center gap-2 text-[#0E1A16]">
                <ShieldAlert className="h-5 w-5 text-[#0F4C3A]" />
                <h3 className="text-sm font-extrabold">Автоматичний карантин аномалій</h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#5A6560]">
                Щоб «рекламні» занижені курси або технічні помилки парсерів не спотворювали
                рейтинг міста, перед збереженням кожне котирування проходить перевірку:
              </p>

              <ul className="mt-4 space-y-2.5 text-xs text-[#3F4A45]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F4C3A]" />
                  <span>
                    <strong>Відхилення від ринку / НБУ:</strong> якщо курс відрізняється
                    більш ніж на <span className="font-mono font-bold">±3.5%</span> (USD/EUR) або{' '}
                    <span className="font-mono font-bold">±8%</span> (PLN/GBP/CHF) від медіани
                    міста (або офіційного курсу НБУ для малих міст), запис потрапляє у карантин.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F4C3A]" />
                  <span>
                    <strong>Контроль спреду:</strong> автоматично блокуються некоректні
                    значення та інверсії, де курс купівлі перевищує курс продажу.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F4C3A]" />
                  <span>
                    <strong>Крауд-контроль:</strong> користувачі на сторінці обмінника
                    можуть одним кліком підтвердити курс або повідомити про невідповідність.
                  </span>
                </li>
              </ul>
            </div>

            {/* Live NBU Reference Card */}
            {nbuRates.length > 0 && (
              <div className="rounded-2xl border border-[#E4E2D9] bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#5A6560]">
                    Орієнтир НБУ сьогодні
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#0F4C3A]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0F4C3A]" />
                    LIVE
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
                  {nbuRates.map((item) => (
                    <div
                      key={item.currencyCode}
                      className="flex items-center justify-between rounded-xl border border-[#EFECE3] bg-[#F6F5F0] px-3 py-2 text-xs"
                    >
                      <span className="font-mono font-bold text-[#5A6560]">
                        {item.currencyCode}
                      </span>
                      <span className="font-mono font-extrabold tabular-nums text-[#0E1A16]">
                        {formatRate(item.buyRate)} ₴
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Telegram Alerts & Partner Contact Banner */}
      <section className="relative overflow-hidden rounded-[28px] border border-[#1E332B] bg-[#0E1A16] p-6 text-[#F6F5F0] shadow-xl sm:p-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C8F169]/30 bg-[#C8F169]/10 px-3 py-1 text-xs font-semibold text-[#C8F169]">
              <BellRing className="h-3.5 w-3.5" />
              Telegram-бот @kursradar_ua_bot
            </div>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-white">
              Сповіщення про вигідний курс
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#B4C1BB]">
              Задайте цільовий курс командою{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#C8F169]">
                /alert kyiv usd sell 45.40
              </code>{' '}
              — щойно у вибраному місті з’явиться відповідна пропозиція, бот надішле адресу
              каси та реальну ціну.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href="https://t.me/kursradar_ua_bot"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#C8F169] px-4 py-2.5 text-sm font-extrabold text-[#0E1A16] transition hover:bg-[#d8fa88]"
              >
                Відкрити бота в Telegram
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div className="border-t border-white/10 pt-6 lg:col-span-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#C8F169]">
              <Mail className="h-3.5 w-3.5" />
              Для власників мереж і редакції
            </div>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white">
              Підключити ліцензований обмінник
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#B4C1BB]">
              Маєте легальну мережу обмінників у Києві, Львові, Одесі, Дніпрі, Харкові, Полтаві, Вінниці чи іншому місті
              України? Напишіть на{' '}
              <a
                href="mailto:kursradar.ua@gmail.com"
                className="font-semibold text-[#C8F169] underline underline-offset-4 hover:text-white"
              >
                kursradar.ua@gmail.com
              </a>
              , щоб пройти верифікацію НФУ або налаштувати пряму передачу курсів через
              Telegram-бота чи API.
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {cities.map((city) => (
                <Link
                  key={city.slug}
                  href={`/${city.slug}/usd`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/6 px-3.5 py-2 text-xs font-bold text-white transition hover:border-[#C8F169] hover:text-[#C8F169]"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  {city.nameUk}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
