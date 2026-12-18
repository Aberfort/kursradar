import Link from 'next/link';
import { HelpCircle, TrendingUp } from 'lucide-react';
import type {
  BenchmarkDTO,
  BranchWithRatesDTO,
  CityDTO,
  CurrencyDTO,
  DistrictDTO,
} from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';

interface CitySeoInsightsProps {
  city: CityDTO;
  districts?: DistrictDTO[];
  currencies?: CurrencyDTO[];
  activeDistrict?: DistrictDTO | null;
  activeCurrency: CurrencyDTO;
  branches: BranchWithRatesDTO[];
  benchmarks: BenchmarkDTO[];
}

export function CitySeoInsights({
  city,
  districts = [],
  currencies = [],
  activeDistrict,
  activeCurrency,
  branches,
  benchmarks,
}: CitySeoInsightsProps) {
  const validPairs = branches
    .map((b) => ({
      branch: b,
      rate: b.rates.find((r) => r.currencyCode === activeCurrency.code),
    }))
    .filter(
      (item): item is { branch: BranchWithRatesDTO; rate: NonNullable<typeof item.rate> } =>
        Boolean(item.rate)
    );

  if (validPairs.length === 0) return null;

  const buyRates = validPairs.map((i) => i.rate.buyRate);
  const sellRates = validPairs.map((i) => i.rate.sellRate);

  const bestBuy = Math.max(...buyRates);
  const bestSell = Math.min(...sellRates);
  const worstSell = Math.max(...sellRates);
  const sellGapPer1000 = Math.round((worstSell - bestSell) * 1000);
  const bestBuyBranch = validPairs.find((i) => i.rate.buyRate === bestBuy)?.branch;
  const bestSellBranch = validPairs.find((i) => i.rate.sellRate === bestSell)?.branch;
  const avgBuy = buyRates.reduce((s, v) => s + v, 0) / buyRates.length;
  const avgSell = sellRates.reduce((s, v) => s + v, 0) / sellRates.length;

  const wholesaleMinAmounts = validPairs
    .filter((i) => i.rate.wholesaleBuyRate != null && i.rate.wholesaleSellRate != null)
    .map((i) => i.rate.wholesaleMinAmount || 1000);
  const minWholesale = wholesaleMinAmounts.length ? Math.min(...wholesaleMinAmounts) : null;

  const generatorCount = validPairs.filter((i) => i.branch.features.generator).length;
  const verifiedCount = validPairs.filter((i) => i.branch.isVerified).length;
  const weekendCount = validPairs.filter(
    (i) => i.branch.workingHours.sat !== 'closed' || i.branch.workingHours.sun !== 'closed'
  ).length;
  const avgSpread = avgSell - avgBuy;
  const coveredDistrictNames = Array.from(
    new Set(
      validPairs
        .map((i) => i.branch.districtNameUk)
        .filter((name): name is string => Boolean(name))
    )
  ).slice(0, 5);

  const nbu = benchmarks.find(
    (b) => b.providerKey === 'nbu' && b.currencyCode === activeCurrency.code
  );
  const nbuDiff = nbu ? bestSell - nbu.buyRate : null;

  const locationLabel = activeDistrict
    ? `${city.nameLocativeUk} (${activeDistrict.nameUk})`
    : city.nameLocativeUk;

  const faqs = [
    {
      q: `Який найвигідніший курс ${activeCurrency.nameGenitiveUk} (${activeCurrency.code}) ${locationLabel} сьогодні?`,
      a: `За даними моніторингу КурсРадар серед ${validPairs.length} обмінників ${locationLabel}, найкращий курс продажу ${activeCurrency.code} становить ${formatRate(bestSell)} ₴, а максимальний курс купівлі — ${formatRate(bestBuy)} ₴. Середній ринковий курс: ${formatRate(avgBuy)} / ${formatRate(avgSell)} ₴.`,
    },
    {
      q: `Чим відрізняється готівковий курс ${activeCurrency.code} від офіційного курсу НБУ?`,
      a: nbu
        ? `Офіційний курс НБУ на сьогодні становить ${formatRate(nbu.buyRate)} ₴. Найкращий курс продажу в обмінниках ${locationLabel} (${formatRate(bestSell)} ₴) відрізняється від НБУ на ${nbuDiff != null && nbuDiff >= 0 ? '+' : ''}${nbuDiff != null ? nbuDiff.toFixed(2) : '0.00'} ₴.`
        : `Готівковий курс в обмінниках формується залежно від поточного попиту та пропозиції готівкової валюти і зазвичай оновлюється кілька разів на день.`,
    },
    {
      q: `З якої суми діє оптовий курс ${activeCurrency.code} ${locationLabel}?`,
      a: minWholesale
        ? `У більшості представлених обмінників оптовий курс починає діяти від ${minWholesale} ${activeCurrency.code}. Введіть потрібну суму в полі калькулятора вище, щоб система автоматично перерахувала вигоду за оптовим тарифом.`
        : `Умови оптового обміну залежать від конкретного відділення. Рекомендуємо уточнювати оптовий курс за телефоном обраної каси перед візитом.`,
    },
    {
      q: `Як знайти найближчий обмінник, який зараз відчинений і працює під час відключень?`,
      a: `Натисніть кнопку «Поруч зі мною» для визначення геолокації та активуйте фільтр «Відчинено зараз». Серед показаних точок ${locationLabel} ${verifiedCount} мають статус верифікованих, а ${generatorCount} оснащені генератором для безперебійної роботи.`,
    },
  ];

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };

  return (
    <section className="mt-10 space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* Dynamic Market Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-emerald-600" />
          <h2 className="text-lg font-bold text-slate-900">
            Огляд ринку {activeCurrency.nameGenitiveUk} ({activeCurrency.code}) {locationLabel}
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          На сторінці зібрано <strong>{validPairs.length}</strong> актуальних пунктів обміну
          валют {locationLabel}. Сьогодні купити {activeCurrency.code} можна від{' '}
          <strong className="font-mono text-[#0F4C3A]">{formatRate(bestSell)} ₴</strong>
          {bestSellBranch ? (
            <>
              {' '}
              (
              <Link
                href={`/network/${bestSellBranch.networkSlug}`}
                className="font-semibold text-[#0E1A16] underline decoration-[#D8D5C9] underline-offset-2 hover:text-[#0F4C3A]"
              >
                {bestSellBranch.networkName}
              </Link>
              )
            </>
          ) : null}
          , а здати — до{' '}
          <strong className="font-mono text-[#0E1A16]">{formatRate(bestBuy)} ₴</strong>
          {bestBuyBranch ? (
            <>
              {' '}
              (
              <Link
                href={`/network/${bestBuyBranch.networkSlug}`}
                className="font-semibold text-[#0E1A16] underline decoration-[#D8D5C9] underline-offset-2 hover:text-[#0F4C3A]"
              >
                {bestBuyBranch.networkName}
              </Link>
              )
            </>
          ) : null}
          .{' '}
          {sellGapPer1000 >= 20
            ? `Різниця між найнижчим і найвищим курсом продажу в місті становить ${(worstSell - bestSell).toFixed(2)} ₴ — на сумі 1 000 ${activeCurrency.code} це ${sellGapPer1000.toLocaleString('uk-UA')} ₴. `
            : ''}
          Середній готівковий курс по вибірці складає {formatRate(avgBuy)} ₴ (купівля) та{' '}
          {formatRate(avgSell)} ₴ (продаж), середній спред — {Math.round(avgSpread * 100)} коп.
          {nbu ? ` Офіційний орієнтир НБУ — ${formatRate(nbu.buyRate)} ₴.` : ''}{' '}
          {minWholesale
            ? `Для сум від ${minWholesale} ${activeCurrency.code} доступні оптові котирування. `
            : ''}
          {weekendCount > 0
            ? `У вихідні дні працюють ${weekendCount} із ${validPairs.length} відділень`
            : ''}
          {weekendCount > 0 && generatorCount > 0
            ? `, а ${generatorCount} оснащені генератором.`
            : weekendCount > 0
              ? '.'
              : ''}
          {!activeDistrict && coveredDistrictNames.length > 0
            ? ` Покриття включає райони: ${coveredDistrictNames.join(', ')}.`
            : ''}
        </p>
      </div>

      {/* FAQ Accordion */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-emerald-600" />
          <h2 className="text-lg font-bold text-slate-900">
            Часті питання про обмін {activeCurrency.nameGenitiveUk} {locationLabel}
          </h2>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {faqs.map((item) => (
            <details key={item.q} className="group py-3.5" open={false}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900 hover:text-emerald-700">
                <span>{item.q}</span>
                <span className="text-slate-400 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
      {/* Internal SEO Cross-Linking */}
      <div className="rounded-3xl border border-[#E4E2D9] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#5A6560]">
            Корисні посилання — {city.nameUk}
          </h2>
          <Link
            href={`/converter/${activeCurrency.code.toLowerCase()}-to-uah`}
            className="text-xs font-bold text-[#0F4C3A] underline-offset-4 hover:underline"
          >
            Конвертер {activeCurrency.code} → UAH →
          </Link>
        </div>

        {currencies.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {currencies.map((c) => (
              <Link
                key={c.code}
                href={`/${city.slug}/${c.code.toLowerCase()}`}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  c.code === activeCurrency.code
                    ? 'bg-[#0E1A16] text-[#C8F169]'
                    : 'border border-[#E4E2D9] bg-[#F6F5F0] text-[#0E1A16] hover:border-[#0E1A16]'
                }`}
              >
                Курс {c.nameGenitiveUk} ({c.code}) {city.nameLocativeUk}
              </Link>
            ))}
          </div>
        )}

        {districts.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#EFECE3] pt-3">
            {districts.map((d) => (
              <Link
                key={d.slug}
                href={`/${city.slug}/${activeCurrency.code.toLowerCase()}/${d.slug}`}
                className="rounded-lg border border-[#EFECE3] bg-[#F6F5F0] px-2.5 py-1 text-[11px] font-semibold text-[#3F4A45] transition hover:border-[#0E1A16] hover:text-[#0E1A16]"
              >
                {activeCurrency.code} — {d.nameUk}
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
