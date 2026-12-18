'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowDownUp,
  BadgeCheck,
  Bell,
  Calculator,
  Check,
  Clock,
  Copy,
  List,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingDown,
  Zap,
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
      <div className="flex h-[480px] w-full items-center justify-center rounded-3xl border border-[#E4E2D9] bg-[#EFECE3] text-sm font-medium text-[#5A6560]">
        Завантаження векторної карти...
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

const PRESET_AMOUNTS = [100, 500, 1000, 5000];
const FAVORITES_KEY = 'kursradar_fav_branches_v1';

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
  const [amountInput, setAmountInput] = useState<string>('100');
  const [openOnly, setOpenOnly] = useState(false);
  const [wholesaleOnly, setWholesaleOnly] = useState(false);
  const [oldBillsOnly, setOldBillsOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [copiedBranchId, setCopiedBranchId] = useState<number | null>(null);
  const [copiedAlertCmd, setCopiedAlertCmd] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('best');
  const [mobileTab, setMobileTab] = useState<MobileTab>('list');
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [mounted, setMounted] = useState(false);
  const [expandedNetworks, setExpandedNetworks] = useState<Record<string, boolean>>({});
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(FAVORITES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as unknown;
        if (Array.isArray(parsed)) {
          setFavoriteIds(parsed.filter((x): x is number => typeof x === 'number'));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleFavorite = (branchId: number) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(branchId)
        ? prev.filter((id) => id !== branchId)
        : [...prev, branchId];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const copyAddress = async (branchId: number, fullAddress: string) => {
    try {
      await navigator.clipboard.writeText(fullAddress);
      setCopiedBranchId(branchId);
      setTimeout(() => setCopiedBranchId((curr) => (curr === branchId ? null : curr)), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const parsedAmount = useMemo(() => {
    const num = Number(amountInput.replace(',', '.'));
    return Number.isFinite(num) && num > 0 ? num : 0;
  }, [amountInput]);

  const activeCurrencyMeta =
    currencies.find((c) => c.code === currency) ?? currencies[0];

  const bankBenchmark = useMemo(
    () =>
      benchmarks.find(
        (b) => b.providerKey === 'privatbank' && b.currencyCode === currency
      ) ?? null,
    [benchmarks, currency]
  );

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

        const openInfo = mounted
          ? isBranchOpenNow(branch.workingHours)
          : {
              isOpen: true,
              todayHours: branch.workingHours.mon_fri,
            };
        const freshness = mounted
          ? formatFreshnessUk(rate.updatedAt)
          : {
              tier: 'normal' as const,
              label: `Перевірено о ${new Intl.DateTimeFormat('uk-UA', {
                hour: '2-digit',
                minute: '2-digit',
                timeZone: 'Europe/Kyiv',
              }).format(new Date(rate.updatedAt))}`,
            };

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

        const effectiveRate = operation === 'buy' ? effectiveSell : effectiveBuy;
        const totalUah = parsedAmount > 0 ? parsedAmount * effectiveRate : null;
        const spread = Math.max(0, effectiveSell - effectiveBuy);

        let savingsVsBank: number | null = null;
        if (bankBenchmark && parsedAmount > 0) {
          const rawDiff =
            operation === 'buy'
              ? (bankBenchmark.sellRate - effectiveRate) * parsedAmount
              : (effectiveRate - bankBenchmark.buyRate) * parsedAmount;
          if (rawDiff >= 5) savingsVsBank = Math.round(rawDiff);
        }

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
          spread,
          totalUah,
          savingsVsBank,
          optimalScore,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .filter((item) => (openOnly ? item.openInfo.isOpen : true))
      .filter((item) => (wholesaleOnly ? item.hasWholesale : true))
      .filter((item) => (oldBillsOnly ? Boolean(item.branch.features.old_bills) : true))
      .filter((item) => (verifiedOnly ? item.branch.isVerified : true))
      .filter((item) => (favoritesOnly ? favoriteIds.includes(item.branch.id) : true));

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
    oldBillsOnly,
    verifiedOnly,
    favoritesOnly,
    favoriteIds,
    sortMode,
    userLocation,
    bankBenchmark,
    mounted,
  ]);

  // Фаза 1.1: Групування відділень однієї мережі з ідентичним курсом в один рядок (крім сортування «Найближчі»)
  const groupedList = useMemo(() => {
    if (sortMode === 'nearest') {
      return processed.enriched.map((item) => ({
        groupKey: String(item.branch.id),
        primary: item,
        siblings: [item],
      }));
    }
    const groups: Array<{
      groupKey: string;
      primary: (typeof processed.enriched)[number];
      siblings: typeof processed.enriched;
    }> = [];
    const byKey = new Map<string, (typeof groups)[number]>();

    for (const item of processed.enriched) {
      const key = `${item.branch.networkSlug}|${item.effectiveBuy.toFixed(2)}|${item.effectiveSell.toFixed(2)}`;
      const existing = byKey.get(key);
      if (existing) {
        existing.siblings.push(item);
      } else {
        const entry = { groupKey: key, primary: item, siblings: [item] };
        byKey.set(key, entry);
        groups.push(entry);
      }
    }
    return groups;
  }, [processed.enriched, sortMode]);

  // Фаза 1.2: Підсумок «Обмінник проти ринку» у гривнях на обрану суму
  const marketComparison = useMemo(() => {
    const top = processed.enriched[0];
    if (!top || parsedAmount <= 0) return null;
    const bestUah = top.effectiveRate * parsedAmount;
    const ccyBench = benchmarks.filter((b) => b.currencyCode === currency);
    const privat = ccyBench.find((b) => b.providerKey === 'privatbank');
    const mono = ccyBench.find((b) => b.providerKey === 'monobank');
    const nbu = ccyBench.find((b) => b.providerKey === 'nbu');

    const calcRow = (label: string, rate: number | undefined) => {
      if (!rate) return null;
      const uah = rate * parsedAmount;
      const diff = operation === 'buy' ? uah - bestUah : bestUah - uah;
      return { label, rate, uah, diff: Math.round(diff) };
    };

    return {
      top,
      bestUah,
      privat: calcRow('ПриватБанк', privat ? (operation === 'buy' ? privat.sellRate : privat.buyRate) : undefined),
      mono: calcRow('Monobank', mono ? (operation === 'buy' ? mono.sellRate : mono.buyRate) : undefined),
      nbu: calcRow('НБУ', nbu?.buyRate),
    };
  }, [processed.enriched, parsedAmount, benchmarks, currency, operation]);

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
        <div className="rounded-2xl border border-[#1E332B] bg-[#0E1A16] p-4 text-white">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#C8F169]">
            Середній готівковий {city.nameLocativeUk}
          </span>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-xl font-extrabold text-white">
              {avgBuy ? formatRate(avgBuy) : '—'}
            </span>
            <span className="text-xs text-[#6B7B74]">/</span>
            <span className="text-xl font-extrabold text-[#C8F169]">
              {avgSell ? formatRate(avgSell) : '—'} ₴
            </span>
          </div>
        </div>

        {currencyBenchmarks.slice(0, 3).map((bm) => (
          <div
            key={`${bm.providerKey}-${bm.currencyCode}`}
            className="rounded-2xl border border-[#E4E2D9] bg-white p-4"
          >
            <span className="text-xs font-semibold text-[#5A6560]">
              {bm.providerName}
            </span>
            <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
              {bm.providerKey === 'nbu' ? (
                <span className="text-xl font-extrabold text-[#0E1A16]">
                  {formatRate(bm.buyRate)} ₴
                </span>
              ) : (
                <>
                  <span className="text-xl font-extrabold text-[#0E1A16]">
                    {formatRate(bm.buyRate)}
                  </span>
                  <span className="text-xs text-[#A3AEA8]">/</span>
                  <span className="text-xl font-extrabold text-[#5A6560]">
                    {formatRate(bm.sellRate)} ₴
                  </span>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Main Control & Filter Terminal */}
      <div className="rounded-3xl border border-[#E4E2D9] bg-white p-4 shadow-[0_2px_10px_rgba(14,26,22,0.03)] sm:p-5">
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
                  className={`rounded-xl px-3.5 py-2 font-mono text-sm font-bold transition ${
                    active
                      ? 'bg-[#0E1A16] text-[#C8F169] shadow-sm'
                      : 'bg-[#F6F5F0] text-[#3F4A45] hover:bg-[#EFECE3] hover:text-[#0E1A16]'
                  }`}
                >
                  {c.symbol} {c.code}
                </Link>
              );
            })}
          </div>

          {/* Operation + Amount Calculator + Presets */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl bg-[#F6F5F0] p-1">
              <button
                type="button"
                onClick={() => setOperation('buy')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  operation === 'buy'
                    ? 'bg-[#0E1A16] text-[#C8F169] shadow-sm'
                    : 'text-[#5A6560] hover:text-[#0E1A16]'
                }`}
              >
                Купити {currency}
              </button>
              <button
                type="button"
                onClick={() => setOperation('sell')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  operation === 'sell'
                    ? 'bg-[#0E1A16] text-[#C8F169] shadow-sm'
                    : 'text-[#5A6560] hover:text-[#0E1A16]'
                }`}
              >
                Продати {currency}
              </button>
            </div>

            <div className="relative flex items-center">
              <Calculator className="pointer-events-none absolute left-3 h-4 w-4 text-[#5A6560]" />
              <input
                type="number"
                min={0}
                step={100}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Сума"
                aria-label="Сума обміну"
                className="w-32 rounded-xl border border-[#D8D5C9] bg-[#F6F5F0] py-2 pr-3 pl-9 font-mono text-sm font-bold tabular-nums text-[#0E1A16] outline-none focus:border-[#0F4C3A] focus:bg-white"
              />
              <span className="ml-1.5 font-mono text-xs font-bold text-[#5A6560]">
                {activeCurrencyMeta.code}
              </span>
            </div>

            <div className="hidden items-center gap-1 xl:flex">
              {PRESET_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmountInput(String(preset))}
                  className={`cursor-pointer rounded-lg px-2 py-1.5 font-mono text-[11px] font-bold transition ${
                    parsedAmount === preset
                      ? 'bg-[#0F4C3A] text-[#C8F169]'
                      : 'bg-[#F6F5F0] text-[#5A6560] hover:bg-[#EFECE3]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={geoLoading}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                userLocation
                  ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                  : 'bg-[#0F4C3A] text-[#C8F169] hover:bg-[#0A3528]'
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
        {parsedAmount >= 500 && (
          <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[#0F4C3A]">
            <Sparkles className="h-3.5 w-3.5" />
            Для суми {parsedAmount} {currency} автоматично застосовано оптові курси, де
            вони доступні.
          </div>
        )}
        {geoError && (
          <p className="mt-2 text-xs font-semibold text-rose-600">{geoError}</p>
        )}

        {/* Secondary filter chips & Sort */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE3] pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOpenOnly((v) => !v)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                openOnly
                  ? 'bg-[#0E1A16] text-[#C8F169]'
                  : 'bg-[#F6F5F0] text-[#3F4A45] hover:bg-[#EFECE3]'
              }`}
            >
              Відчинено зараз
            </button>
            <button
              type="button"
              onClick={() => setWholesaleOnly((v) => !v)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                wholesaleOnly
                  ? 'bg-[#0E1A16] text-[#C8F169]'
                  : 'bg-[#F6F5F0] text-[#3F4A45] hover:bg-[#EFECE3]'
              }`}
            >
              Є оптовий курс
            </button>
            <button
              type="button"
              onClick={() => setOldBillsOnly((v) => !v)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                oldBillsOnly
                  ? 'bg-[#0E1A16] text-[#C8F169]'
                  : 'bg-[#F6F5F0] text-[#3F4A45] hover:bg-[#EFECE3]'
              }`}
            >
              Старі купюри
            </button>
            <button
              type="button"
              onClick={() => setVerifiedOnly((v) => !v)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                verifiedOnly
                  ? 'bg-[#0E1A16] text-[#C8F169]'
                  : 'bg-[#F6F5F0] text-[#3F4A45] hover:bg-[#EFECE3]'
              }`}
            >
              Тільки верифіковані
            </button>
            {favoriteIds.length > 0 && (
              <button
                type="button"
                onClick={() => setFavoritesOnly((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  favoritesOnly
                    ? 'bg-amber-500 text-white'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <Star className="h-3 w-3 fill-current" />
                Обрані ({favoriteIds.length})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <ArrowDownUp className="h-3.5 w-3.5 text-[#5A6560]" />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Сортування"
              className="rounded-xl border border-[#D8D5C9] bg-[#F6F5F0] px-3 py-1.5 text-xs font-semibold text-[#0E1A16] outline-none focus:border-[#0F4C3A]"
            >
              <option value="best">Найвигідніший курс</option>
              <option value="nearest">Найближчі до мене</option>
              <option value="optimal">Оптимальні (курс + відстань)</option>
            </select>
          </div>
        </div>

        {/* Hyperlocal districts / metro links */}
        {districts.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-[#EFECE3] pt-3.5">
            <span className="mr-1 font-mono text-[11px] font-semibold uppercase text-[#8A948F]">
              Райони / метро:
            </span>
            <Link
              href={`/${city.slug}/${currency.toLowerCase()}`}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                !activeDistrictSlug
                  ? 'bg-[#0E1A16] text-[#C8F169]'
                  : 'bg-[#F6F5F0] text-[#5A6560] hover:bg-[#EFECE3] hover:text-[#0E1A16]'
              }`}
            >
              Усе місто
            </Link>
            {districts.map((d) => (
              <Link
                key={d.slug}
                href={`/${city.slug}/${currency.toLowerCase()}/${d.slug}`}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  activeDistrictSlug === d.slug
                    ? 'bg-[#0E1A16] text-[#C8F169]'
                    : 'bg-[#F6F5F0] text-[#5A6560] hover:bg-[#EFECE3] hover:text-[#0E1A16]'
                }`}
              >
                {d.nameUk}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Telegram Rate Alert Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1E332B] bg-[#0E1A16] px-4 py-3 text-xs text-[#F6F5F0]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#C8F169]/15 text-[#C8F169]">
            <Bell className="h-4 w-4" />
          </span>
          <div>
            <span className="font-bold text-white">
              Повідомити в Telegram, коли {currency} {city.nameLocativeUk}{' '}
              {operation === 'buy' ? 'стане дешевшим?' : 'виросте?'}
            </span>
            <p className="text-[11px] text-[#9BA8A2]">
              Надішліть у{' '}
              <code className="font-mono text-[#C8F169]">@kursradar_ua_bot</code> команду{' '}
              <code className="font-mono text-white">
                /alert {city.slug} {currency} {operation}{' '}
                {processed.bestRate
                  ? (
                      processed.bestRate + (operation === 'buy' ? -0.1 : 0.1)
                    ).toFixed(2)
                  : '45.30'}
              </code>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const target = processed.bestRate
                ? (
                    processed.bestRate + (operation === 'buy' ? -0.1 : 0.1)
                  ).toFixed(2)
                : '45.30';
              const cmd = `/alert ${city.slug} ${currency} ${operation} ${target}`;
              try {
                await navigator.clipboard.writeText(cmd);
                setCopiedAlertCmd(true);
                setTimeout(() => setCopiedAlertCmd(false), 1800);
              } catch {
                // Ignore clipboard errors
              }
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-white/8 px-3 py-1.5 font-semibold text-white transition hover:bg-white/15"
          >
            {copiedAlertCmd ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#C8F169]" />
                Скопійовано
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Копіювати команду
              </>
            )}
          </button>
          <a
            href={(() => {
              const target = processed.bestRate
                ? (processed.bestRate + (operation === 'buy' ? -0.1 : 0.1))
                    .toFixed(2)
                    .replace('.', '_')
                : '45_30';
              return `https://t.me/kursradar_ua_bot?start=alert_${city.slug}_${currency}_${operation}_${target}`;
            })()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-xl bg-[#C8F169] px-3.5 py-1.5 font-extrabold text-[#0E1A16] transition hover:bg-[#d6f788]"
          >
            Активувати в 1 клік →
          </a>
        </div>
      </div>

      {/* Фаза 1.2: «Обмінник проти ринку» у гривнях на суму користувача */}
      {marketComparison && (
        <div className="rounded-2xl border border-[#1E332B] bg-[#0E1A16] p-4 text-[#F6F5F0] sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C8F169]">
                Обмінник проти ринку • {parsedAmount.toLocaleString('uk-UA')} {currency}
              </span>
              <p className="mt-0.5 text-sm font-extrabold text-white">
                {operation === 'buy' ? 'Найкраща ціна купівлі' : 'Найкраща ціна продажу'}:{' '}
                <span className="font-mono text-[#C8F169] tabular-nums">
                  {formatUah(marketComparison.bestUah)} ₴
                </span>{' '}
                <span className="font-mono text-xs font-normal text-[#9BA8A2]">
                  ({formatRate(marketComparison.top.effectiveRate)} ₴ •{' '}
                  {marketComparison.top.branch.networkName}
                  {marketComparison.top.qualifiesWholesale ? ' • Опт' : ''})
                </span>
              </p>
            </div>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            {[marketComparison.privat, marketComparison.mono, marketComparison.nbu]
              .filter((x): x is NonNullable<typeof x> => Boolean(x))
              .map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="block font-semibold text-[#C9D2CE]">{row.label}</span>
                    <span className="font-mono text-[11px] text-[#8C9A94] tabular-nums">
                      {formatRate(row.rate)} ₴
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block font-mono font-bold text-white tabular-nums">
                      {formatUah(row.uah)} ₴
                    </span>
                    {row.label !== 'НБУ' && Math.abs(row.diff) >= 5 && (
                      <span
                        className={`font-mono text-[10px] font-bold ${
                          row.diff > 0 ? 'text-[#C8F169]' : 'text-amber-300'
                        }`}
                      >
                        {row.diff > 0
                          ? `каса вигідніша на ${formatUah(row.diff)} ₴`
                          : `банк вигідніший на ${formatUah(Math.abs(row.diff))} ₴`}
                      </span>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Mobile List / Map Switcher */}
      <div className="flex rounded-2xl border border-[#E4E2D9] bg-white p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('list')}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold ${
            mobileTab === 'list' ? 'bg-[#0E1A16] text-[#C8F169]' : 'text-[#5A6560]'
          }`}
        >
          <List className="h-4 w-4" />
          Список ({processed.enriched.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('map')}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold ${
            mobileTab === 'map' ? 'bg-[#0E1A16] text-[#C8F169]' : 'text-[#5A6560]'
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
          className={`space-y-3.5 lg:col-span-6 ${
            mobileTab === 'map' ? 'hidden lg:block' : 'block'
          }`}
        >
          {processed.enriched.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#D4D1C5] bg-white p-8 text-center">
              <p className="text-sm font-semibold text-[#0E1A16]">
                За обраними фільтрами обмінників не знайдено.
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpenOnly(false);
                  setWholesaleOnly(false);
                  setOldBillsOnly(false);
                  setVerifiedOnly(false);
                  setFavoritesOnly(false);
                }}
                className="mt-3 cursor-pointer rounded-xl bg-[#0E1A16] px-4 py-2 text-xs font-bold text-[#C8F169]"
              >
                Скинути фільтри
              </button>
            </div>
          ) : (
            groupedList.map((group, idx) => {
              const item = group.primary;
              const { branch, rate, openInfo, freshness, qualifiesWholesale, savingsVsBank } =
                item;
              const hasSiblings = group.siblings.length > 1;
              const isExpanded = Boolean(expandedNetworks[group.groupKey]);
              const isSelected = group.siblings.some((s) => s.branch.id === selectedBranchId);
              const isFavorite = favoriteIds.includes(branch.id);
              const distLabel = formatDistance(branch.distanceMeters);
              const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${branch.lat},${branch.lng}`;

              return (
                <article
                  key={group.groupKey}
                  onClick={() => setSelectedBranchId(branch.id)}
                  className={`cursor-pointer rounded-2xl border bg-white p-4 transition duration-150 ${
                    isSelected
                      ? 'border-[#0E1A16] ring-2 ring-[#C8F169] shadow-md'
                      : 'border-[#E4E2D9] hover:border-[#0E1A16]/40 hover:shadow-[0_6px_20px_rgba(14,26,22,0.06)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {idx === 0 && (
                          <span className="rounded-md bg-[#0E1A16] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#C8F169]">
                            ТОП-1
                          </span>
                        )}
                        <div className="truncate text-base font-extrabold text-[#0E1A16]">
                          {branch.networkName}
                        </div>
                        {hasSiblings && (
                          <span className="rounded-md bg-[#EFECE3] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0F4C3A]">
                            {group.siblings.length} точок
                          </span>
                        )}
                        {branch.isVerified && (
                          <BadgeCheck
                            className="h-4 w-4 shrink-0 text-[#0F4C3A]"
                            aria-label="Верифіковано"
                          />
                        )}
                        {branch.isPinned && (
                          <span
                            title="Партнерське розміщення: пріоритет у списку"
                            className="rounded-md border border-[#E4E2D9] bg-[#F6F5F0] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#5A6560]"
                          >
                            Партнер
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(branch.id);
                          }}
                          aria-label={isFavorite ? 'Видалити з обраних' : 'Додати в обрані'}
                          className={`cursor-pointer rounded-md p-1 transition ${
                            isFavorite
                              ? 'text-amber-500'
                              : 'text-[#C2BEB2] hover:text-amber-500'
                          }`}
                        >
                          <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      <div className="mt-1 flex items-center gap-1.5 text-sm text-[#3F4A45]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8A948F]" />
                        <span className="truncate font-medium">{branch.addressUk}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void copyAddress(
                              branch.id,
                              `${branch.cityNameUk}, ${branch.addressUk}`
                            );
                          }}
                          title="Скопіювати адресу"
                          className="cursor-pointer rounded p-0.5 text-[#8A948F] hover:bg-[#F6F5F0] hover:text-[#0E1A16]"
                        >
                          {copiedBranchId === branch.id ? (
                            <Check className="h-3.5 w-3.5 text-[#0F4C3A]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                      {branch.landmarkUk && (
                        <p className="mt-0.5 text-xs text-[#6B7671]">{branch.landmarkUk}</p>
                      )}
                    </div>

                    {/* Tabular Rate Box */}
                    <div className="shrink-0 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <div
                          className={`rounded-xl px-2.5 py-1.5 ${
                            operation === 'sell'
                              ? 'bg-[#0F4C3A]/10 ring-1 ring-[#0F4C3A]/20'
                              : 'bg-[#F6F5F0]'
                          }`}
                        >
                          <span className="block text-[10px] font-semibold text-[#5A6560]">
                            Купівля
                          </span>
                          <span
                            className={`font-mono text-base font-extrabold tabular-nums ${
                              operation === 'sell' ? 'text-[#0F4C3A]' : 'text-[#0E1A16]'
                            }`}
                          >
                            {formatRate(item.effectiveBuy)}
                          </span>
                        </div>
                        <div
                          className={`rounded-xl px-2.5 py-1.5 ${
                            operation === 'buy'
                              ? 'bg-[#0F4C3A]/10 ring-1 ring-[#0F4C3A]/20'
                              : 'bg-[#F6F5F0]'
                          }`}
                        >
                          <span className="block text-[10px] font-semibold text-[#5A6560]">
                            Продаж
                          </span>
                          <span
                            className={`font-mono text-base font-extrabold tabular-nums ${
                              operation === 'buy' ? 'text-[#0F4C3A]' : 'text-[#0E1A16]'
                            }`}
                          >
                            {formatRate(item.effectiveSell)}
                          </span>
                        </div>
                      </div>
                      <div className="mt-1 flex items-center justify-end gap-1.5">
                        <span className="font-mono text-[10px] font-semibold text-[#8A948F]">
                          спред {item.spread.toFixed(2)} ₴
                        </span>
                        {qualifiesWholesale && (
                          <span className="rounded bg-[#0E1A16] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#C8F169]">
                            ОПТ ≥{rate.wholesaleMinAmount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Live calculation & savings strip */}
                  {item.totalUah != null && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F6F5F0] px-3 py-2 text-xs">
                      <span className="text-[#5A6560]">
                        {operation === 'buy'
                          ? `До сплати за ${parsedAmount} ${currency}:`
                          : `Отримаєте за ${parsedAmount} ${currency}:`}
                      </span>
                      <div className="flex items-center gap-2">
                        {savingsVsBank != null && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#0F4C3A]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0F4C3A]">
                            <TrendingDown className="h-3 w-3" />+{savingsVsBank} ₴ vs банк
                          </span>
                        )}
                        <span className="font-mono text-sm font-extrabold tabular-nums text-[#0E1A16]">
                          {formatUah(item.totalUah)} ₴
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Meta badges */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                        openInfo.isOpen
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {openInfo.isOpen ? openInfo.todayHours : 'Зачинено'}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                        freshness.tier === 'fresh'
                          ? 'bg-sky-50 text-sky-800'
                          : freshness.tier === 'normal'
                            ? 'bg-[#F6F5F0] text-[#5A6560]'
                            : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {freshness.label}
                    </span>

                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F6F5F0] px-2.5 py-0.5 font-semibold text-[#3F4A45]">
                      <ShieldCheck className="h-3 w-3 text-[#0F4C3A]" />
                      Актуальність {branch.trustScore}%
                    </span>

                    {distLabel && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 font-mono font-bold text-blue-800">
                        📍 {distLabel}
                      </span>
                    )}

                    {branch.features.generator && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
                        <Zap className="h-3 w-3" />
                        Генератор
                      </span>
                    )}

                    {branch.features.old_bills && (
                      <span className="inline-flex items-center rounded-full bg-[#EFECE3] px-2.5 py-0.5 font-semibold text-[#3F4A45]">
                        Старі купюри
                      </span>
                    )}

                    {mounted && Date.now() - Date.parse(rate.updatedAt) > 24 * 3600 * 1000 && (
                      <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
                        Дані &gt; 24 год — уточніть в касі
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE3] pt-3">
                    <div className="flex items-center gap-2">
                      {branch.phone && (
                        <a
                          href={`tel:${branch.phone.replace(/[^\d+]/g, '')}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            trackBranchEvent(branch.id, 'reveal_phone', branch.citySlug);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-2.5 py-1.5 font-mono text-xs font-semibold text-[#0E1A16] hover:border-[#0E1A16] hover:bg-white"
                        >
                          <Phone className="h-3.5 w-3.5 text-[#0F4C3A]" />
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
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E1A16] px-3.5 py-1.5 text-xs font-bold text-[#C8F169] transition hover:bg-[#0F4C3A]"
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
                        className="inline-flex items-center rounded-xl border border-[#D8D5C9] bg-white px-3 py-1.5 text-xs font-bold text-[#0E1A16] transition hover:border-[#0E1A16]"
                      >
                        Детальніше
                      </Link>
                    </div>
                  </div>

                  {hasSiblings && (
                    <div className="mt-3 border-t border-[#EFECE3] pt-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedNetworks((prev) => ({
                            ...prev,
                            [group.groupKey]: !prev[group.groupKey],
                          }));
                        }}
                        className="cursor-pointer text-xs font-bold text-[#0F4C3A] hover:underline"
                      >
                        {isExpanded
                          ? 'Згорнути адреси мережі ↑'
                          : `Показати всі ${group.siblings.length} відділень з таким курсом ↓`}
                      </button>
                      {isExpanded && (
                        <ul className="mt-2 space-y-1.5">
                          {group.siblings.map((sib) => (
                            <li
                              key={sib.branch.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedBranchId(sib.branch.id);
                              }}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F6F5F0] px-3 py-2 text-xs hover:bg-[#EFECE3]"
                            >
                              <span className="font-medium text-[#0E1A16]">
                                {sib.branch.addressUk}
                                {sib.branch.districtNameUk
                                  ? ` (${sib.branch.districtNameUk})`
                                  : ''}
                              </span>
                              <Link
                                href={`/${sib.branch.citySlug}/branch/${sib.branch.slug}`}
                                onClick={(e) => e.stopPropagation()}
                                className="font-bold text-[#0F4C3A] hover:underline"
                              >
                                Сторінка каси →
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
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
          <div className="sticky top-28 h-[560px] lg:h-[calc(100vh-8.5rem)]">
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
