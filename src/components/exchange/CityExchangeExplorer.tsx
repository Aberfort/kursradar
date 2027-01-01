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
 BankBranchDTO,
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
 <div className="kr-card kr-shimmer flex h-[480px] w-full items-center justify-center rounded-2xl text-sm font-medium text-kr-muted">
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
 bankBranches?: BankBranchDTO[];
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
 bankBranches = [],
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
 const [customAlertTarget, setCustomAlertTarget] = useState('');

 useEffect(() => {
 setCustomAlertTarget('');
 }, [currency, operation]);
 const [sortMode, setSortMode] = useState<SortMode>('best');
 const [mobileTab, setMobileTab] = useState<MobileTab>('list');
 const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
 const [hoveredBranchId, setHoveredBranchId] = useState<number | null>(null);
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
 <div className="space-y-6">
 {/* Market benchmarks strip */}
 <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
 <div className="kr-card rounded-2xl border-kr-accent/35 bg-kr-accent-soft p-5 text-kr-text">
 <span className="text-xs font-semibold uppercase tracking-wider text-kr-accent">
 Середній готівковий {city.nameLocativeUk}
 </span>
 <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
 <span className="text-2xl font-bold text-kr-text">
 {avgBuy ? formatRate(avgBuy) : '—'}
 </span>
 <span className="text-sm text-kr-muted">/</span>
 <span className="text-2xl font-bold text-kr-accent">
 {avgSell ? formatRate(avgSell) : '—'} ₴
 </span>
 </div>
 </div>

 {currencyBenchmarks.slice(0, 3).map((bm) => (
 <div
 key={`${bm.providerKey}-${bm.currencyCode}`}
 className="kr-card rounded-2xl p-5"
 >
 <span className="text-xs font-semibold uppercase tracking-wider text-kr-muted">
 {bm.providerName}
 </span>
 <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
 {bm.providerKey === 'nbu' ? (
 <span className="text-2xl font-bold text-kr-text">
 {formatRate(bm.buyRate)} ₴
 </span>
 ) : (
 <>
 <span className="text-2xl font-bold text-kr-text">
 {formatRate(bm.buyRate)}
 </span>
 <span className="text-sm text-kr-muted">/</span>
 <span className="text-2xl font-bold text-kr-muted">
 {formatRate(bm.sellRate)} ₴
 </span>
 </>
 )}
 </div>
 </div>
 ))}
 </div>

 {/* Main Control & Filter Bar */}
 <div className="kr-card rounded-2xl p-4 sm:p-5">
 <div className="flex flex-col gap-3 lg:flex-row lg:flex-nowrap lg:items-center lg:justify-between lg:gap-2.5">
 {/* Currency Tabs */}
 <div className="flex flex-wrap items-center gap-1 lg:shrink-0 lg:flex-nowrap">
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
 className={`whitespace-nowrap rounded-xl px-2.5 py-2 font-mono text-xs font-bold transition xl:px-3 xl:text-sm ${
 active
 ? 'bg-kr-primary text-kr-primary-ink'
 : 'bg-kr-surface-muted text-kr-muted hover:text-kr-text'
 }`}
 >
 {c.symbol} {c.code}
 </Link>
 );
 })}
 </div>

 {/* Operation + Amount Calculator + Presets */}
 <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:justify-end">
 <div className="inline-flex shrink-0 rounded-xl bg-kr-surface-muted p-1">
 <button
 type="button"
 onClick={() => setOperation('buy')}
 className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition xl:px-3 xl:text-sm ${
 operation === 'buy'
 ? 'bg-kr-surface text-kr-text shadow-xs'
 : 'text-kr-muted hover:text-kr-text'
 }`}
 >
 Купити {currency}
 </button>
 <button
 type="button"
 onClick={() => setOperation('sell')}
 className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition xl:px-3 xl:text-sm ${
 operation === 'sell'
 ? 'bg-kr-surface text-kr-text shadow-xs'
 : 'text-kr-muted hover:text-kr-text'
 }`}
 >
 Продати {currency}
 </button>
 </div>

 <div className="relative flex shrink-0 items-center">
 <Calculator className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-kr-muted" />
 <input
 type="number"
 min={0}
 step="any"
 value={amountInput}
 onChange={(e) => setAmountInput(e.target.value)}
 placeholder="Сума"
 aria-label="Сума обміну"
 className="w-24 rounded-xl border border-kr-border bg-kr-bg py-2 pr-2.5 pl-8 font-mono text-sm font-bold tabular-nums text-kr-text outline-none transition focus:border-kr-accent focus:bg-kr-surface xl:w-28"
 />
 <span className="ml-1.5 font-mono text-xs font-bold text-kr-muted">
 {activeCurrencyMeta.code}
 </span>
 </div>

 <div className="hidden shrink-0 items-center gap-1 xl:flex">
 {PRESET_AMOUNTS.map((preset) => (
 <button
 key={preset}
 type="button"
 onClick={() => setAmountInput(String(preset))}
 className={`cursor-pointer rounded-lg px-2 py-1.5 font-mono text-xs font-semibold transition ${
 parsedAmount === preset
 ? 'bg-kr-primary text-kr-primary-ink'
 : 'bg-kr-surface-muted text-kr-muted hover:text-kr-text'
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
 className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition xl:px-3.5 xl:text-sm ${
 userLocation
 ? 'border border-kr-accent/40 bg-kr-accent-soft text-kr-accent'
 : 'bg-kr-primary text-kr-primary-ink hover:opacity-90'
 }`}
 >
 <LocateFixed className="h-3.5 w-3.5 xl:h-4 xl:w-4" />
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
 <div className="mt-4 flex items-center gap-2 rounded-xl bg-kr-accent-soft px-3.5 py-2 text-xs font-semibold text-kr-accent">
 <Sparkles className="h-4 w-4 shrink-0" />
 Для суми {parsedAmount} {currency} автоматично застосовано оптові курси, де
 вони доступні.
 </div>
 )}
 {geoError && (
 <p className="mt-3 text-xs font-semibold text-kr-danger">{geoError}</p>
 )}

 {/* Secondary filter chips & Sort */}
 <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-kr-border pt-4">
 <div className="flex flex-wrap items-center gap-2">
 <button
 type="button"
 onClick={() => setOpenOnly((v) => !v)}
 className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
 openOnly
 ? 'bg-kr-primary text-kr-primary-ink'
 : 'bg-kr-surface-muted text-kr-muted hover:text-kr-text'
 }`}
 >
 Відчинено зараз
 </button>
 <button
 type="button"
 onClick={() => setWholesaleOnly((v) => !v)}
 className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
 wholesaleOnly
 ? 'bg-kr-primary text-kr-primary-ink'
 : 'bg-kr-surface-muted text-kr-muted hover:text-kr-text'
 }`}
 >
 Є оптовий курс
 </button>
 <button
 type="button"
 onClick={() => setOldBillsOnly((v) => !v)}
 className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
 oldBillsOnly
 ? 'bg-kr-primary text-kr-primary-ink'
 : 'bg-kr-surface-muted text-kr-muted hover:text-kr-text'
 }`}
 >
 Старі купюри
 </button>
 <button
 type="button"
 onClick={() => setVerifiedOnly((v) => !v)}
 className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
 verifiedOnly
 ? 'bg-kr-primary text-kr-primary-ink'
 : 'bg-kr-surface-muted text-kr-muted hover:text-kr-text'
 }`}
 >
 Тільки верифіковані
 </button>
 {favoriteIds.length > 0 && (
 <button
 type="button"
 onClick={() => setFavoritesOnly((v) => !v)}
 className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
 favoritesOnly
 ? 'bg-amber-500 text-white'
 : 'bg-kr-surface-muted text-kr-text hover:bg-kr-surface-hover'
 }`}
 >
 <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
 Обрані ({favoriteIds.length})
 </button>
 )}
 </div>

 <div className="flex items-center gap-2">
 <ArrowDownUp className="h-4 w-4 text-kr-muted" />
 <select
 value={sortMode}
 onChange={(e) => setSortMode(e.target.value as SortMode)}
 aria-label="Сортування"
 className="rounded-xl border border-kr-border bg-kr-bg px-3.5 py-2 text-xs font-semibold text-kr-text outline-none focus:border-kr-accent"
 >
 <option value="best">Найвигідніший курс</option>
 <option value="nearest">Найближчі до мене</option>
 <option value="optimal">Оптимальні (курс + відстань)</option>
 </select>
 </div>
 </div>

 {/* Hyperlocal districts / metro links */}
 {districts.length > 0 && (
 <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-kr-border pt-4">
 <span className="mr-1 text-xs font-semibold text-kr-muted">
 Райони / метро:
 </span>
 <Link
 href={`/${city.slug}/${currency.toLowerCase()}`}
 className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
 !activeDistrictSlug
 ? 'bg-kr-accent-soft text-kr-accent'
 : 'bg-kr-surface-muted text-kr-muted hover:text-kr-text'
 }`}
 >
 Усе місто
 </Link>
 {districts
 .filter(
 (d) =>
 activeDistrictSlug === d.slug ||
 initialBranches.filter(
 (b) =>
 b.districtSlug === d.slug &&
 b.rates.some((r) => r.currencyCode === currency)
 ).length >= 3
 )
 .map((d) => (
 <Link
 key={d.slug}
 href={`/${city.slug}/${currency.toLowerCase()}/${d.slug}`}
 className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
 activeDistrictSlug === d.slug
 ? 'bg-kr-accent-soft text-kr-accent'
 : 'bg-kr-surface-muted text-kr-muted hover:text-kr-text'
 }`}
 >
 {d.nameUk}
 </Link>
 ))}
 </div>
 )}
 </div>

 {/* Telegram Rate Alert Banner — інтерактивний вибір цільового курсу */}
 {(() => {
 const defaultTargetNum = processed.bestRate
 ? Math.max(0.01, processed.bestRate + (operation === 'buy' ? -0.1 : 0.1))
 : 45.3;
 const parsedCustom = Number(customAlertTarget.replace(',', '.'));
 const targetNum =
 customAlertTarget.trim() !== '' && Number.isFinite(parsedCustom) && parsedCustom > 0
 ? parsedCustom
 : defaultTargetNum;
 const targetStr = targetNum.toFixed(2);
 const targetParam = targetStr.replace('.', '_');
 const alertCmd = `/alert ${city.slug} ${currency} ${operation} ${targetStr}`;
 const stepDeltas = operation === 'buy' ? [-0.1, -0.25, -0.5] : [0.1, 0.25, 0.5];

 return (
 <div className="kr-card flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4 text-sm text-kr-text">
 <div className="flex items-start gap-3">
 <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-kr-accent-soft text-kr-accent">
 <Bell className="h-4 w-4" />
 </span>
 <div>
 <span className="font-semibold text-kr-text">
 Сповістити в Telegram, коли {currency} {city.nameLocativeUk}{' '}
 {operation === 'buy' ? 'впаде до:' : 'виросте до:'}
 </span>
 <div className="mt-2 flex flex-wrap items-center gap-2">
 <div className="relative flex items-center">
 <input
 type="number"
 step="0.05"
 min="0.01"
 aria-label="Цільовий курс для сповіщення"
 value={customAlertTarget !== '' ? customAlertTarget : targetStr}
 onChange={(e) => setCustomAlertTarget(e.target.value)}
 className="w-24 rounded-lg border border-kr-border bg-kr-bg px-2.5 py-1.5 font-mono text-sm font-bold tabular-nums text-kr-text outline-none focus:border-kr-accent"
 />
 <span className="ml-1.5 font-mono text-xs text-kr-muted">₴</span>
 </div>
 {processed.bestRate &&
 stepDeltas.map((delta) => {
 const nextVal = Math.max(0.01, processed.bestRate! + delta).toFixed(2);
 return (
 <button
 key={delta}
 type="button"
 onClick={() => setCustomAlertTarget(nextVal)}
 className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition ${
 targetStr === nextVal
 ? 'border-kr-accent bg-kr-accent-soft text-kr-accent'
 : 'border-kr-border bg-kr-bg text-kr-muted hover:border-kr-accent hover:text-kr-text'
 }`}
 >
 {delta > 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2)}
 </button>
 );
 })}
 </div>
 </div>
 </div>
 <div className="flex flex-wrap items-center gap-2">
 <button
 type="button"
 onClick={async () => {
 try {
 await navigator.clipboard.writeText(alertCmd);
 setCopiedAlertCmd(true);
 setTimeout(() => setCopiedAlertCmd(false), 1800);
 } catch {
 // Ignore clipboard errors
 }
 }}
 className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-kr-border bg-kr-bg px-3.5 py-2 text-xs font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
 >
 {copiedAlertCmd ? (
 <>
 <Check className="h-3.5 w-3.5 text-kr-accent" />
 Скопійовано
 </>
 ) : (
 <>
 <Copy className="h-3.5 w-3.5" />
 Копіювати
 </>
 )}
 </button>
 <a
 href={`https://t.me/kursradar_ua_bot?start=alert_${city.slug}_${currency}_${operation}_${targetParam}`}
 target="_blank"
 rel="noopener noreferrer"
 className="inline-flex items-center rounded-xl bg-kr-primary px-4 py-2 text-xs font-semibold text-kr-primary-ink transition hover:opacity-90"
 >
 Сповістити при {targetStr} ₴ →
 </a>
 </div>
 </div>
 );
 })()}

 {/* «Обмінник проти ринку» у гривнях на суму користувача */}
 {marketComparison && (
 <div className="kr-card rounded-2xl p-5 text-kr-text sm:px-6">
 <div className="flex flex-wrap items-center justify-between gap-2 border-b border-kr-border pb-3.5">
 <div>
 <span className="text-xs font-semibold uppercase tracking-wider text-kr-accent">
 Обмінник проти ринку • {parsedAmount.toLocaleString('uk-UA')} {currency}
 </span>
 <p className="mt-1 text-base font-bold text-kr-text">
 {operation === 'buy' ? 'Найкраща ціна купівлі' : 'Найкраща ціна продажу'}:{' '}
 <span className="font-mono text-lg text-kr-accent tabular-nums">
 {formatUah(marketComparison.bestUah)} ₴
 </span>{' '}
 <span className="font-mono text-xs font-normal text-kr-muted">
 ({formatRate(marketComparison.top.effectiveRate)} ₴ •{' '}
 {marketComparison.top.branch.networkName}
 {marketComparison.top.qualifiesWholesale ? ' • Опт' : ''})
 </span>
 </p>
 </div>
 </div>

 <div className="mt-4 grid gap-3 sm:grid-cols-3">
 {[marketComparison.privat, marketComparison.mono, marketComparison.nbu]
 .filter((x): x is NonNullable<typeof x> => Boolean(x))
 .map((row) => (
 <div
 key={row.label}
 className="flex items-center justify-between rounded-xl border border-kr-border bg-kr-bg px-4 py-3 text-sm"
 >
 <div>
 <span className="block font-semibold text-kr-text">{row.label}</span>
 <span className="font-mono text-xs text-kr-muted tabular-nums">
 {formatRate(row.rate)} ₴
 </span>
 </div>
 <div className="text-right">
 <span className="block font-mono text-base font-bold text-kr-text tabular-nums">
 {formatUah(row.uah)} ₴
 </span>
 {row.label !== 'НБУ' && Math.abs(row.diff) >= 5 && (
 <span
 className={`text-xs font-semibold ${
 row.diff > 0 ? 'text-kr-accent' : 'text-kr-danger'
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
 <div className="flex rounded-2xl border border-kr-border bg-kr-surface-muted p-1.5 lg:hidden">
 <button
 type="button"
 onClick={() => setMobileTab('list')}
 className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
 mobileTab === 'list'
 ? 'bg-kr-surface text-kr-text shadow-xs'
 : 'text-kr-muted'
 }`}
 >
 <List className="h-4 w-4" />
 Список ({processed.enriched.length})
 </button>
 <button
 type="button"
 onClick={() => setMobileTab('map')}
 className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
 mobileTab === 'map'
 ? 'bg-kr-surface text-kr-text shadow-xs'
 : 'text-kr-muted'
 }`}
 >
 <MapIcon className="h-4 w-4" />
 Карта
 </button>
 </div>

 {/* Main Split View: Branch List + Sticky Interactive Map */}
 <div className="grid gap-6 lg:grid-cols-12">
 {/* Branch List */}
 <div
 className={`space-y-4 lg:col-span-7 ${
 mobileTab === 'map' ? 'hidden lg:block' : 'block'
 }`}
 >
 {processed.enriched.length === 0 ? (
 <div className="kr-card rounded-2xl border-dashed p-10 text-center">
 <p className="text-base font-semibold text-kr-text">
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
 className="mt-4 cursor-pointer rounded-xl bg-kr-primary px-5 py-2.5 text-sm font-semibold text-kr-primary-ink"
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
 onMouseEnter={() => setHoveredBranchId(branch.id)}
 onMouseLeave={() =>
 setHoveredBranchId((curr) => (curr === branch.id ? null : curr))
 }
 className={`kr-card-interactive cursor-pointer rounded-2xl p-5 ${
 isSelected
 ? 'border-kr-accent ring-2 ring-kr-accent/30'
 : idx === 0
 ? 'border-kr-accent/45'
 : ''
 }`}
 >
 <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
 <div className="min-w-0 flex-1">
 <div className="flex flex-wrap items-center gap-2">
 {idx === 0 && (
 <span className="rounded-full bg-kr-accent-soft px-2.5 py-0.5 text-xs font-bold text-kr-accent">
 Найвигідніше
 </span>
 )}
 <div className="truncate text-lg font-bold text-kr-text">
 {branch.networkName}
 </div>
 {hasSiblings && (
 <span className="rounded-full bg-kr-surface-muted px-2.5 py-0.5 text-xs font-semibold text-kr-text">
 {group.siblings.length} точок
 </span>
 )}
 {branch.isVerified && (
 <BadgeCheck
 className="h-4 w-4 shrink-0 text-kr-accent"
 aria-label="Верифіковано"
 />
 )}
 {branch.isPinned && (
 <span
 title="Партнерське розміщення: пріоритет у списку"
 className="rounded-full border border-kr-border bg-kr-bg px-2 py-0.5 text-[11px] font-semibold text-kr-muted"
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
 className={`cursor-pointer rounded-lg p-1 transition ${
 isFavorite
 ? 'text-amber-500'
 : 'text-kr-muted hover:text-amber-500'
 }`}
 >
 <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
 </button>
 </div>

 <div className="mt-1.5 flex items-center gap-1.5 text-sm text-kr-muted">
 <MapPin className="h-4 w-4 shrink-0 text-kr-muted" />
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
 className="cursor-pointer rounded-md p-1 text-kr-muted hover:bg-kr-surface-muted hover:text-kr-text"
 >
 {copiedBranchId === branch.id ? (
 <Check className="h-3.5 w-3.5 text-kr-accent" />
 ) : (
 <Copy className="h-3.5 w-3.5" />
 )}
 </button>
 </div>
 {branch.landmarkUk && (
 <p className="mt-1 text-xs text-kr-muted">{branch.landmarkUk}</p>
 )}
 </div>

 {/* Large Fintech Rate Boxes */}
 <div className="shrink-0 sm:text-right">
 <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-end">
 <div
 className={`rounded-xl px-3.5 py-2 ${
 operation === 'sell'
 ? 'border border-kr-accent/35 bg-kr-accent-soft'
 : 'bg-kr-surface-muted/80'
 }`}
 >
 <span className="block text-[11px] font-medium text-kr-muted">
 Купівля
 </span>
 <span
 className={`font-mono text-xl font-bold tabular-nums ${
 operation === 'sell' ? 'text-kr-accent' : 'text-kr-text'
 }`}
 >
 {formatRate(item.effectiveBuy)}
 </span>
 </div>
 <div
 className={`rounded-xl px-3.5 py-2 ${
 operation === 'buy'
 ? 'border border-kr-accent/35 bg-kr-accent-soft'
 : 'bg-kr-surface-muted/80'
 }`}
 >
 <span className="block text-[11px] font-medium text-kr-muted">
 Продаж
 </span>
 <span
 className={`font-mono text-xl font-bold tabular-nums ${
 operation === 'buy' ? 'text-kr-accent' : 'text-kr-text'
 }`}
 >
 {formatRate(item.effectiveSell)}
 </span>
 </div>
 </div>
 <div className="mt-1.5 flex items-center gap-2 sm:justify-end">
 <span className="font-mono text-xs text-kr-muted">
 спред {item.spread.toFixed(2)} ₴
 </span>
 {qualifiesWholesale && (
 <span className="rounded-full bg-kr-accent-soft px-2 py-0.5 font-mono text-[11px] font-bold text-kr-accent">
 ОПТ ≥{rate.wholesaleMinAmount}
 </span>
 )}
 </div>
 </div>
 </div>

 {/* Live calculation & savings strip */}
 {item.totalUah != null && (
 <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-kr-bg px-4 py-2.5 text-sm">
 <span className="text-kr-muted">
 {operation === 'buy'
 ? `До сплати за ${parsedAmount} ${currency}:`
 : `Отримаєте за ${parsedAmount} ${currency}:`}
 </span>
 <div className="flex items-center gap-2.5">
 {savingsVsBank != null && (
 <span className="inline-flex items-center gap-1 rounded-full bg-kr-accent-soft px-2.5 py-0.5 font-mono text-xs font-bold text-kr-accent">
 <TrendingDown className="h-3.5 w-3.5" />+{savingsVsBank} ₴ vs банк
 </span>
 )}
 <span className="font-mono text-base font-bold tabular-nums text-kr-text">
 {formatUah(item.totalUah)} ₴
 </span>
 </div>
 </div>
 )}

 {/* Meta badges */}
 <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
 <span
 className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold ${
 openInfo.isOpen
 ? 'bg-kr-accent-soft text-kr-accent'
 : 'bg-kr-danger/10 text-kr-danger'
 }`}
 >
 <Clock className="h-3.5 w-3.5" />
 {openInfo.isOpen ? openInfo.todayHours : 'Зачинено'}
 </span>

 <span
 className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium ${
 freshness.tier === 'fresh'
 ? 'bg-kr-accent-soft text-kr-accent'
 : freshness.tier === 'normal'
 ? 'bg-kr-surface-muted text-kr-muted'
 : 'bg-kr-danger/10 text-kr-danger'
 }`}
 >
 {freshness.label}
 </span>

 <span className="inline-flex items-center gap-1 rounded-full bg-kr-surface-muted px-3 py-1 font-medium text-kr-muted">
 <ShieldCheck className="h-3.5 w-3.5 text-kr-accent" />
 Актуальність {branch.trustScore}%
 </span>

 {distLabel && (
 <span className="inline-flex items-center gap-1 rounded-full border border-kr-border bg-kr-bg px-3 py-1 font-mono font-semibold text-kr-text">
 📍 {distLabel}
 </span>
 )}

 {branch.features.generator && (
 <span className="inline-flex items-center gap-1 rounded-full bg-kr-surface-muted px-3 py-1 font-semibold text-kr-text">
 <Zap className="h-3.5 w-3.5 text-amber-500" />
 Генератор
 </span>
 )}

 {branch.features.old_bills && (
 <span className="inline-flex items-center rounded-full bg-kr-surface-muted px-3 py-1 font-medium text-kr-muted">
 Старі купюри
 </span>
 )}

 {mounted && Date.now() - Date.parse(rate.updatedAt) > 24 * 3600 * 1000 && (
 <span className="inline-flex items-center rounded-full bg-kr-danger/10 px-3 py-1 font-bold text-kr-danger">
 Дані &gt; 24 год — уточніть в касі
 </span>
 )}
 </div>

 {/* Actions */}
 <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-kr-border pt-3.5">
 <div className="flex items-center gap-2">
 {branch.phone && (
 <a
 href={`tel:${branch.phone.replace(/[^\d+]/g, '')}`}
 onClick={(e) => {
 e.stopPropagation();
 trackBranchEvent(branch.id, 'reveal_phone', branch.citySlug);
 }}
 className="inline-flex items-center gap-1.5 rounded-xl border border-kr-border bg-kr-bg px-3 py-2 font-mono text-xs font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
 >
 <Phone className="h-3.5 w-3.5 text-kr-accent" />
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
 className="inline-flex items-center gap-1.5 rounded-xl bg-kr-primary px-4 py-2 text-xs font-semibold text-kr-primary-ink transition hover:opacity-90"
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
 className="inline-flex items-center rounded-xl border border-kr-border bg-kr-surface px-3.5 py-2 text-xs font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
 >
 Детальніше
 </Link>
 </div>
 </div>

 {hasSiblings && (
 <div className="mt-3.5 border-t border-kr-border pt-3">
 <button
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 setExpandedNetworks((prev) => ({
 ...prev,
 [group.groupKey]: !prev[group.groupKey],
 }));
 }}
 className="cursor-pointer text-xs font-semibold text-kr-accent hover:underline"
 >
 {isExpanded
 ? 'Згорнути адреси мережі ↑'
 : `Показати всі ${group.siblings.length} відділень з таким курсом ↓`}
 </button>
 <ul className={isExpanded ? 'mt-2.5 space-y-2' : 'hidden'}>
 {group.siblings.map((sib) => (
 <li
 key={sib.branch.id}
 onClick={(e) => {
 e.stopPropagation();
 setSelectedBranchId(sib.branch.id);
 }}
 className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-kr-bg px-3.5 py-2.5 text-xs hover:bg-kr-surface-hover"
 >
 <span className="font-medium text-kr-text">
 {sib.branch.addressUk}
 {sib.branch.districtNameUk
 ? ` (${sib.branch.districtNameUk})`
 : ''}
 </span>
 <Link
 href={`/${sib.branch.citySlug}/branch/${sib.branch.slug}`}
 onClick={(e) => e.stopPropagation()}
 className="font-semibold text-kr-accent hover:underline"
 >
 Сторінка каси →
 </Link>
 </li>
 ))}
 </ul>
 </div>
 )}
 </article>
 );
 })
 )}
 </div>

 {/* Sticky Interactive Map */}
 <div
 className={`lg:col-span-5 ${
 mobileTab === 'list' ? 'hidden lg:block' : 'block'
 }`}
 >
 <div className="sticky top-20 h-[560px] lg:h-[calc(100vh-6.5rem)]">
 <ExchangeMap
 centerLat={city.centerLat}
 centerLng={city.centerLng}
 zoom={city.defaultZoom}
 items={mapItems}
 currencyCode={currency}
 operation={operation}
 selectedBranchId={selectedBranchId}
 hoveredBranchId={hoveredBranchId}
 onSelectBranch={setSelectedBranchId}
 userLocation={userLocation}
 bankBranches={bankBranches}
 benchmarks={benchmarks}
 />
 </div>
 </div>
 </div>
 </div>
 );
}
