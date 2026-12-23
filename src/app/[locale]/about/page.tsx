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
import { buildBreadcrumbJsonLd, buildPageMetadata, safeJsonLd } from '@/lib/seo';
import { formatRate } from '@/lib/utils';

export const revalidate = 1800;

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
 <script
 type="application/ld+json"
 dangerouslySetInnerHTML={{
 __html: safeJsonLd(
 buildBreadcrumbJsonLd([
 { name: 'Головна', path: '/' },
 { name: 'Про сервіс', path: '/about' },
 ])
 ),
 }}
 />
 {/* Editorial Dark Hero */}
 <section className="relative overflow-hidden rounded-md border border-kr-border bg-kr-surface px-6 py-10 text-kr-text sm:px-10 sm:py-12">
 <div
 aria-hidden="true"
 className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-kr-accent/10 blur-3xl"
 />

 <div className="relative max-w-4xl">
 <span className="inline-flex items-center gap-2 rounded-full border border-kr-accent/40 bg-kr-accent/10 px-3.5 py-1 text-xs font-semibold text-kr-accent">
 <Radar className="h-3.5 w-3.5" />
 Методологія та прозорість ринку
 </span>

 <h1 className="mt-5 text-3xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl">
 Чесний моніторинг готівкових курсів{' '}
 <span className="text-kr-accent">без сюрпризів на касі</span>
 </h1>

 <p className="mt-5 max-w-2xl text-base leading-relaxed text-kr-muted">
 КурсРадар — незалежний інформаційний агрегатор пунктів обміну валют в Україні.
 Ми об’єднуємо реальні роздрібні й оптові котирування легальних мереж, рахуємо
 чисту вигоду з урахуванням відстані та відсіюємо фейкові курси через
 автоматичний карантин.
 </p>

 {/* Live Platform KPI Strip */}
 <div className="mt-8 grid grid-cols-2 gap-4 border-t border-kr-border pt-6 sm:grid-cols-4">
 <div>
 <span className="block font-mono text-2xl font-extrabold tabular-nums text-white">
 {totalBranches}
 </span>
 <span className="text-xs text-kr-muted">активних відділень у базі</span>
 </div>
 <div>
 <span className="block font-mono text-2xl font-extrabold tabular-nums text-kr-accent">
 {cities.length}
 </span>
 <span className="text-xs text-kr-muted">міст України на карті</span>
 </div>
 <div>
 <span className="block font-mono text-2xl font-extrabold tabular-nums text-white">
 30 хв
 </span>
 <span className="text-xs text-kr-muted">цикл автосинхронізації</span>
 </div>
 <div>
 <span className="block font-mono text-2xl font-extrabold tabular-nums text-kr-accent">
 15–100%
 </span>
 <span className="text-xs text-kr-muted">індекс актуальності даних</span>
 </div>
 </div>
 </div>
 </section>

 {/* Core Principles 2x2 Grid */}
 <section>
 <div className="mb-5">
 <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-kr-accent">
 Принципи роботи
 </span>
 <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-kr-text sm:text-3xl">
 Як формується видача обмінників
 </h2>
 </div>

 <div className="grid gap-5 sm:grid-cols-2">
 <div className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-7">
 <div className="flex h-10 w-10 items-center justify-center rounded-md bg-kr-accent text-kr-accent-ink">
 <Building2 className="h-5 w-5" />
 </div>
 <h3 className="mt-4 text-lg font-extrabold text-kr-text">
 Автоматична звірка з реєстром ПОВ НБУ
 </h3>
 <p className="mt-2 text-sm leading-relaxed text-kr-muted">
 Мережі в каталозі щоденно звіряються з відкритим Реєстром пунктів обміну
 іноземної валюти НБУ (bank.gov.ua/ua/supervision/ree-pov). Підтверджені
 установи отримують бейдж із датою останньої перевірки в реєстрі замість
 штучних бонусів до рейтингу.
 </p>
 </div>

 <div className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-7">
 <div className="flex h-10 w-10 items-center justify-center rounded-md bg-kr-accent/10 text-kr-accent">
 <Clock className="h-5 w-5" />
 </div>
 <h3 className="mt-4 text-lg font-extrabold text-kr-text">
 Жива синхронізація та Telegram-касири
 </h3>
 <p className="mt-2 text-sm leading-relaxed text-kr-muted">
 Кожні 30 хвилин автоматичний збирач оновлює курси з офіційних ресурсів мереж
 обмінників, а авторизовані партнери можуть коригувати котирування миттєво через
 Telegram-бот. Біля кожної пропозиції видно точний час останнього оновлення.
 </p>
 </div>

 <div className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-7">
 <div className="flex h-10 w-10 items-center justify-center rounded-md bg-amber-500/15 text-amber-700">
 <Compass className="h-5 w-5" />
 </div>
 <h3 className="mt-4 text-lg font-extrabold text-kr-text">
 Розумний геопошук та автоматичний опт
 </h3>
 <p className="mt-2 text-sm leading-relaxed text-kr-muted">
 Режим «Оптимальні» зіставляє курсову вигоду на вашу суму з відстанню до каси,
 щоб не їхати через усе місто заради копійчаної різниці. Якщо сума перевищує
 поріг відділення (наприклад, $500 або $1000), система сама перемикає картку на
 оптовий тариф.
 </p>
 </div>

 <div className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-7">
 <div className="flex h-10 w-10 items-center justify-center rounded-md bg-kr-accent/100/12 text-kr-accent">
 <Zap className="h-5 w-5" />
 </div>
 <h3 className="mt-4 text-lg font-extrabold text-kr-text">
 Фільтри під реалії українського ринку
 </h3>
 <p className="mt-2 text-sm leading-relaxed text-kr-muted">
 Можна миттєво відфільтрувати каси, що працюють на генераторі під час
 відключень світла, відкриті просто зараз, видають купюри нового зразка або
 розташовані в межах обраного району.
 </p>
 </div>
 </div>
 </section>

 {/* Trust Score Formula & Anti-Fraud Quarantine */}
 <section className="rounded-md border border-kr-border bg-kr-surface p-6 sm:p-8">
 <div className="flex flex-wrap items-center justify-between gap-3">
 <div>
 <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-kr-accent">
 Алгоритм якості даних
 </span>
 <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-kr-text">
 Формула індексу довіри та карантин аномалій
 </h2>
 </div>
 <span className="inline-flex items-center gap-1.5 rounded-full border border-kr-border bg-kr-bg px-3 py-1 font-mono text-xs font-bold text-kr-accent">
 <ShieldCheck className="h-4 w-4" />
 Дворівневий антифрод
 </span>
 </div>

 <div className="mt-6 grid gap-6 lg:grid-cols-12">
 {/* Left: Trust Score Breakdown */}
 <div className="lg:col-span-7">
 <h3 className="text-sm font-extrabold text-kr-text">
 Як обчислюється Індекс актуальності даних (15–100%)
 </h3>
 <p className="mt-1 text-xs leading-relaxed text-kr-muted">
 Показник відображає повноту та свіжість даних каси без штучних бонусів за
 наявність ліцензії (звірка з реєстром ПОВ НБУ виводиться окремим бейджем із
 датою перевірки).
 </p>

 <div className="mt-4 space-y-2">
 {TRUST_FACTORS.map((item) => (
 <div
 key={item.label}
 className="flex items-center justify-between gap-3 rounded-md border border-kr-border bg-kr-bg px-3.5 py-2.5 text-xs"
 >
 <span className="font-medium text-kr-muted">{item.label}</span>
 <span
 className={`shrink-0 rounded-lg px-2 py-0.5 font-mono font-bold tabular-nums ${
 item.tone === 'positive'
 ? 'bg-kr-accent/10 text-kr-accent'
 : item.tone === 'negative'
 ? 'bg-kr-danger/100/10 text-kr-danger'
 : 'bg-kr-surface text-kr-text ring-1 ring-kr-border'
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
 <div className="rounded-md border border-kr-border bg-kr-bg p-5">
 <div className="flex items-center gap-2 text-kr-text">
 <ShieldAlert className="h-5 w-5 text-kr-accent" />
 <h3 className="text-sm font-extrabold">Автоматичний карантин аномалій</h3>
 </div>
 <p className="mt-2 text-xs leading-relaxed text-kr-muted">
 Щоб «рекламні» занижені курси або технічні помилки парсерів не спотворювали
 рейтинг міста, перед збереженням кожне котирування проходить перевірку:
 </p>

 <ul className="mt-4 space-y-2.5 text-xs text-kr-muted">
 <li className="flex items-start gap-2">
 <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-kr-accent" />
 <span>
 <strong>Відхилення від ринку / НБУ:</strong> якщо курс відрізняється
 більш ніж на <span className="font-mono font-bold">±3.5%</span> (USD/EUR) або{' '}
 <span className="font-mono font-bold">±8%</span> (PLN/GBP/CHF) від медіани
 міста (або офіційного курсу НБУ для малих міст), запис потрапляє у карантин.
 </span>
 </li>
 <li className="flex items-start gap-2">
 <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-kr-accent" />
 <span>
 <strong>Контроль спреду:</strong> автоматично блокуються некоректні
 значення та інверсії, де курс купівлі перевищує курс продажу.
 </span>
 </li>
 <li className="flex items-start gap-2">
 <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-kr-accent" />
 <span>
 <strong>Крауд-контроль:</strong> користувачі на сторінці обмінника
 можуть одним кліком підтвердити курс або повідомити про невідповідність.
 </span>
 </li>
 </ul>
 </div>

 {/* Live NBU Reference Card */}
 {nbuRates.length > 0 && (
 <div className="rounded-md border border-kr-border bg-kr-surface p-5">
 <div className="flex items-center justify-between gap-2">
 <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-kr-muted">
 Орієнтир НБУ сьогодні
 </span>
 <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-kr-accent">
 <span className="h-1.5 w-1.5 rounded-full bg-kr-accent" />
 LIVE
 </span>
 </div>
 <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
 {nbuRates.map((item) => (
 <div
 key={item.currencyCode}
 className="flex items-center justify-between rounded-md border border-kr-border bg-kr-bg px-3 py-2 text-xs"
 >
 <span className="font-mono font-bold text-kr-muted">
 {item.currencyCode}
 </span>
 <span className="font-mono font-extrabold tabular-nums text-kr-text">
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
 <section className="relative overflow-hidden rounded-md border border-kr-border bg-kr-surface p-6 text-kr-text sm:p-8">
 <div className="grid gap-8 lg:grid-cols-12">
 <div className="lg:col-span-6">
 <div className="inline-flex items-center gap-2 rounded-full border border-kr-accent/40 bg-kr-accent/10 px-3 py-1 text-xs font-semibold text-kr-accent">
 <BellRing className="h-3.5 w-3.5" />
 Telegram-бот @kursradar_ua_bot
 </div>
 <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-white">
 Сповіщення про вигідний курс
 </h2>
 <p className="mt-2 text-sm leading-relaxed text-kr-muted">
 Задайте цільовий курс командою{' '}
 <code className="rounded bg-kr-surface/10 px-1.5 py-0.5 font-mono text-xs text-kr-accent">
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
 className="inline-flex items-center gap-2 rounded-md bg-kr-accent px-4 py-2.5 text-sm font-extrabold text-kr-accent-ink transition hover:opacity-90"
 >
 Відкрити бота в Telegram
 <ArrowRight className="h-4 w-4" />
 </a>
 </div>
 </div>

 <div className="border-t border-kr-border pt-6 lg:col-span-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
 <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-kr-accent">
 <Mail className="h-3.5 w-3.5" />
 Для власників мереж і редакції
 </div>
 <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white">
 Підключити ліцензований обмінник
 </h2>
 <p className="mt-2 text-sm leading-relaxed text-kr-muted">
 Маєте легальну мережу обмінників у Києві, Львові, Одесі, Дніпрі, Харкові, Полтаві, Вінниці чи іншому місті
 України? Напишіть на{' '}
 <a
 href="mailto:kursradar.ua@gmail.com"
 className="font-semibold text-kr-accent underline underline-offset-4 hover:text-white"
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
 className="inline-flex items-center gap-1.5 rounded-md border border-kr-border bg-kr-surface/6 px-3.5 py-2 text-xs font-bold text-white transition hover:border-kr-accent hover:text-kr-accent"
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
