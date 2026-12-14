import Link from 'next/link';
import {
  ArrowRight,
  Clock,
  MapPin,
  Radar,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  getBenchmarks,
  getBranchesForCity,
  getCities,
  getCurrencies,
} from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';

export const revalidate = 300;

export default async function HomePage() {
  const [cities, currencies, benchmarks] = await Promise.all([
    getCities(),
    getCurrencies(),
    getBenchmarks(),
  ]);

  const citySummaries = await Promise.all(
    cities.map(async (city) => {
      const branches = await getBranchesForCity({ citySlug: city.slug });
      const usdSellRates = branches
        .map((b) => b.rates.find((r) => r.currencyCode === 'USD')?.sellRate)
        .filter((v): v is number => typeof v === 'number');
      const usdBuyRates = branches
        .map((b) => b.rates.find((r) => r.currencyCode === 'USD')?.buyRate)
        .filter((v): v is number => typeof v === 'number');
      const eurSellRates = branches
        .map((b) => b.rates.find((r) => r.currencyCode === 'EUR')?.sellRate)
        .filter((v): v is number => typeof v === 'number');

      return {
        city,
        bestUsdBuy: usdBuyRates.length ? Math.max(...usdBuyRates) : null,
        bestUsdSell: usdSellRates.length ? Math.min(...usdSellRates) : null,
        bestEurSell: eurSellRates.length ? Math.min(...eurSellRates) : null,
      };
    })
  );

  const nbuUsd = benchmarks.find(
    (b) => b.providerKey === 'nbu' && b.currencyCode === 'USD'
  );
  const nbuEur = benchmarks.find(
    (b) => b.providerKey === 'nbu' && b.currencyCode === 'EUR'
  );
  const pbUsd = benchmarks.find(
    (b) => b.providerKey === 'privatbank' && b.currencyCode === 'USD'
  );

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 px-6 py-12 text-white shadow-lg sm:px-10 sm:py-16">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
            <Radar className="h-3.5 w-3.5" />
            Пілотний запуск: Київ • Львів • Полтава
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Найближчі обмінники з реальним курсом валют на карті
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
            Обирайте місто, порівнюйте роздрібні й оптові курси в легальних обмінниках
            (НФУ), перевіряйте індекс свіжості та будуйте маршрут за один клік.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            {cities.map((city) => (
              <Link
                key={city.slug}
                href={`/${city.slug}/usd`}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500"
              >
                <MapPin className="h-4 w-4" />
                Обмінники {city.nameLocativeUk}
                <ArrowRight className="h-4 w-4" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* City Cards */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Оберіть ваше місто</h2>
            <p className="mt-1 text-sm text-slate-500">
              Актуальні найкращі курси обмінників по пілотних містах України
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {currencies.map((c) => (
              <span
                key={c.code}
                className="rounded-md bg-slate-200/70 px-2 py-0.5 text-xs font-semibold text-slate-700"
              >
                {c.code}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {citySummaries.map(({ city, bestUsdBuy, bestUsdSell, bestEurSell }) => (
            <Link
              key={city.slug}
              href={`/${city.slug}/usd`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-emerald-400 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-slate-900 group-hover:text-emerald-700">
                    {city.nameUk}
                  </h3>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                    {city.branchCount} точок
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <span className="block text-[11px] font-medium text-slate-500">
                      Краща купівля USD
                    </span>
                    <span className="mt-0.5 block text-lg font-extrabold text-slate-900">
                      {bestUsdBuy ? `${formatRate(bestUsdBuy)} ₴` : '—'}
                    </span>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3">
                    <span className="block text-[11px] font-medium text-emerald-800">
                      Кращий продаж USD
                    </span>
                    <span className="mt-0.5 block text-lg font-extrabold text-emerald-700">
                      {bestUsdSell ? `${formatRate(bestUsdSell)} ₴` : '—'}
                    </span>
                  </div>
                </div>

                <p className="mt-3 text-xs text-slate-500">
                  Євро (продаж) від{' '}
                  <strong className="text-slate-800">
                    {bestEurSell ? `${formatRate(bestEurSell)} ₴` : '—'}
                  </strong>
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-sm font-semibold text-emerald-700">
                <span>Відкрити карту й список</span>
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Benchmarks Strip */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Орієнтири ринку (НБУ та банки)</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4">
            <span className="text-xs font-medium text-slate-500">Офіційний курс НБУ (USD)</span>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {nbuUsd ? `${formatRate(nbuUsd.buyRate)} ₴` : '—'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <span className="text-xs font-medium text-slate-500">Офіційний курс НБУ (EUR)</span>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {nbuEur ? `${formatRate(nbuEur.buyRate)} ₴` : '—'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <span className="text-xs font-medium text-slate-500">
              ПриватБанк готівка (USD)
            </span>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {pbUsd ? `${formatRate(pbUsd.buyRate)} / ${formatRate(pbUsd.sellRate)} ₴` : '—'}
            </p>
          </div>
        </div>
      </section>

      {/* Why KursRadar */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <MapPin className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-bold text-slate-900">Геопошук поруч із вами</h3>
          <p className="mt-1.5 text-sm text-slate-600">
            Вмикайте геолокацію та бачте найближчі обмінники з розумним сортуванням «курс +
            відстань» прямо на векторній карті.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Sparkles className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-bold text-slate-900">Автоматичний опт і калькулятор</h3>
          <p className="mt-1.5 text-sm text-slate-600">
            Введіть суму від $1000 — і сервіс сам підставить оптовий курс обмінників та покаже
            точну суму до сплати в гривнях.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-bold text-slate-900">Індекс довіри та свіжості</h3>
          <p className="mt-1.5 text-sm text-slate-600">
            Кожна точка має ліцензію НФУ, час останнього оновлення курсу та реальний рейтинг
            достовірності від користувачів.
          </p>
        </div>
      </section>

      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
        <Clock className="h-4 w-4 shrink-0 text-slate-400" />
        <span>
          Дані оновлюються автоматично кожні 15–30 хвилин у робочий час та через Telegram-бот
          партнерських обмінників.
        </span>
      </div>
    </div>
  );
}
