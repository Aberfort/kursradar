import Link from 'next/link';
import {
  ArrowRight,
  Clock,
  Compass,
  MapPin,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  getBenchmarks,
  getBranchesForCity,
  getCities,
  getCurrencies,
  type BranchWithRatesDTO,
} from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';
import { HeroInstantConverter } from '@/components/home/HeroInstantConverter';

export const revalidate = 300;

export default async function HomePage() {
  const [cities, currencies, benchmarks] = await Promise.all([
    getCities(),
    getCurrencies(),
    getBenchmarks(),
  ]);

  const branchesByCity: Record<string, BranchWithRatesDTO[]> = {};
  const citySummaries = await Promise.all(
    cities.map(async (city) => {
      const branches = await getBranchesForCity({ citySlug: city.slug });
      branchesByCity[city.slug] = branches;

      const usdRates = branches
        .map((b) => b.rates.find((r) => r.currencyCode === 'USD'))
        .filter((v): v is NonNullable<typeof v> => Boolean(v));
      const eurRates = branches
        .map((b) => b.rates.find((r) => r.currencyCode === 'EUR'))
        .filter((v): v is NonNullable<typeof v> => Boolean(v));
      const plnRates = branches
        .map((b) => b.rates.find((r) => r.currencyCode === 'PLN'))
        .filter((v): v is NonNullable<typeof v> => Boolean(v));

      const bestUsdBuy = usdRates.length
        ? Math.max(...usdRates.map((r) => r.buyRate))
        : null;
      const bestUsdSell = usdRates.length
        ? Math.min(...usdRates.map((r) => r.sellRate))
        : null;
      const bestUsdWholesaleSell = usdRates.some((r) => r.wholesaleSellRate != null)
        ? Math.min(
            ...usdRates
              .map((r) => r.wholesaleSellRate)
              .filter((v): v is number => typeof v === 'number')
          )
        : null;
      const bestEurSell = eurRates.length
        ? Math.min(...eurRates.map((r) => r.sellRate))
        : null;
      const bestPlnSell = plnRates.length
        ? Math.min(...plnRates.map((r) => r.sellRate))
        : null;

      return {
        city,
        bestUsdBuy,
        bestUsdSell,
        bestUsdWholesaleSell,
        bestEurSell,
        bestPlnSell,
        spread:
          bestUsdBuy != null && bestUsdSell != null
            ? Math.max(0, bestUsdSell - bestUsdBuy)
            : null,
        generatorCount: branches.filter((b) => b.features.generator).length,
      };
    })
  );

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
              Знаходьте чесний курс валют{' '}
              <span className="text-[#C8F169]">поруч із вами</span>, без сюрпризів на касі
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#B4C1BB]">
              КурсРадар збирає живі роздрібні й оптові котирування легальних обмінників
              України, рахує реальну вигоду з урахуванням відстані та відсіває фейкові
              курси через антифрод-карантин.
            </p>

            {/* Quick city jump pills */}
            <div className="mt-7 flex flex-wrap gap-2.5">
              {cities.map((city) => (
                <Link
                  key={city.slug}
                  href={`/${city.slug}/usd`}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/6 px-4 py-2.5 text-sm font-bold text-white transition hover:border-[#C8F169] hover:bg-[#C8F169] hover:text-[#0E1A16]"
                >
                  <MapPin className="h-4 w-4" />
                  {city.nameUk}
                  <span className="font-mono text-xs opacity-70">{city.branchCount}</span>
                </Link>
              ))}
            </div>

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

      {/* City Comparison Matrix */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
              Зведення по містах
            </span>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0E1A16] sm:text-3xl">
              Кращі готівкові курси зараз
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {currencies.map((c) => (
              <Link
                key={c.code}
                href={`/kyiv/${c.code.toLowerCase()}`}
                className="rounded-lg border border-[#E4E2D9] bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#0E1A16] transition hover:border-[#0E1A16]"
              >
                {c.symbol} {c.code}
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {citySummaries.map(
            ({
              city,
              bestUsdBuy,
              bestUsdSell,
              bestUsdWholesaleSell,
              bestEurSell,
              bestPlnSell,
              spread,
              generatorCount,
            }) => (
              <Link
                key={city.slug}
                href={`/${city.slug}/usd`}
                className="group flex flex-col justify-between rounded-2xl border border-[#E4E2D9] bg-white p-6 transition duration-200 hover:-translate-y-0.5 hover:border-[#0E1A16] hover:shadow-[0_12px_30px_rgba(14,26,22,0.08)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xl font-extrabold tracking-tight text-[#0E1A16] group-hover:text-[#0F4C3A]">
                        {city.nameUk}
                      </h3>
                      <span className="text-xs text-[#5A6560]">
                        {city.branchCount} пунктів обміну • {generatorCount} з генератором
                      </span>
                    </div>
                    {spread != null && (
                      <span className="rounded-full bg-[#EFECE3] px-2.5 py-1 font-mono text-[11px] font-bold text-[#0E1A16]">
                        спред {spread.toFixed(2)} ₴
                      </span>
                    )}
                  </div>

                  {/* USD Retail */}
                  <div className="mt-5 grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-[#EFECE3] bg-[#F6F5F0] p-3">
                      <span className="block text-[11px] font-semibold text-[#5A6560]">
                        Купівля USD до
                      </span>
                      <span className="mt-1 block font-mono text-xl font-extrabold tabular-nums text-[#0E1A16]">
                        {bestUsdBuy ? formatRate(bestUsdBuy) : '—'}
                        <span className="ml-0.5 text-xs font-semibold text-[#5A6560]">₴</span>
                      </span>
                    </div>
                    <div className="rounded-xl border border-[#0F4C3A]/15 bg-[#0F4C3A]/6 p-3">
                      <span className="block text-[11px] font-semibold text-[#0F4C3A]">
                        Продаж USD від
                      </span>
                      <span className="mt-1 block font-mono text-xl font-extrabold tabular-nums text-[#0F4C3A]">
                        {bestUsdSell ? formatRate(bestUsdSell) : '—'}
                        <span className="ml-0.5 text-xs font-semibold">₴</span>
                      </span>
                    </div>
                  </div>

                  {/* Secondary currencies row */}
                  <div className="mt-3.5 space-y-1.5 border-t border-[#EFECE3] pt-3 text-xs">
                    {bestUsdWholesaleSell && (
                      <div className="flex items-center justify-between">
                        <span className="text-[#5A6560]">Опт USD (продаж від)</span>
                        <span className="font-mono font-bold tabular-nums text-[#0F4C3A]">
                          {formatRate(bestUsdWholesaleSell)} ₴
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-[#5A6560]">Євро EUR (продаж від)</span>
                      <span className="font-mono font-bold tabular-nums text-[#0E1A16]">
                        {bestEurSell ? `${formatRate(bestEurSell)} ₴` : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#5A6560]">Злотий PLN (продаж від)</span>
                      <span className="font-mono font-bold tabular-nums text-[#0E1A16]">
                        {bestPlnSell ? `${formatRate(bestPlnSell)} ₴` : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#EFECE3] pt-4 text-sm font-bold text-[#0E1A16] group-hover:text-[#0F4C3A]">
                  <span>Відкрити карту й список</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F6F5F0] transition group-hover:bg-[#0E1A16] group-hover:text-[#C8F169]">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            )
          )}
        </div>
      </section>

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
