import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { Banknote, CheckCircle2, Info, MapPin, ShieldCheck } from 'lucide-react';
import {
 getBranchesForCity,
 getCities,
} from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';
import { buildPageMetadata, safeJsonLd } from '@/lib/seo';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(/\/$/, '');

export const revalidate = 1800;

export function generateStaticParams() {
 return [{ locale: 'uk' }];
}

export async function generateMetadata(): Promise<Metadata> {
 return buildPageMetadata({
 title: 'Де обміняти старі долари (1996, 2003, 2006) — білі та зношені купюри',
 description:
 'Де здати долари 1996, 2001, 2003 та 2006 року випуску без комісії: перелік обмінників по містах України, правила Постанови НБУ № 75 щодо «білих» і зношених купюр USD та живі курси.',
 path: '/old-dollars',
 });
}

export default async function OldDollarsPage({
 params,
}: {
 params: Promise<{ locale: string }>;
}) {
 const { locale } = await params;
 setRequestLocale(locale);

 const cities = await getCities();

 const activeCities = [...cities]
 .filter((c) => c.branchCount > 0)
 .sort((a, b) => b.branchCount - a.branchCount || b.population - a.population);

 const cityGroups = await Promise.all(
 activeCities.map(async (city) => {
 const branches = await getBranchesForCity({ citySlug: city.slug });
 const oldBillBranches = branches.filter((b) => Boolean(b.features?.old_bills));
 return { city, branches: oldBillBranches };
 })
 );

 const groupsWithBranches = cityGroups.filter((g) => g.branches.length > 0);
 const totalBranches = groupsWithBranches.reduce((acc, g) => acc + g.branches.length, 0);

 const jsonLd = {
 '@context': 'https://schema.org',
 '@graph': [
 {
 '@type': 'BreadcrumbList',
 itemListElement: [
 { '@type': 'ListItem', position: 1, name: 'Головна', item: `${SITE_URL}/` },
 {
 '@type': 'ListItem',
 position: 2,
 name: 'Старі та пошкоджені купюри',
 item: `${SITE_URL}/old-dollars`,
 },
 ],
 },
 {
 '@type': 'FAQPage',
 mainEntity: [
 {
 '@type': 'Question',
 name: 'Чи дійсні в Україні долари 1996, 2001, 2003 та 2006 років?',
 acceptedAnswer: {
 '@type': 'Answer',
 text: 'Так. Згідно з Постановою Правління НБУ № 75 від 20.06.2023, усі справжні банкноти долара США, випущені з 1914 року, є законним платіжним засобом. Банкам і ліцензованим обмінникам заборонено відмовляти в обміні через рік емісії або встановлювати додаткову комісію за «білі» купюри без значних пошкоджень.',
 },
 },
 {
 '@type': 'Question',
 name: 'Які купюри вважаються значно зношеними і йдуть на інкасо?',
 acceptedAnswer: {
 '@type': 'Answer',
 text: 'На інкасо (обмін із комісією банку) приймаються банкноти із серйозними пошкодженнями: розірвані на частини, обпалені, з плямами, що перекривають захисні елементи, пошкодженим портретом або втратою понад 45% площі.',
 },
 },
 {
 '@type': 'Question',
 name: 'Чим відрізняються «білі» та «сині» долари?',
 acceptedAnswer: {
 '@type': 'Answer',
 text: '«Синіми» називають банкноти $100 зразка 2013 року з 3D-захисною стрічкою. «Білими» — купюри попередніх серій (1996–2006 років). Офіційно вони мають однакову номінальну вартість, але на готівковому ринку частина кас публікує окреме котирування для купюр до 2009 року.',
 },
 },
 ],
 },
 ],
 };

 return (
 <div className="bg-kr-bg text-kr-text">
 <script
 type="application/ld+json"
 dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
 />

 <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
 <nav aria-label="Хлібні крихти" className="mb-4 text-xs text-kr-muted">
 <Link href="/" className="hover:text-kr-text">
 Головна
 </Link>
 <span className="mx-2">/</span>
 <span className="font-semibold text-kr-text">Старі та пошкоджені купюри</span>
 </nav>

 <header className="rounded-md bg-kr-surface p-7 text-kr-text sm:p-10">
 <div className="inline-flex items-center gap-2 rounded-full border border-kr-accent/40 bg-kr-accent/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-kr-accent">
 <Banknote className="h-3.5 w-3.5" />
 Постанова НБУ № 75 • {totalBranches} відділень у каталозі
 </div>
 <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-kr-text sm:text-4xl">
 Обмін старих («білих») доларів 1996–2006 років та зношених купюр
 </h1>
 <p className="mt-3 max-w-2xl text-sm leading-relaxed text-kr-muted">
 Список обмінних пунктів у великих містах України, які заявляють роботу з купюрами
 старих серій (1996–2006 рр.) та зношеними банкнотами. Перед візитом уточнюйте курс
 та стан купюр безпосередньо в касі.
 </p>
 </header>

 {/* NBU Rules Summary */}
 <section className="mt-8 grid gap-4 md:grid-cols-3">
 <div className="rounded-md border border-kr-border bg-kr-surface p-5">
 <ShieldCheck className="h-5 w-5 text-kr-accent" />
 <h2 className="mt-3 text-sm font-extrabold text-kr-text">
 Рік випуску не обмежує обмін
 </h2>
 <p className="mt-1.5 text-xs leading-relaxed text-kr-muted">
 За правилами НБУ справжні долари США будь-якого року емісії (1996, 2001, 2003, 2006)
 без ознак значного зношення підлягають обміну на загальних умовах.
 </p>
 </div>
 <div className="rounded-md border border-kr-border bg-kr-surface p-5">
 <CheckCircle2 className="h-5 w-5 text-kr-accent" />
 <h2 className="mt-3 text-sm font-extrabold text-kr-text">
 Незначні потертості — норма
 </h2>
 <p className="mt-1.5 text-xs leading-relaxed text-kr-muted">
 Дрібні написи, потертості фарби, сліди згинів чи проколи до 1 мм не є підставою для
 відмови або відправки купюри на інкасо.
 </p>
 </div>
 <div className="rounded-md border border-kr-border bg-kr-surface p-5">
 <Info className="h-5 w-5 text-kr-accent" />
 <h2 className="mt-3 text-sm font-extrabold text-kr-text">
 Коли потрібне інкасо
 </h2>
 <p className="mt-1.5 text-xs leading-relaxed text-kr-muted">
 Розірвані, обпалені, залиті фарбою або уражені пліснявою банкноти приймають на інкасо
 в уповноважених банках та спеціалізованих пунктах із комісією.
 </p>
 </div>
 </section>

 {/* Series by Year Table — SEO target for 1996 / 2001 / 2003 / 2006 queries */}
 <section className="mt-8 overflow-hidden rounded-md border border-kr-border bg-kr-surface">
 <div className="border-b border-kr-border px-6 py-4">
 <h2 className="text-base font-extrabold text-kr-text sm:text-lg">
 Чи дійсні долари 1996, 2001, 2003 та 2006 року випуску в Україні
 </h2>
 <p className="mt-1 text-xs text-kr-muted">
 Статус серій банкнот $100 за Постановою НБУ № 75 та реальна практика готівкового ринку
 </p>
 </div>
 <div className="overflow-x-auto">
 <table className="w-full text-left text-xs sm:text-sm">
 <thead className="border-b border-kr-border bg-kr-bg font-mono text-[11px] uppercase text-kr-muted">
 <tr>
 <th className="px-5 py-3">Серія / рік випуску</th>
 <th className="px-5 py-3">Назва на ринку</th>
 <th className="px-5 py-3">Законний статус НБУ</th>
 <th className="px-5 py-3">Де обміняти без втрат</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-kr-border">
 <tr>
 <td className="px-5 py-3.5 font-mono font-bold text-kr-text">1996 рік</td>
 <td className="px-5 py-3.5 text-kr-muted">«Білий долар» (великий портрет)</td>
 <td className="px-5 py-3.5 text-kr-accent">Дійсні на 100%, без обмежень</td>
 <td className="px-5 py-3.5 text-kr-muted">Каси системних банків або обмінники з позначкою «Старі купюри» нижче</td>
 </tr>
 <tr>
 <td className="px-5 py-3.5 font-mono font-bold text-kr-text">2001, 2003, 2006 роки</td>
 <td className="px-5 py-3.5 text-kr-muted">«Білий долар» (серії до 3D-стрічки)</td>
 <td className="px-5 py-3.5 text-kr-accent">Дійсні на 100%, комісія заборонена</td>
 <td className="px-5 py-3.5 text-kr-muted">Більшість мережевих обмінників та всі відділення банків України</td>
 </tr>
 <tr>
 <td className="px-5 py-3.5 font-mono font-bold text-kr-text">2009, 2013, 2017+ роки</td>
 <td className="px-5 py-3.5 text-kr-muted">«Синій долар» (із синьою 3D-стрічкою)</td>
 <td className="px-5 py-3.5 text-kr-accent">Дійсні на 100%</td>
 <td className="px-5 py-3.5 text-kr-muted">Приймаються в усіх обмінниках і банках за базовим курсом</td>
 </tr>
 <tr>
 <td className="px-5 py-3.5 font-mono font-bold text-kr-text">Пошкоджені / рвані</td>
 <td className="px-5 py-3.5 text-kr-muted">Значне зношення (&gt;45% втрати, плями, вогонь)</td>
 <td className="px-5 py-3.5 text-kr-muted">Обмін через процедуру інкасо</td>
 <td className="px-5 py-3.5 text-kr-muted">Уповноважені банки (ПриватБанк, Райффайзен, ПУМБ) або спеціалізовані каси</td>
 </tr>
 </tbody>
 </table>
 </div>
 </section>

 {/* Live branches by city */}
 <section className="mt-10 space-y-6">
 <div className="flex flex-wrap items-end justify-between gap-2">
 <div>
 <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-kr-accent">
 Живий каталог
 </p>
 <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-kr-text">
 Обмінники, що працюють зі старими купюрами
 </h2>
 </div>
 <Link
 href="/kyiv/usd"
 className="text-xs font-bold text-kr-accent underline-offset-4 hover:underline"
 >
 Відкрити фільтр «Старі купюри» у Києві →
 </Link>
 </div>

 {groupsWithBranches.map(({ city, branches }) => {
 // Групуємо по мережі в межах міста для компактності
 const byNetwork = new Map<
 string,
 {
 networkName: string;
 networkSlug: string;
 count: number;
 sampleBranchSlug: string;
 sampleAddress: string;
 usdBuy: number | null;
 usdSell: number | null;
 }
 >();

 for (const b of branches) {
 const usd = b.rates.find((r) => r.currencyCode === 'USD');
 const existing = byNetwork.get(b.networkSlug);
 if (!existing) {
 byNetwork.set(b.networkSlug, {
 networkName: b.networkName,
 networkSlug: b.networkSlug,
 count: 1,
 sampleBranchSlug: b.slug,
 sampleAddress: b.addressUk,
 usdBuy: usd?.buyRate ?? null,
 usdSell: usd?.sellRate ?? null,
 });
 } else {
 existing.count += 1;
 if (usd && (!existing.usdBuy || usd.buyRate > existing.usdBuy)) {
 existing.usdBuy = usd.buyRate;
 }
 if (usd && (!existing.usdSell || usd.sellRate < existing.usdSell)) {
 existing.usdSell = usd.sellRate;
 }
 }
 }

 const networkRows = [...byNetwork.values()];

 return (
 <div
 key={city.slug}
 className="rounded-md border border-kr-border bg-kr-surface p-6 "
 >
 <div className="flex flex-wrap items-center justify-between gap-2 border-b border-kr-border pb-4">
 <div className="flex items-center gap-2">
 <MapPin className="h-4 w-4 text-kr-accent" />
 <h3 className="text-lg font-extrabold text-kr-text">
 {city.nameUk}{' '}
 <span className="font-mono text-xs font-semibold text-kr-muted">
 ({branches.length} відділень)
 </span>
 </h3>
 </div>
 <Link
 href={`/${city.slug}/usd`}
 className="text-xs font-bold text-kr-accent underline-offset-4 hover:underline"
 >
 Усі курси USD {city.nameLocativeUk} →
 </Link>
 </div>

 <div className="mt-4 divide-y divide-kr-border">
 {networkRows.map((net) => (
 <div
 key={net.networkSlug}
 className="flex flex-wrap items-center justify-between gap-4 py-3.5"
 >
 <div>
 <Link
 href={`/network/${net.networkSlug}`}
 className="text-sm font-extrabold text-kr-text hover:text-kr-accent"
 >
 {net.networkName}
 </Link>
 <span className="ml-2 rounded-lg bg-kr-bg px-2 py-0.5 font-mono text-[11px] font-semibold text-kr-muted">
 {net.count} {net.count === 1 ? 'точка' : net.count < 5 ? 'точки' : 'точок'}
 </span>
 <p className="mt-0.5 text-xs text-kr-muted">{net.sampleAddress}</p>
 </div>

 <div className="flex items-center gap-4">
 <div className="text-right">
 <span className="block font-mono text-[10px] uppercase text-kr-muted">
 USD купівля / продаж
 </span>
 <span className="font-mono text-sm font-extrabold tabular-nums text-kr-accent">
 {net.usdBuy && net.usdSell
 ? `${formatRate(net.usdBuy)} / ${formatRate(net.usdSell)} ₴`
 : 'Уточнюйте в касі'}
 </span>
 </div>
 <Link
 href={`/${city.slug}/branch/${net.sampleBranchSlug}`}
 className="rounded-md border border-kr-border bg-kr-bg px-3 py-1.5 text-xs font-bold text-kr-text transition hover:border-kr-accent hover:bg-kr-accent hover:text-kr-accent-ink"
 >
 Детальніше
 </Link>
 </div>
 </div>
 ))}
 </div>
 </div>
 );
 })}
 </section>

 <p className="mt-8 rounded-md border border-kr-border bg-kr-surface p-4 text-xs leading-relaxed text-kr-muted">
 Увага: умови прийому зношених купюр та можлива різниця між курсом нових («синіх») і
 старих («білих») банкнот встановлюються безпосередньо касою. Рекомендуємо зателефонувати
 до відділення перед візитом.
 </p>
 </div>
 </div>
 );
}
