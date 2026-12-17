import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { ArrowRight, Clock, Compass, Crown, Newspaper, ShieldCheck, Sparkles, Star, Zap } from 'lucide-react';
import { ARTICLE_CATEGORIES, getPublishedArticles } from '@/lib/data/articles';
import { getLatestApprovedReviews } from '@/lib/data/reviews';
import { getBenchmarks, getCurrencies } from '@/lib/data/repository';
import { getCityMarketSummaries } from '@/lib/data/city-summaries';
import { DEFAULT_ROBOTS } from '@/lib/seo';
import { HeroInstantConverter } from '@/components/home/HeroInstantConverter';
import { HeroCityQuickJump } from '@/components/home/HeroCityQuickJump';
import { CityMatrixSection } from '@/components/home/CityMatrixSection';
import { MarketAdvantageBar } from '@/components/home/MarketAdvantageBar';

export const revalidate = 300;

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
  const [{ cities, summaries, branchesByCity }, currencies, benchmarks, latestNews, latestReviews] =
    await Promise.all([
      getCityMarketSummaries(),
      getCurrencies(),
      getBenchmarks(),
      getPublishedArticles().catch(() => []),
      getLatestApprovedReviews(3).catch(() => []),
    ]);

  const totalBranches = cities.reduce((acc, c) => acc + c.branchCount, 0);

  return (
    <div className="space-y-12">
      {/* Editorial Split Hero */}
      <section className="relative overflow-hidden rounded-[28px] border border-[#1E332B] bg-[#0E1A16] px-6 py-10 text-[#F6F5F0] shadow-xl sm:px-10 sm:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#C8F169]/10 blur-3xl"
        />

        <div className="relative grid items-center gap-10 lg:grid-cols-12">
          {/* Left editorial column */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C8F169]/30 bg-[#C8F169]/10 px-3.5 py-1 text-xs font-semibold text-[#C8F169]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C8F169]" />
              {cities.length} міст України — реальні обмінники НФУ
            </div>

            <h1 className="mt-5 text-3xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl">
              Чесний курс валют в обмінниках{' '}
              <span className="text-[#C8F169]">поруч із вами</span>, без сюрпризів на касі
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#B4C1BB]">
              КурсРадар збирає живі роздрібні й оптові котирування легальних обмінників
              України, рахує реальну вигоду з урахуванням відстані та відсіває фейкові
              курси через антифрод-карантин.
            </p>

            {/* Quick city search + Top 4 pills + All cities */}
            <HeroCityQuickJump cities={cities} />

            {/* Trust KPI strip */}
            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
              <div>
                <span className="block font-mono text-2xl font-extrabold tabular-nums text-white">
                  {totalBranches}
                </span>
                <span className="text-xs text-[#9BA8A2]">активних відділень</span>
              </div>
              <div>
                <span className="block font-mono text-2xl font-extrabold tabular-nums text-[#C8F169]">
                  30 хв
                </span>
                <span className="text-xs text-[#9BA8A2]">цикл автооновлення</span>
              </div>
              <div>
                <span className="block font-mono text-2xl font-extrabold tabular-nums text-white">
                  5 валют
                </span>
                <span className="text-xs text-[#9BA8A2]">роздріб + авто-опт</span>
              </div>
            </div>
          </div>

          {/* Right interactive converter column */}
          <div className="lg:col-span-5">
            <HeroInstantConverter
              cities={cities}
              currencies={currencies}
              branchesByCity={branchesByCity}
              benchmarks={benchmarks}
            />
          </div>
        </div>
      </section>

      {/* Market Advantage Barometer (Exchangers vs Banks) */}
      <MarketAdvantageBar benchmarks={benchmarks} summaries={summaries} />

      {/* City Comparison Matrix (Top 6 + Search + Expand) */}
      <CityMatrixSection
        summaries={summaries}
        currencies={currencies}
        initialLimit={6}
        showSortControls={false}
      />

      {/* Latest Market News (Freshness & Internal Linking) */}
      {latestNews.length > 0 && (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
                <Newspaper className="h-3.5 w-3.5" />
                Новини валютного ринку
              </span>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0E1A16] sm:text-3xl">
                Актуальні огляди та рішення НБУ
              </h2>
            </div>
            <Link
              href="/news"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F4C3A] underline-offset-4 hover:underline"
            >
              Усі новини <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {latestNews.slice(0, 3).map((art) => (
              <Link
                key={art.id}
                href={`/news/${art.slug}`}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E4E2D9] bg-white transition duration-200 hover:-translate-y-0.5 hover:border-[#0E1A16] hover:shadow-[0_12px_30px_rgba(14,26,22,0.08)]"
              >
                <div>
                  <div className="aspect-[1200/630] w-full overflow-hidden border-b border-[#EFECE3] bg-[#0E1A16]">
                    <img
                      src={`/news-og/${art.slug}?variant=cover`}
                      alt={art.title}
                      width={1200}
                      height={630}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="p-6 pb-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#EFECE3] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#0F4C3A]">
                        {ARTICLE_CATEGORIES[art.category]}
                      </span>
                      {art.authorType === 'partner' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0E1A16] px-2 py-0.5 font-mono text-[10px] font-bold text-[#C8F169]">
                          <Crown className="h-3 w-3" />
                          PRO
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 line-clamp-2 text-base font-extrabold leading-snug text-[#0E1A16] group-hover:text-[#0F4C3A]">
                      {art.title}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#5A6560]">
                      {art.excerpt}
                    </p>
                  </div>
                </div>
                <div className="mx-6 mt-4 mb-5 flex items-center justify-between border-t border-[#EFECE3] pt-3 text-[11px] text-[#5A6560]">
                  <span className="font-mono">
                    {new Date(art.publishedAt ?? art.createdAt).toLocaleDateString('uk-UA', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#0E1A16] group-hover:text-[#0F4C3A]">
                    Читати <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Latest User Reviews (Real Social Proof) */}
      {latestReviews.length > 0 && (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                Реальний досвід клієнтів
              </span>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0E1A16] sm:text-3xl">
                Останні відгуки про обмінники
              </h2>
            </div>
            <Link
              href="/cities"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F4C3A] underline-offset-4 hover:underline"
            >
              Обрати відділення <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {latestReviews.map((rev) => (
              <Link
                key={rev.id}
                href={`/${rev.citySlug}/branch/${rev.branchSlug}`}
                className="group flex flex-col justify-between rounded-2xl border border-[#E4E2D9] bg-white p-6 transition hover:-translate-y-0.5 hover:border-[#0E1A16] hover:shadow-[0_12px_30px_rgba(14,26,22,0.08)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`h-3.5 w-3.5 ${
                            n <= rev.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-[#D8D5C9]'
                          }`}
                        />
                      ))}
                    </span>
                    <span className="rounded-full bg-[#EFECE3] px-2.5 py-0.5 text-[11px] font-bold text-[#0E1A16]">
                      {rev.cityNameUk}
                    </span>
                  </div>
                  <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[#24302B]">
                    «{rev.comment}»
                  </p>
                </div>
                <div className="mt-4 border-t border-[#EFECE3] pt-3 text-xs">
                  <span className="block font-bold text-[#0E1A16]">{rev.authorName}</span>
                  <span className="text-[#5A6560] group-hover:text-[#0F4C3A]">
                    {rev.branchName} — {rev.branchAddress}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Editorial Feature Grid */}
      <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8">
        <div className="grid gap-6 md:grid-cols-4">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0E1A16] text-[#C8F169]">
              <Compass className="h-5 w-5" />
            </div>
            <h3 className="mt-3.5 text-sm font-extrabold text-[#0E1A16]">
              Розумний геопошук
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5A6560]">
              Сортування «Оптимальні» враховує різницю курсу на вашу суму мінус вартість
              дороги до обмінника.
            </p>
          </div>

          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F4C3A]/10 text-[#0F4C3A]">
              <Sparkles className="h-5 w-5" />
            </div>
            <h3 className="mt-3.5 text-sm font-extrabold text-[#0E1A16]">
              Автоматичний опт
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5A6560]">
              Натисніть пресет 500 або 1000 — система миттєво перемкне картки на оптові
              тарифи та порахує економію.
            </p>
          </div>

          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/12 text-amber-700">
              <Zap className="h-5 w-5" />
            </div>
            <h3 className="mt-3.5 text-sm font-extrabold text-[#0E1A16]">
              Реалії українського ринку
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5A6560]">
              Позначки про генератор, купюри нового зразка, статус «Відчинено зараз» і
              ліцензії НФУ.
            </p>
          </div>

          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-800">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="mt-3.5 text-sm font-extrabold text-[#0E1A16]">
              Антифрод і довіра
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5A6560]">
              Аномальні курси автоматично йдуть у карантин, а рейтинг довіри формується на
              основі скарг та підтверджень.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE3] pt-5 text-xs text-[#5A6560]">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#0F4C3A]" />
            Синхронізація з джерелами НБУ, банків і мереж обмінників відбувається кожні 30 хв.
          </span>
          <Link
            href="/about"
            className="font-bold text-[#0F4C3A] underline-offset-4 hover:underline"
          >
            Як ми перевіряємо обмінники →
          </Link>
        </div>
      </section>
    </div>
  );
}
