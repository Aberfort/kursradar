'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowDownUp,
  BadgeCheck,
  Calculator,
  Clock,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Sparkles,
  Zap,
  List,
} from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';
import type {
  BenchmarkDTO,
  BranchWithRatesDTO,
  CityDTO,
  CurrencyDTO,
  DistrictDTO,
} from '@/lib/data/repository';
import {
  calculateDistanceMeters,
  calculateOptimalScore,
  formatDistance,
  formatFreshnessUk,
  isBranchOpenNow,
} from '@/lib/geo';
import { formatRate, formatUah } from '@/lib/utils';
import { trackBranchEvent } from '@/lib/analytics-client';
import type { MapBranchItem } from '@/components/map/ExchangeMap';

const ExchangeMap = dynamic(
  () => import('@/components/map/ExchangeMap').then((mod) => mod.ExchangeMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[460px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm text-slate-500">
        Завантаження інтерактивної карти...
      </div>
    ),
  }
);

interface CityExchangeExplorerProps {
  city: CityDTO;
  districts: DistrictDTO[];
  activeDistrictSlug?: string;
  currencies: CurrencyDTO[];
  initialCurrency: CurrencyCode;
  initialBranches: BranchWithRatesDTO[];
  benchmarks: BenchmarkDTO[];
}

type SortMode = 'best' | 'nearest' | 'optimal';
type MobileTab = 'list' | 'map';

export function CityExchangeExplorer({
  city,
  districts,
  activeDistrictSlug,
  currencies,
  initialCurrency,
  initialBranches,
  benchmarks,
}: CityExchangeExplorerProps) {
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [operation, setOperation] = useState<'buy' | 'sell'>('buy');
  const [amountInput, setAmountInput] = useState<string>('500');
  const [openOnly, setOpenOnly] = useState(false);
  const [wholesaleOnly, setWholesaleOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('best');
  const [mobileTab, setMobileTab] = useState<MobileTab>('list');
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const parsedAmount = useMemo(() => {
    const num = Number(amountInput.replace(',', '.'));
    return Number.isFinite(num) && num > 0 ? num : 0;
  }, [amountInput]);

  const activeCurrencyMeta =
    currencies.find((c) => c.code === currency) ?? currencies[0];

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Ваш браузер не підтримує геолокацію');
      return;
    }

    setGeoLoading(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setSortMode('optimal');
        setGeoLoading(false);
      },
      () => {
        setGeoError('Не вдалося отримати геолокацію. Перевірте дозвіл у браузері.');
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const processed = useMemo(() => {
    const enriched = initialBranches
      .map((branch) => {
        const rate = branch.rates.find((r) => r.currencyCode === currency);
        if (!rate) return null;

        const distanceMeters = userLocation
          ? calculateDistanceMeters(
              userLocation.lat,
              userLocation.lng,
              branch.lat,
              branch.lng
            )
          : branch.distanceMeters;

        const openInfo = isBranchOpenNow(branch.workingHours);
        const freshness = formatFreshnessUk(rate.updatedAt);

        const hasWholesale =
          rate.wholesaleBuyRate != null && rate.wholesaleSellRate != null;
        const qualifiesWholesale =
          hasWholesale && parsedAmount >= (rate.wholesaleMinAmount || 1000);

        const effectiveBuy =
          qualifiesWholesale && rate.wholesaleBuyRate != null
            ? rate.wholesaleBuyRate
            : rate.buyRate;
        const effectiveSell =
          qualifiesWholesale && rate.wholesaleSellRate != null
            ? rate.wholesaleSellRate
            : rate.sellRate;

        // operation === 'buy' means USER buys currency (exchange office SELLS it)
        const effectiveRate = operation === 'buy' ? effectiveSell : effectiveBuy;
        const totalUah = parsedAmount > 0 ? parsedAmount * effectiveRate : null;

        const optimalScore = calculateOptimalScore({
          operation,
          effectiveRate,
          amount: parsedAmount || 500,
          distanceMeters,
          trustScore: branch.trustScore,
        });

        return {
          branch: { ...branch, distanceMeters },
          rate,
          openInfo,
          freshness,
          hasWholesale,
          qualifiesWholesale,
          effectiveBuy,
          effectiveSell,
          effectiveRate,
          totalUah,
          optimalScore,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .filter((item) => (openOnly ? item.openInfo.isOpen : true))
      .filter((item) => (wholesaleOnly ? item.hasWholesale : true))
      .filter((item) => (verifiedOnly ? item.branch.isVerified : true));

    // Determine best rate for highlighting top tier
    const bestRate =
      enriched.length > 0
        ? operation === 'buy'
          ? Math.min(...enriched.map((e) => e.effectiveRate))
          : Math.max(...enriched.map((e) => e.effectiveRate))
        : null;

    enriched.sort((a, b) => {
      if (a.branch.isPinned !== b.branch.isPinned) {
        return a.branch.isPinned ? -1 : 1;
      }

      if (sortMode === 'nearest') {
        const dA = a.branch.distanceMeters ?? Number.MAX_SAFE_INTEGER;
        const dB = b.branch.distanceMeters ?? Number.MAX_SAFE_INTEGER;
        if (dA !== dB) return dA - dB;
      }

      if (sortMode === 'optimal') {
        return b.optimalScore - a.optimalScore;
      }

      // Default: 'best' rate
      if (operation === 'buy') {
        if (a.effectiveRate !== b.effectiveRate) {
          return a.effectiveRate - b.effectiveRate;
        }
      } else {
        if (a.effectiveRate !== b.effectiveRate) {
          return b.effectiveRate - a.effectiveRate;
        }
      }

      return b.branch.trustScore - a.branch.trustScore;
    });

    return { enriched, bestRate };
  }, [
    initialBranches,
    currency,
    operation,
    parsedAmount,
    openOnly,
    wholesaleOnly,
    verifiedOnly,
    sortMode,
    userLocation,
  ]);

  const mapItems: MapBranchItem[] = useMemo(() => {
    return processed.enriched.map((item) => ({
      branch: item.branch,
      effectiveRate: item.effectiveRate,
      isWholesaleApplied: item.qualifiesWholesale,
      isBestTier:
        processed.bestRate != null &&
        Math.abs(item.effectiveRate - processed.bestRate) <= 0.04,
    }));
  }, [processed]);

  const currencyBenchmarks = benchmarks.filter((b) => b.currencyCode === currency);

  const avgBuy =
    processed.enriched.length > 0
      ? processed.enriched.reduce((sum, i) => sum + i.rate.buyRate, 0) /
        processed.enriched.length
      : null;
  const avgSell =
    processed.enriched.length > 0
      ? processed.enriched.reduce((sum, i) => sum + i.rate.sellRate, 0) /
        processed.enriched.length
      : null;

  return (
    <div className="space-y-5">
      {/* Market benchmarks strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <span className="text-xs font-medium text-emerald-800">
            Середній готівковий {city.nameLocativeUk} ({currency})
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-extrabold text-slate-900">
              {avgBuy ? formatRate(avgBuy) : '—'}
            </span>
            <span className="text-xs text-slate-400">/</span>
            <span className="text-lg font-extrabold text-emerald-700">
              {avgSell ? formatRate(avgSell) : '—'} ₴
            </span>
          </div>
        </div>

        {currencyBenchmarks.slice(0, 3).map((bm) => (
          <div
            key={`${bm.providerKey}-${bm.currencyCode}`}
            className="rounded-xl border border-slate-200 bg-white p-3.5"
          >
            <span className="text-xs font-medium text-slate-500">
              {bm.providerName}
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              {bm.providerKey === 'nbu' ? (
                <span className="text-lg font-bold text-slate-900">
                  {formatRate(bm.buyRate)} ₴
                </span>
              ) : (
                <>
                  <span className="text-lg font-bold text-slate-900">
                    {formatRate(bm.buyRate)}
                  </span>
                  <span className="text-xs text-slate-400">/</span>
                  <span className="text-lg font-bold text-slate-700">
                    {formatRate(bm.sellRate)} ₴
                  </span>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Main Control & Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Currency Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {currencies.map((c) => {
              const active = c.code === currency;
              return (
                <Link
                  key={c.code}
                  href={
                    activeDistrictSlug
                      ? `/${city.slug}/${c.code.toLowerCase()}/${activeDistrictSlug}`
                      : `/${city.slug}/${c.code.toLowerCase()}`
                  }
                  onClick={(e) => {
                    e.preventDefault();
                    setCurrency(c.code);
                    window.history.replaceState(
                      null,
                      '',
                      activeDistrictSlug
                        ? `/${city.slug}/${c.code.toLowerCase()}/${activeDistrictSlug}`
                        : `/${city.slug}/${c.code.toLowerCase()}`
                    );
                  }}
                  className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {c.symbol} {c.code}
                </Link>
              );
            })}
          </div>

          {/* Operation + Amount Calculator */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setOperation('buy')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  operation === 'buy'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Купити {currency}
              </button>
              <button
                type="button"
                onClick={() => setOperation('sell')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  operation === 'sell'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Продати {currency}
              </button>
            </div>

            <div className="relative flex items-center">
              <Calculator className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
              <input
                type="number"
                min={0}
                step={100}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Сума"
                aria-label="Сума обміну"
                className="w-36 rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 focus:bg-white"
              />
              <span className="ml-1.5 text-xs font-medium text-slate-500">
                {activeCurrencyMeta.code}
              </span>
            </div>

            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={geoLoading}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                userLocation
                  ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
              }`}
            >
              <LocateFixed className="h-4 w-4" />
              {geoLoading
                ? 'Визначаємо...'
                : userLocation
                  ? 'Поруч активне'
                  : 'Поруч зі мною'}
            </button>
          </div>
        </div>

        {/* Wholesale notice + Geo Error */}
        {parsedAmount >= 1000 && (
          <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
            Для суми {parsedAmount} {currency} автоматично застосовано оптові курси, де
            вони доступні.
          </div>
        )}
        {geoError && (
          <p className="mt-2 text-xs font-medium text-rose-600">{geoError}</p>
        )}

        {/* Secondary filter chips & Sort */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOpenOnly((v) => !v)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition ${
                openOnly
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Відчинено зараз
            </button>
            <button
              type="button"
              onClick={() => setWholesaleOnly((v) => !v)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition ${
                wholesaleOnly
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Є оптовий курс
            </button>
            <button
              type="button"
              onClick={() => setVerifiedOnly((v) => !v)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition ${
                verifiedOnly
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Тільки верифіковані
            </button>
          </div>

          <div className="flex items-center gap-2">
            <ArrowDownUp className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Сортування"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-emerald-500"
            >
              <option value="best">Найвигідніший курс</option>
              <option value="nearest">Найближчі до мене</option>
              <option value="optimal">Оптимальні (курс + відстань)</option>
            </select>
          </div>
        </div>

        {/* Hyperlocal districts / metro links */}
        {districts.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <span className="mr-1 text-xs font-medium text-slate-400">
              Райони / метро:
            </span>
            <Link
              href={`/${city.slug}/${currency.toLowerCase()}`}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                !activeDistrictSlug
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Усе місто
            </Link>
            {districts.map((d) => (
              <Link
                key={d.slug}
                href={`/${city.slug}/${currency.toLowerCase()}/${d.slug}`}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  activeDistrictSlug === d.slug
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {d.nameUk}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Mobile List / Map Switcher */}
      <div className="flex rounded-xl bg-slate-100 p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('list')}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold ${
            mobileTab === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          <List className="h-4 w-4" />
          Список ({processed.enriched.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('map')}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold ${
            mobileTab === 'map' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          <MapIcon className="h-4 w-4" />
          Карта
        </button>
      </div>

      {/* Main Split View: Branch List + Sticky Interactive Map */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Branch List */}
        <div
          className={`space-y-3 lg:col-span-6 ${
            mobileTab === 'map' ? 'hidden lg:block' : 'block'
          }`}
        >
          {processed.enriched.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-700">
                За обраними фільтрами обмінників не знайдено.
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpenOnly(false);
                  setWholesaleOnly(false);
                  setVerifiedOnly(false);
                }}
                className="mt-3 cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Скинути фільтри
              </button>
            </div>
          ) : (
            processed.enriched.map((item, idx) => {
              const { branch, rate, openInfo, freshness, qualifiesWholesale } = item;
              const isSelected = selectedBranchId === branch.id;
              const distLabel = formatDistance(branch.distanceMeters);
              const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${branch.lat},${branch.lng}`;

              return (
                <article
                  key={branch.id}
                  onClick={() => setSelectedBranchId(branch.id)}
                  className={`cursor-pointer rounded-2xl border bg-white p-4 transition ${
                    isSelected
                      ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md'
                      : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {idx === 0 && (
                          <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                            ТОП-1
                          </span>
                        )}
                        <h3 className="truncate text-base font-bold text-slate-900">
                          {branch.networkName}
                        </h3>
                        {branch.isVerified && (
                          <BadgeCheck
                            className="h-4 w-4 shrink-0 text-emerald-600"
                            aria-label="Верифіковано"
                          />
                        )}
                      </div>

                      <p className="mt-1 flex items-center gap-1 text-sm text-slate-700">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{branch.addressUk}</span>
                      </p>
                      {branch.landmarkUk && (
                        <p className="mt-0.5 text-xs text-slate-500">{branch.landmarkUk}</p>
                      )}
                    </div>

                    {/* Rate Box */}
                    <div className="shrink-0 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                          <span className="block text-[10px] font-medium text-slate-500">
                            Купівля
                          </span>
                          <span
                            className={`text-base font-extrabold ${
                              operation === 'sell'
                                ? 'text-emerald-700'
                                : 'text-slate-800'
                            }`}
                          >
                            {formatRate(item.effectiveBuy)}
                          </span>
                        </div>
                        <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                          <span className="block text-[10px] font-medium text-slate-500">
                            Продаж
                          </span>
                          <span
                            className={`text-base font-extrabold ${
                              operation === 'buy'
                                ? 'text-emerald-700'
                                : 'text-slate-800'
                            }`}
                          >
                            {formatRate(item.effectiveSell)}
                          </span>
                        </div>
                      </div>
                      {qualifiesWholesale && (
                        <span className="mt-1 inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                          Опт від {rate.wholesaleMinAmount} {currency}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Live calculation strip */}
                  {item.totalUah != null && (
                    <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                      <span className="text-slate-600">
                        {operation === 'buy'
                          ? `Ви заплатите за ${parsedAmount} ${currency}:`
                          : `Ви отримаєте за ${parsedAmount} ${currency}:`}
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatUah(item.totalUah)} ₴
                      </span>
                    </div>
                  )}

                  {/* Meta badges */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                        openInfo.isOpen
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {openInfo.isOpen ? openInfo.todayHours : 'Зачинено'}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                        freshness.tier === 'fresh'
                          ? 'bg-blue-50 text-blue-700'
                          : freshness.tier === 'normal'
                            ? 'bg-slate-100 text-slate-600'
                            : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      Оновлено: {freshness.label}
                    </span>

                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                      <ShieldCheck className="h-3 w-3 text-emerald-600" />
                      Довіра {branch.trustScore}%
                    </span>

                    {distLabel && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                        📍 {distLabel}
                      </span>
                    )}

                    {branch.features.generator && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">
                        <Zap className="h-3 w-3" />
                        Генератор
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-2">
                      {branch.phone && (
                        <a
                          href={`tel:${branch.phone.replace(/[^\d+]/g, '')}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            trackBranchEvent(branch.id, 'reveal_phone', branch.citySlug);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {branch.phone}
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={gmapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          trackBranchEvent(branch.id, 'open_route', branch.citySlug);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Маршрут
                      </a>
                      <Link
                        href={`/${branch.citySlug}/branch/${branch.slug}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          trackBranchEvent(branch.id, 'view_branch', branch.citySlug);
                        }}
                        className="inline-flex items-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        Детальніше
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Sticky Interactive Map */}
        <div
          className={`lg:col-span-6 ${
            mobileTab === 'list' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="sticky top-20 h-[560px] lg:h-[calc(100vh-7rem)]">
            <ExchangeMap
              centerLat={city.centerLat}
              centerLng={city.centerLng}
              zoom={city.defaultZoom}
              items={mapItems}
              currencyCode={currency}
              operation={operation}
              selectedBranchId={selectedBranchId}
              onSelectBranch={setSelectedBranchId}
              userLocation={userLocation}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
