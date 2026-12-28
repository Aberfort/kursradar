import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { getAllGuides, GUIDE_CATEGORY_LABELS } from '@/content/guides';
import { ARTICLE_CATEGORIES, getPublishedArticles } from '@/lib/data/articles';
import { getLatestApprovedReviews } from '@/lib/data/reviews';
import { getBankBranchesCount, getBenchmarks, getCurrencies } from '@/lib/data/repository';
import { getCityMarketSummaries } from '@/lib/data/city-summaries';
import { DEFAULT_ROBOTS, safeJsonLd } from '@/lib/seo';
import { RadarCrosshair } from '@/components/brand/KursRadarLogo';
import {
  HeroInstantConverter,
  type HeroConverterBranchItem,
} from '@/components/home/HeroInstantConverter';
import { HeroCityQuickJump } from '@/components/home/HeroCityQuickJump';
import { CityMatrixSection } from '@/components/home/CityMatrixSection';
import { MarketAdvantageBar } from '@/components/home/MarketAdvantageBar';
import {
  SavedBranchesBar,
  type SavedBranchSnapshot,
} from '@/components/home/SavedBranchesBar';
import { BanksSummaryBlock } from '@/components/banks/BanksSummaryBlock';

export const revalidate = 1800;

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
  },
  robots: DEFAULT_ROBOTS,
};

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [
    { cities, summaries, branchesByCity },
    currencies,
    benchmarks,
    latestNews,
    latestReviews,
    bankBranchCount,
  ] = await Promise.all([
    getCityMarketSummaries(),
    getCurrencies(),
    getBenchmarks(),
    getPublishedArticles().catch(() => []),
    getLatestApprovedReviews(3).catch(() => []),
    getBankBranchesCount().catch(() => 0),
  ]);

  // Передаємо у клієнтський HeroInstantConverter лише компактний зріз полів (без розкладу, фіч, ліцензій)
  const converterBranchesByCity: Record<string, HeroConverterBranchItem[]> = {};
  const savedBranchSnapshots: SavedBranchSnapshot[] = [];
  for (const [slug, list] of Object.entries(branchesByCity)) {
    converterBranchesByCity[slug] = list.map((b) => {
      const usd = b.rates.find((r) => r.currencyCode === 'USD');
      savedBranchSnapshots.push({
        id: b.id,
        citySlug: b.citySlug,
        cityNameUk: b.cityNameUk,
        slug: b.slug,
        networkName: b.networkName,
        addressUk: b.addressUk,
        usdBuy: usd?.buyRate ?? null,
        usdSell: usd?.sellRate ?? null,
      });
      return {
        citySlug: b.citySlug,
        slug: b.slug,
        networkName: b.networkName,
        addressUk: b.addressUk,
        rates: b.rates.map((r) => ({
          currencyCode: r.currencyCode,
          buyRate: r.buyRate,
          sellRate: r.sellRate,
          wholesaleBuyRate: r.wholesaleBuyRate,
          wholesaleSellRate: r.wholesaleSellRate,
          wholesaleMinAmount: r.wholesaleMinAmount,
        })),
      };
    });
  }

  const kyivSummary = summaries.find((s) => s.city.slug === 'kyiv');
  const bestExchangerUsd =
    kyivSummary?.bestUsdBuy && kyivSummary?.bestUsdSell
      ? { buy: kyivSummary.bestUsdBuy, sell: kyivSummary.bestUsdSell }
      : null;

  const totalBranches = cities.reduce((acc, c) => acc + c.branchCount, 0);
  const nbuUsd = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'USD');
  const nbuDate = nbuUsd?.updatedAt
    ? new Date(nbuUsd.updatedAt).toLocaleDateString('uk-UA', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'Europe/Kyiv',
      })
    : null;

  const nbuEur = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'EUR');
  const homeFaqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'Який курс долара та євро в обмінниках України на сьогодні?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: bestExchangerUsd
            ? `Сьогодні в обмінниках Києва найкращий готівковий курс долара (USD) становить ${bestExchangerUsd.buy.toFixed(2)} ₴ (купівля) та ${bestExchangerUsd.sell.toFixed(2)} ₴ (продаж)${nbuUsd ? `, офіційний курс НБУ — ${nbuUsd.buyRate.toFixed(2)} ₴` : ''}.${kyivSummary?.bestEurBuy && kyivSummary?.bestEurSell ? ` Готівковий курс євро (EUR): ${kyivSummary.bestEurBuy.toFixed(2)} / ${kyivSummary.bestEurSell.toFixed(2)} ₴${nbuEur ? ` (НБУ: ${nbuEur.buyRate.toFixed(2)} ₴)` : ''}.` : ''} КурсРадар оновлює котирування ${totalBranches} кас у ${cities.length} містах кожні 30 хвилин.`
            : `КурсРадар моніторить готівкові курси USD, EUR, PLN, GBP та CHF у ${totalBranches} відділеннях по ${cities.length} містах України з оновленням кожні 30 хвилин.`,
        },
      },
      {
        '@type': 'Question',
        name: 'Де вигідніше обміняти готівкову валюту — в банку чи в обміннику?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Ліцензовані небанківські пункти обміну валют (ПОВ НБУ) зазвичай пропонують вужчий спред між купівлею та продажем і окремий оптовий курс від 500–1000 USD/EUR, тоді як каси банків приймають купюри будь-якого року випуску за єдиним тарифом.',
        },
      },
      {
        '@type': 'Question',
        name: 'Як перевірити легальність обмінника та актуальність курсу перед візитом?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'На картці кожного відділення на КурсРадар вказано точний час останньої перевірки курсу, індекс актуальності та статус звірки мережі з відкритим Реєстром пунктів обміну валют НБУ.',
        },
      },
    ],
  };

  return (
    <div className="space-y-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(homeFaqJsonLd) }}
      />
      {/* Swiss Terminal Open Hero Band — без blur, без градієнтів, без rounded-3xl */}
      <section className="border-b border-kr-border pb-10">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          {/* Left column */}
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-wider text-kr-muted">
              <span className="inline-flex items-center gap-1.5 text-kr-accent">
                <RadarCrosshair className="h-3.5 w-3.5" />
                {cities.length} міст • {totalBranches} відділень
              </span>
              {nbuDate && (
                <>
                  <span className="text-kr-border">/</span>
                  <span>Звірено з НБУ: {nbuDate}</span>
                </>
              )}
            </div>

            <h1 className="mt-4 text-3xl font-bold leading-[1.12] tracking-tight text-kr-text sm:text-4xl lg:text-[42px]">
              Готівковий курс валют в обмінниках{' '}
              <span className="text-kr-accent">поруч із вами</span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-kr-muted sm:text-base">
              КурсРадар збирає роздрібні й оптові котирування з офіційних сайтів ліцензованих
              мереж України, показує точний час перевірки та відсіює аномальні курси.
            </p>

            <HeroCityQuickJump cities={cities} />

            {/* Terminal KPI strip — відкрита 1px сітка без карток */}
            <div className="mt-8 grid grid-cols-3 gap-6 border-t border-kr-border pt-5">
              <div>
                <span className="block font-mono text-2xl font-bold tabular-nums text-kr-text">
                  {totalBranches}
                </span>
                <span className="text-xs text-kr-muted">активних кас</span>
              </div>
              <div>
                <span className="block font-mono text-2xl font-bold tabular-nums text-kr-accent">
                  30 хв
                </span>
                <span className="text-xs text-kr-muted">цикл перевірки</span>
              </div>
              <div>
                <span className="block font-mono text-2xl font-bold tabular-nums text-kr-text">
                  5 валют
                </span>
                <span className="text-xs text-kr-muted">роздріб + опт</span>
              </div>
            </div>
          </div>

          {/* Right interactive converter column */}
          <div className="lg:col-span-5">
            <HeroInstantConverter
              cities={cities}
              currencies={currencies}
              branchesByCity={converterBranchesByCity}
              benchmarks={benchmarks}
            />
          </div>
        </div>
      </section>

      {/* Returning user's saved branches (renders nothing if localStorage is empty) */}
      <SavedBranchesBar branches={savedBranchSnapshots} />

      {/* Market Advantage Barometer (Exchangers vs Banks) */}
      <MarketAdvantageBar benchmarks={benchmarks} summaries={summaries} />

      {/* City Comparison Matrix */}
      <CityMatrixSection
        summaries={summaries}
        currencies={currencies}
        initialLimit={6}
        showSortControls={false}
      />

      {/* Official Bank Rates Summary */}
      <BanksSummaryBlock
        benchmarks={benchmarks}
        bankBranchCount={bankBranchCount}
        bestExchangerUsd={bestExchangerUsd}
      />

      {/* Evergreen Practical Guides — ключовий SEO-хаб без шуму */}
      <section className="border-t border-kr-border pt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-kr-accent">
              Довідник клієнта • Безпека та вигода
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-kr-text sm:text-2xl">
              Практичні гайди з обміну валют
            </h2>
          </div>
          <Link
            href="/guides"
            className="font-mono text-xs font-semibold text-kr-accent underline-offset-4 hover:underline"
          >
            Усі гайди →
          </Link>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {getAllGuides()
            .slice(0, 4)
            .map((guide) => (
              <Link
                key={guide.slug}
                href={guide.href}
                className="group flex flex-col justify-between border-t border-kr-border pt-4 transition hover:border-kr-accent"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-kr-muted">
                    <span className="text-kr-accent">
                      {GUIDE_CATEGORY_LABELS[guide.category]}
                    </span>
                    <span>{guide.readingMinutes} хв</span>
                  </div>
                  <h3 className="mt-2 line-clamp-2 text-sm font-bold leading-snug text-kr-text group-hover:text-kr-accent">
                    {guide.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-kr-muted">
                    {guide.shortDescription}
                  </p>
                </div>
                <span className="mt-3.5 font-mono text-xs font-semibold text-kr-text group-hover:text-kr-accent">
                  Читати гайд →
                </span>
              </Link>
            ))}
        </div>
      </section>

      {/* Latest Market News — відкриті рядки на лінійках */}
      {latestNews.length > 0 && (
        <section className="border-t border-kr-border pt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
                Аналітика та рішення НБУ
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-kr-text sm:text-2xl">
                Новини валютного ринку
              </h2>
            </div>
            <Link
              href="/news"
              rel="nofollow"
              className="font-mono text-xs font-semibold text-kr-accent underline-offset-4 hover:underline"
            >
              Усі новини →
            </Link>
          </div>

          <div className="mt-5 grid gap-6 md:grid-cols-3">
            {latestNews.slice(0, 3).map((art) => (
              <Link
                key={art.id}
                href={`/news/${art.slug}`}
                rel="nofollow"
                className="group flex flex-col justify-between border-t border-kr-border pt-4 transition hover:border-kr-accent"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-kr-muted">
                    <span className="uppercase">{ARTICLE_CATEGORIES[art.category]}</span>
                    <span>
                      {new Date(art.publishedAt ?? art.createdAt).toLocaleDateString('uk-UA', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </span>
                  </div>
                  <h3 className="mt-2.5 line-clamp-2 text-base font-bold leading-snug text-kr-text group-hover:text-kr-accent">
                    {art.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-kr-muted">
                    {art.excerpt}
                  </p>
                </div>
                <span className="mt-4 font-mono text-xs font-semibold text-kr-text group-hover:text-kr-accent">
                  Читати →
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Latest User Reviews */}
      {latestReviews.length > 0 && (
        <section className="border-t border-kr-border pt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
                Зворотний зв’язок клієнтів
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-kr-text sm:text-2xl">
                Останні відгуки про каси
              </h2>
            </div>
            <Link
              href="/cities"
              className="font-mono text-xs font-semibold text-kr-accent underline-offset-4 hover:underline"
            >
              Обрати відділення →
            </Link>
          </div>

          <div className="mt-5 grid gap-6 md:grid-cols-3">
            {latestReviews.map((rev) => (
              <Link
                key={rev.id}
                href={`/${rev.citySlug}/branch/${rev.branchSlug}`}
                className="group flex flex-col justify-between border-t border-kr-border pt-4 transition hover:border-kr-accent"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-xs">
                    <span className="font-bold text-kr-accent">{rev.rating}/5</span>
                    <span className="text-kr-muted">{rev.cityNameUk}</span>
                  </div>
                  <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-kr-text">
                    «{rev.comment}»
                  </p>
                </div>
                <div className="mt-4 text-xs">
                  <span className="block font-semibold text-kr-text">{rev.authorName}</span>
                  <span className="text-kr-muted group-hover:text-kr-accent">
                    {rev.branchName} — {rev.branchAddress}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Methodology Strip — без 4 декоративних карток з іконками */}
      <section className="border-t border-kr-border pt-6">
        <div className="grid gap-6 md:grid-cols-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-kr-accent">01 / Першоджерела</p>
            <p className="mt-1.5 text-xs leading-relaxed text-kr-muted">
              Котирування надходять напряму з офіційних сайтів та API ліцензованих мереж обмінників,
              банків і НБУ.
            </p>
          </div>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-kr-accent">02 / Антифрод-фільтр</p>
            <p className="mt-1.5 text-xs leading-relaxed text-kr-muted">
              Аномальні курси та інвертовані спреди автоматично ізолюються в карантин і не спотворюють
              середній ринок.
            </p>
          </div>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-kr-accent">03 / Реєстр ПОВ НБУ</p>
            <p className="mt-1.5 text-xs leading-relaxed text-kr-muted">
              Щоденна звірка статусу установ із відкритим реєстром пунктів обміну валют Національного
              банку України.
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-kr-border pt-4 text-xs text-kr-muted">
          <span>Курси на касі можуть змінюватися протягом дня — уточнюйте перед візитом.</span>
          <Link
            href="/about"
            className="font-mono font-semibold text-kr-accent underline-offset-4 hover:underline"
          >
            Методологія перевірки →
          </Link>
        </div>
      </section>
    </div>
  );
}
