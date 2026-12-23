import { and, desc, eq, gt, gte, inArray, sql } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { getDb } from '@/db';
import {
  analyticsEvents,
  bankBranches,
  benchmarkRates,
  bookings,
  branches,
  cities,
  currencies,
  currentRates,
  districts,
  networks,
  rateAlerts,
  rateHistory,
  rateReports,
  syncLogs,
  type BranchFeatures,
  type WorkingHoursSchedule,
} from '@/db/schema';
import {
  SEED_BENCHMARKS,
  SEED_BRANCHES,
  SEED_CITIES,
  SEED_CURRENCIES,
  SEED_DISTRICTS,
  SEED_NETWORKS,
  type CurrencyCode,
} from '@/db/seed-data';
import { calculateMedian, detectRateAnomaly } from '@/lib/anomaly-detector';
import { calculateDistanceMeters } from '@/lib/geo';
import { computeTrustScore } from '@/lib/trust-score';

/**
 * Відсіює очевидні телефони-заглушки (наприклад, +38 (066) 000-00-01),
 * щоб вони ніколи не виводилися як tel:-посилання або в JSON-LD.
 */
function sanitizeBranchPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, '');
  if (/(000000|000001|1234567)/.test(digits)) return null;
  return trimmed;
}

export interface CityDTO {
  id: number;
  slug: string;
  nameUk: string;
  nameLocativeUk: string;
  centerLat: number;
  centerLng: number;
  defaultZoom: number;
  population: number;
  branchCount: number;
}

export interface DistrictDTO {
  id: number;
  citySlug: string;
  slug: string;
  nameUk: string;
  type: 'district' | 'metro';
  lat: number;
  lng: number;
}

export interface CurrencyDTO {
  code: CurrencyCode;
  nameUk: string;
  nameGenitiveUk: string;
  symbol: string;
}

export interface RateDTO {
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
  wholesaleBuyRate: number | null;
  wholesaleSellRate: number | null;
  wholesaleMinAmount: number;
  source: string;
  isQuarantined: boolean;
  updatedAt: string;
  rateChangedAt?: string;
}

export interface BranchWithRatesDTO {
  id: number;
  slug: string;
  citySlug: string;
  cityNameUk: string;
  districtSlug: string | null;
  districtNameUk: string | null;
  networkName: string;
  networkSlug: string;
  legalEntity: string | null;
  nbuLicense: string | null;
  nbuRegistryVerified?: boolean;
  nbuRegistryCheckedAt?: string | null;
  addressUk: string;
  landmarkUk: string | null;
  externalDeskId: number | null;
  lat: number;
  lng: number;
  phone: string | null;
  workingHours: WorkingHoursSchedule;
  features: BranchFeatures;
  trustScore: number;
  isVerified: boolean;
  isPinned: boolean;
  isPartner?: boolean;
  distanceMeters: number | null;
  rates: RateDTO[];
}

export interface BenchmarkDTO {
  providerKey: string;
  providerName: string;
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
  updatedAt: string;
}

export interface ReportDTO {
  id: number;
  branchId: number;
  branchTitle: string;
  citySlug: string;
  currencyCode: string;
  reportType: string;
  comment: string | null;
  status: string;
  createdAt: string;
}

export interface SyncLogDTO {
  id: number;
  adapterKey: string;
  status: string;
  updatedCount: number;
  quarantinedCount: number;
  message: string | null;
  executedAt: string;
}

export interface QuarantinedRateDTO {
  id: number;
  branchId: number;
  branchTitle: string;
  citySlug: string;
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
  source: string;
  updatedAt: string;
}

export interface NetworkOptionDTO {
  id: number;
  slug: string;
  name: string;
  nbuLicense: string | null;
}

export type AnalyticsEventType = 'open_route' | 'reveal_phone' | 'view_branch';

export interface BranchAnalyticsDTO {
  branchId: number;
  branchTitle: string;
  citySlug: string;
  openRouteCount: number;
  revealPhoneCount: number;
  viewBranchCount: number;
  totalLeads: number;
}

export interface AnalyticsSummaryDTO {
  days: number;
  totalRoutes: number;
  totalPhones: number;
  totalViews: number;
  byBranch: BranchAnalyticsDTO[];
}

export interface RateAlertDTO {
  id: number;
  chatId: string;
  citySlug: string;
  currencyCode: CurrencyCode;
  operation: 'buy' | 'sell';
  targetRate: number;
  isActive: boolean;
  lastTriggeredAt: string | null;
  createdAt: string;
}

export interface TriggeredAlertDTO {
  alertId: number;
  chatId: string;
  citySlug: string;
  cityNameUk: string;
  currencyCode: CurrencyCode;
  operation: 'buy' | 'sell';
  targetRate: number;
  bestRate: number;
  bestBranchName: string;
  bestBranchAddress: string;
  bestBranchSlug: string;
}

// =========================================================================
// In-memory store (zero-config fallback when DATABASE_URL is not configured)
// =========================================================================

interface MemoryStore {
  branches: BranchWithRatesDTO[];
  benchmarks: BenchmarkDTO[];
  reports: ReportDTO[];
  syncLogs: SyncLogDTO[];
  analytics: Array<{
    branchId: number;
    eventType: AnalyticsEventType;
    citySlug: string;
    createdAt: string;
  }>;
  alerts: RateAlertDTO[];
  nextReportId: number;
  nextSyncLogId: number;
  nextAlertId: number;
}

const globalForStore = globalThis as unknown as { __kursRadarStore?: MemoryStore };

function getMemoryStore(): MemoryStore {
  if (!globalForStore.__kursRadarStore) {
    const now = Date.now();
    const networkMap = new Map(SEED_NETWORKS.map((n) => [n.id, n]));
    const cityMap = new Map(SEED_CITIES.map((c) => [c.slug, c]));
    const districtMap = new Map(
      SEED_DISTRICTS.map((d) => [`${d.citySlug}:${d.slug}`, d])
    );

    const branchList: BranchWithRatesDTO[] = SEED_BRANCHES.map((b) => {
      const net = networkMap.get(b.networkId)!;
      const city = cityMap.get(b.citySlug)!;
      const dist = districtMap.get(`${b.citySlug}:${b.districtSlug}`);

      return {
        id: b.id,
        slug: b.slug,
        citySlug: b.citySlug,
        cityNameUk: city.nameUk,
        districtSlug: dist?.slug ?? null,
        districtNameUk: dist?.nameUk ?? null,
        networkName: net.name,
        networkSlug: net.slug,
        legalEntity: net.legalEntity,
        nbuLicense: net.nbuLicense,
        addressUk: b.addressUk,
        landmarkUk: b.landmarkUk,
        externalDeskId: b.externalDeskId ?? null,
        lat: b.lat,
        lng: b.lng,
        phone: sanitizeBranchPhone(b.phone),
        workingHours: b.workingHours,
        features: b.features,
        trustScore: b.trustScore,
        isVerified: b.isVerified,
        isPinned: b.isPinned,
        distanceMeters: null,
        rates: b.rates.map((r) => ({
          currencyCode: r.currencyCode,
          buyRate: r.buyRate,
          sellRate: r.sellRate,
          wholesaleBuyRate: r.wholesaleBuyRate ?? null,
          wholesaleSellRate: r.wholesaleSellRate ?? null,
          wholesaleMinAmount: r.wholesaleMinAmount ?? 1000,
          source: r.source,
          isQuarantined: false,
          updatedAt: new Date(now - r.minutesAgo * 60_000).toISOString(),
        })),
      };
    });

    const benchmarkList: BenchmarkDTO[] = SEED_BENCHMARKS.map((bm) => ({
      ...bm,
      updatedAt: new Date(now - 15 * 60_000).toISOString(),
    }));

    globalForStore.__kursRadarStore = {
      branches: branchList,
      benchmarks: benchmarkList,
      reports: [
        {
          id: 1,
          branchId: 108,
          branchTitle: 'Garant Money — вул. Вʼячеслава Чорновола, 37/1',
          citySlug: 'kyiv',
          currencyCode: 'USD',
          reportType: 'mismatch',
          comment: 'На касі продаж 45.70 замість 45.60',
          status: 'new',
          createdAt: new Date(now - 42 * 60_000).toISOString(),
        },
      ],
      syncLogs: [
        {
          id: 1,
          adapterKey: 'nbu_official',
          status: 'success',
          updatedCount: 5,
          quarantinedCount: 0,
          message: 'Початкові пілотні курси завантажено',
          executedAt: new Date(now - 15 * 60_000).toISOString(),
        },
      ],
      analytics: [],
      alerts: [],
      nextReportId: 2,
      nextSyncLogId: 2,
      nextAlertId: 1,
    };
  }

  return globalForStore.__kursRadarStore;
}

// =========================================================================
// Public Read Queries
// =========================================================================

export async function getCurrencies(): Promise<CurrencyDTO[]> {
  const db = getDb();
  if (!db) {
    return SEED_CURRENCIES.map((c) => ({
      code: c.code,
      nameUk: c.nameUk,
      nameGenitiveUk: c.nameGenitiveUk,
      symbol: c.symbol,
    }));
  }

  const rows = await db
    .select()
    .from(currencies)
    .orderBy(currencies.sortOrder);

  return rows.map((r) => ({
    code: r.code as CurrencyCode,
    nameUk: r.nameUk,
    nameGenitiveUk: r.nameGenitiveUk,
    symbol: r.symbol,
  }));
}

export async function getCities(): Promise<CityDTO[]> {
  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    return SEED_CITIES.map((c) => ({
      id: c.id,
      slug: c.slug,
      nameUk: c.nameUk,
      nameLocativeUk: c.nameLocativeUk,
      centerLat: c.centerLat,
      centerLng: c.centerLng,
      defaultZoom: c.defaultZoom,
      population: c.population,
      branchCount: store.branches.filter((b) => b.citySlug === c.slug).length,
    }));
  }

  const rows = await db
    .select({
      id: cities.id,
      slug: cities.slug,
      nameUk: cities.nameUk,
      nameLocativeUk: cities.nameLocativeUk,
      centerLat: cities.centerLat,
      centerLng: cities.centerLng,
      defaultZoom: cities.defaultZoom,
      population: cities.population,
      branchCount: sql<number>`count(${branches.id})::int`,
    })
    .from(cities)
    .leftJoin(branches, and(eq(branches.cityId, cities.id), eq(branches.isActive, true)))
    .where(eq(cities.isActive, true))
    .groupBy(cities.id)
    .orderBy(desc(cities.population));

  return rows;
}

export async function getCityBySlug(slug: string): Promise<CityDTO | null> {
  const all = await getCities();
  return all.find((c) => c.slug === slug.toLowerCase()) ?? null;
}

export async function getDistrictsByCity(citySlug: string): Promise<DistrictDTO[]> {
  const db = getDb();
  if (!db) {
    return SEED_DISTRICTS.filter((d) => d.citySlug === citySlug.toLowerCase());
  }

  const rows = await db
    .select({
      id: districts.id,
      citySlug: cities.slug,
      slug: districts.slug,
      nameUk: districts.nameUk,
      type: districts.type,
      lat: districts.lat,
      lng: districts.lng,
    })
    .from(districts)
    .innerJoin(cities, eq(cities.id, districts.cityId))
    .where(eq(cities.slug, citySlug.toLowerCase()));

  return rows.map((r) => ({
    ...r,
    type: r.type === 'metro' ? 'metro' : 'district',
  }));
}

export async function getBenchmarks(currencyCode?: CurrencyCode): Promise<BenchmarkDTO[]> {
  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    return currencyCode
      ? store.benchmarks.filter((b) => b.currencyCode === currencyCode)
      : store.benchmarks;
  }

  const query = currencyCode
    ? db
        .select()
        .from(benchmarkRates)
        .where(eq(benchmarkRates.currencyCode, currencyCode))
    : db.select().from(benchmarkRates);

  const rows = await query;
  return rows.map((r) => ({
    providerKey: r.providerKey,
    providerName: r.providerName,
    currencyCode: r.currencyCode as CurrencyCode,
    buyRate: Number(r.buyRate),
    sellRate: Number(r.sellRate),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function getBranchesForCity(params: {
  citySlug: string;
  districtSlug?: string;
  userLat?: number | null;
  userLng?: number | null;
  maxRadiusMeters?: number | null;
}): Promise<BranchWithRatesDTO[]> {
  const citySlug = params.citySlug.toLowerCase();
  const districtSlug = params.districtSlug?.toLowerCase();
  const db = getDb();

  if (!db) {
    const store = getMemoryStore();
    let list = store.branches.filter((b) => b.citySlug === citySlug);
    if (districtSlug) {
      list = list.filter((b) => b.districtSlug === districtSlug);
    }

    return list
      .map((b) => {
        const distanceMeters =
          params.userLat != null && params.userLng != null
            ? calculateDistanceMeters(params.userLat, params.userLng, b.lat, b.lng)
            : null;
        return { ...b, distanceMeters };
      })
      .filter((b) =>
        params.maxRadiusMeters && b.distanceMeters != null
          ? b.distanceMeters <= params.maxRadiusMeters
          : true
      );
  }

  const hasGeo = params.userLat != null && params.userLng != null;
  const distanceSql = hasGeo
    ? sql<number>`ROUND(ST_Distance(${branches.location}::geography, ST_SetSRID(ST_MakePoint(${params.userLng}, ${params.userLat}), 4326)::geography))::int`
    : sql<number | null>`NULL`;

  const conditions = [eq(cities.slug, citySlug), eq(branches.isActive, true)];
  if (districtSlug) {
    conditions.push(eq(districts.slug, districtSlug));
  }
  if (hasGeo && params.maxRadiusMeters) {
    conditions.push(
      sql`ST_DWithin(${branches.location}::geography, ST_SetSRID(ST_MakePoint(${params.userLng}, ${params.userLat}), 4326)::geography, ${params.maxRadiusMeters})`
    );
  }

  const branchRows = await db
    .select({
      id: branches.id,
      slug: branches.slug,
      citySlug: cities.slug,
      cityNameUk: cities.nameUk,
      districtSlug: districts.slug,
      districtNameUk: districts.nameUk,
      networkName: networks.name,
      networkSlug: networks.slug,
      legalEntity: networks.legalEntity,
      nbuLicense: networks.nbuLicense,
      nbuRegistryVerified: networks.nbuRegistryVerified,
      nbuRegistryCheckedAt: networks.nbuRegistryCheckedAt,
      addressUk: branches.addressUk,
      landmarkUk: branches.landmarkUk,
      externalDeskId: branches.externalDeskId,
      lat: branches.lat,
      lng: branches.lng,
      phone: branches.phone,
      workingHours: branches.workingHours,
      features: branches.features,
      trustScore: branches.trustScore,
      isVerified: branches.isVerified,
      isPartner: networks.isPartner,
      isPinned: sql<boolean>`(${branches.isPinned} OR (${networks.partnerTier} = 'pro' AND (${networks.planUntil} IS NULL OR ${networks.planUntil} > now())))`,
      distanceMeters: distanceSql,
    })
    .from(branches)
    .innerJoin(cities, eq(cities.id, branches.cityId))
    .innerJoin(networks, eq(networks.id, branches.networkId))
    .leftJoin(districts, eq(districts.id, branches.districtId))
    .where(and(...conditions));

  if (branchRows.length === 0) return [];

  const branchIds = branchRows.map((b) => b.id);
  const rateRows = await db
    .select()
    .from(currentRates)
    .where(
      and(
        eq(currentRates.isQuarantined, false),
        inArray(currentRates.branchId, branchIds)
      )
    );

  const ratesByBranch = new Map<number, RateDTO[]>();
  for (const r of rateRows) {
    const arr = ratesByBranch.get(r.branchId) ?? [];
    arr.push({
      currencyCode: r.currencyCode as CurrencyCode,
      buyRate: Number(r.buyRate),
      sellRate: Number(r.sellRate),
      wholesaleBuyRate: r.wholesaleBuyRate ? Number(r.wholesaleBuyRate) : null,
      wholesaleSellRate: r.wholesaleSellRate ? Number(r.wholesaleSellRate) : null,
      wholesaleMinAmount: r.wholesaleMinAmount ?? 1000,
      source: r.source,
      isQuarantined: r.isQuarantined,
      updatedAt: r.updatedAt.toISOString(),
      rateChangedAt: r.rateChangedAt?.toISOString() ?? r.updatedAt.toISOString(),
    });
    ratesByBranch.set(r.branchId, arr);
  }

  return branchRows.map((b) => ({
    ...b,
    phone: sanitizeBranchPhone(b.phone),
    nbuRegistryCheckedAt: b.nbuRegistryCheckedAt
      ? b.nbuRegistryCheckedAt.toISOString()
      : null,
    rates: ratesByBranch.get(b.id) ?? [],
  }));
}

export async function getAllActiveBranchesWithRates(): Promise<BranchWithRatesDTO[]> {
  const db = getDb();
  if (!db) {
    return getMemoryStore().branches.map((b) => ({
      ...b,
      rates: b.rates.filter((r) => !r.isQuarantined),
    }));
  }

  const [branchRows, rateRows] = await Promise.all([
    db
      .select({
        id: branches.id,
        slug: branches.slug,
        citySlug: cities.slug,
        cityNameUk: cities.nameUk,
        districtSlug: districts.slug,
        districtNameUk: districts.nameUk,
        networkName: networks.name,
        networkSlug: networks.slug,
        legalEntity: networks.legalEntity,
        nbuLicense: networks.nbuLicense,
        nbuRegistryVerified: networks.nbuRegistryVerified,
        nbuRegistryCheckedAt: networks.nbuRegistryCheckedAt,
        addressUk: branches.addressUk,
        landmarkUk: branches.landmarkUk,
        externalDeskId: branches.externalDeskId,
        lat: branches.lat,
        lng: branches.lng,
        phone: branches.phone,
        workingHours: branches.workingHours,
        features: branches.features,
        trustScore: branches.trustScore,
        isVerified: branches.isVerified,
        isPartner: networks.isPartner,
        isPinned: sql<boolean>`(${branches.isPinned} OR (${networks.partnerTier} = 'pro' AND (${networks.planUntil} IS NULL OR ${networks.planUntil} > now())))`,
      })
      .from(branches)
      .innerJoin(cities, eq(cities.id, branches.cityId))
      .innerJoin(networks, eq(networks.id, branches.networkId))
      .leftJoin(districts, eq(districts.id, branches.districtId))
      .where(eq(branches.isActive, true)),
    db.select().from(currentRates).where(eq(currentRates.isQuarantined, false)),
  ]);

  if (branchRows.length === 0) return [];

  const ratesByBranch = new Map<number, RateDTO[]>();
  for (const r of rateRows) {
    const arr = ratesByBranch.get(r.branchId) ?? [];
    arr.push({
      currencyCode: r.currencyCode as CurrencyCode,
      buyRate: Number(r.buyRate),
      sellRate: Number(r.sellRate),
      wholesaleBuyRate: r.wholesaleBuyRate ? Number(r.wholesaleBuyRate) : null,
      wholesaleSellRate: r.wholesaleSellRate ? Number(r.wholesaleSellRate) : null,
      wholesaleMinAmount: r.wholesaleMinAmount ?? 1000,
      source: r.source,
      isQuarantined: r.isQuarantined,
      updatedAt: r.updatedAt.toISOString(),
      rateChangedAt: r.rateChangedAt?.toISOString() ?? r.updatedAt.toISOString(),
    });
    ratesByBranch.set(r.branchId, arr);
  }

  return branchRows.map((b) => ({
    ...b,
    distanceMeters: null,
    phone: sanitizeBranchPhone(b.phone),
    nbuRegistryCheckedAt: b.nbuRegistryCheckedAt
      ? b.nbuRegistryCheckedAt.toISOString()
      : null,
    rates: ratesByBranch.get(b.id) ?? [],
  }));
}

export async function getBankBranchesCount(): Promise<number> {
  const db = getDb();
  if (!db) return 0;
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(bankBranches);
  return row?.count ?? 0;
}

export async function getBranchBySlug(slug: string): Promise<BranchWithRatesDTO | null> {
  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    return store.branches.find((b) => b.slug === slug) ?? null;
  }

  const rows = await db
    .select({
      id: branches.id,
      slug: branches.slug,
      citySlug: cities.slug,
      cityNameUk: cities.nameUk,
      districtSlug: districts.slug,
      districtNameUk: districts.nameUk,
      networkName: networks.name,
      networkSlug: networks.slug,
      legalEntity: networks.legalEntity,
      nbuLicense: networks.nbuLicense,
      nbuRegistryVerified: networks.nbuRegistryVerified,
      nbuRegistryCheckedAt: networks.nbuRegistryCheckedAt,
      addressUk: branches.addressUk,
      landmarkUk: branches.landmarkUk,
      externalDeskId: branches.externalDeskId,
      lat: branches.lat,
      lng: branches.lng,
      phone: branches.phone,
      workingHours: branches.workingHours,
      features: branches.features,
      trustScore: branches.trustScore,
      isVerified: branches.isVerified,
      isPartner: networks.isPartner,
      isPinned: sql<boolean>`(${branches.isPinned} OR (${networks.partnerTier} = 'pro' AND (${networks.planUntil} IS NULL OR ${networks.planUntil} > now())))`,
    })
    .from(branches)
    .innerJoin(cities, eq(cities.id, branches.cityId))
    .innerJoin(networks, eq(networks.id, branches.networkId))
    .leftJoin(districts, eq(districts.id, branches.districtId))
    .where(eq(branches.slug, slug))
    .limit(1);

  if (rows.length === 0) return null;
  const branch = rows[0];

  const rateRows = await db
    .select()
    .from(currentRates)
    .where(and(eq(currentRates.branchId, branch.id), eq(currentRates.isQuarantined, false)));

  return {
    ...branch,
    phone: sanitizeBranchPhone(branch.phone),
    nbuRegistryCheckedAt: branch.nbuRegistryCheckedAt
      ? branch.nbuRegistryCheckedAt.toISOString()
      : null,
    distanceMeters: null,
    rates: rateRows.map((r) => ({
      currencyCode: r.currencyCode as CurrencyCode,
      buyRate: Number(r.buyRate),
      sellRate: Number(r.sellRate),
      wholesaleBuyRate: r.wholesaleBuyRate ? Number(r.wholesaleBuyRate) : null,
      wholesaleSellRate: r.wholesaleSellRate ? Number(r.wholesaleSellRate) : null,
      wholesaleMinAmount: r.wholesaleMinAmount ?? 1000,
      source: r.source,
      isQuarantined: r.isQuarantined,
      updatedAt: r.updatedAt.toISOString(),
    })),
  };
}

// =========================================================================
// Mutations (Reports, Rate Updates, Benchmarks, Admin)
// =========================================================================

export async function submitRateReport(input: {
  branchId: number;
  currencyCode: string;
  reportType: 'mismatch' | 'closed' | 'no_cash' | 'confirmed';
  comment?: string;
  ipHash: string;
}): Promise<{ id: number; newTrustScore: number; branchTitle: string }> {
  const db = getDb();

  if (!db) {
    const store = getMemoryStore();
    const branch = store.branches.find((b) => b.id === input.branchId);
    if (!branch) {
      throw new Error('Відділення не знайдено');
    }

    const branchTitle = `${branch.networkName} — ${branch.addressUk}`;
    const report: ReportDTO = {
      id: store.nextReportId++,
      branchId: input.branchId,
      branchTitle,
      citySlug: branch.citySlug,
      currencyCode: input.currencyCode,
      reportType: input.reportType,
      comment: input.comment ?? null,
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    store.reports.unshift(report);

    const recentMismatches = store.reports.filter(
      (r) => r.branchId === input.branchId && r.reportType !== 'confirmed' && r.status === 'new'
    ).length;
    const recentConfirmations = store.reports.filter(
      (r) => r.branchId === input.branchId && r.reportType === 'confirmed'
    ).length;

    branch.trustScore = computeTrustScore({
      isVerified: branch.isVerified,
      hasNbuLicense: Boolean(branch.nbuLicense),
      minutesSinceUpdate: 10,
      recentMismatchReports: recentMismatches,
      recentConfirmations,
    });

    return { id: report.id, newTrustScore: branch.trustScore, branchTitle };
  }

  const [branchRow] = await db
    .select({
      id: branches.id,
      addressUk: branches.addressUk,
      networkName: networks.name,
      nbuLicense: networks.nbuLicense,
      isVerified: branches.isVerified,
    })
    .from(branches)
    .innerJoin(networks, eq(networks.id, branches.networkId))
    .where(eq(branches.id, input.branchId))
    .limit(1);

  if (!branchRow) {
    throw new Error('Відділення не знайдено');
  }

  const [inserted] = await db
    .insert(rateReports)
    .values({
      branchId: input.branchId,
      currencyCode: input.currencyCode,
      reportType: input.reportType,
      comment: input.comment ?? null,
      ipHash: input.ipHash,
      status: 'new',
    })
    .returning({ id: rateReports.id });

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [recentReports, latestRate] = await Promise.all([
    db
      .select({
        reportType: rateReports.reportType,
        status: rateReports.status,
      })
      .from(rateReports)
      .where(
        and(
          eq(rateReports.branchId, input.branchId),
          gte(rateReports.createdAt, sevenDaysAgo)
        )
      ),
    db
      .select({ updatedAt: currentRates.updatedAt })
      .from(currentRates)
      .where(eq(currentRates.branchId, input.branchId))
      .orderBy(desc(currentRates.updatedAt))
      .limit(1),
  ]);

  const minutesSinceUpdate = latestRate[0]?.updatedAt
    ? Math.max(1, Math.round((Date.now() - latestRate[0].updatedAt.getTime()) / 60_000))
    : 15;

  const newTrustScore = computeTrustScore({
    isVerified: branchRow.isVerified,
    hasNbuLicense: Boolean(branchRow.nbuLicense),
    minutesSinceUpdate,
    recentMismatchReports: recentReports.filter(
      (r) => r.reportType !== 'confirmed' && r.status === 'new'
    ).length,
    recentConfirmations: recentReports.filter((r) => r.reportType === 'confirmed').length,
  });

  await db
    .update(branches)
    .set({ trustScore: newTrustScore })
    .where(eq(branches.id, input.branchId));

  return {
    id: inserted.id,
    newTrustScore,
    branchTitle: `${branchRow.networkName} — ${branchRow.addressUk}`,
  };
}

export async function updateBranchRate(input: {
  branchId: number;
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
  wholesaleBuyRate?: number | null;
  wholesaleSellRate?: number | null;
  wholesaleMinAmount?: number | null;
  source: 'scraper' | 'telegram' | 'admin' | 'partner';
}): Promise<{ quarantined: boolean; reason?: string }> {
  const db = getDb();

  if (!db) {
    const store = getMemoryStore();
    const branch = store.branches.find((b) => b.id === input.branchId);
    if (!branch) throw new Error('Відділення не знайдено');

    const peerRates = store.branches
      .filter((b) => b.citySlug === branch.citySlug)
      .flatMap((b) => b.rates)
      .filter((r) => r.currencyCode === input.currencyCode && !r.isQuarantined);

    const maxDeviationPercent =
      input.currencyCode === 'USD' || input.currencyCode === 'EUR' ? 4.0 : 6.0;

    const anomaly = detectRateAnomaly({
      buyRate: input.buyRate,
      sellRate: input.sellRate,
      marketMedianBuy: calculateMedian(peerRates.map((r) => r.buyRate)),
      marketMedianSell: calculateMedian(peerRates.map((r) => r.sellRate)),
      maxDeviationPercent,
    });

    const existing = branch.rates.find((r) => r.currencyCode === input.currencyCode);
    const updatedRate: RateDTO = {
      currencyCode: input.currencyCode,
      buyRate: input.buyRate,
      sellRate: input.sellRate,
      wholesaleBuyRate: input.wholesaleBuyRate ?? existing?.wholesaleBuyRate ?? null,
      wholesaleSellRate: input.wholesaleSellRate ?? existing?.wholesaleSellRate ?? null,
      wholesaleMinAmount: input.wholesaleMinAmount ?? existing?.wholesaleMinAmount ?? 1000,
      source: input.source,
      isQuarantined: anomaly.isAnomaly,
      updatedAt: new Date().toISOString(),
    };

    if (existing) {
      Object.assign(existing, updatedRate);
    } else {
      branch.rates.push(updatedRate);
    }

    return { quarantined: anomaly.isAnomaly, reason: anomaly.reason };
  }

  const [branchRow] = await db
    .select({ id: branches.id, cityId: branches.cityId })
    .from(branches)
    .where(eq(branches.id, input.branchId))
    .limit(1);

  if (!branchRow) {
    throw new Error(
      `Відділення #${input.branchId} не знайдено. Перевірте актуальний ID командою /branches.`
    );
  }

  const peerRows = await db
    .select({
      buyRate: currentRates.buyRate,
      sellRate: currentRates.sellRate,
    })
    .from(currentRates)
    .innerJoin(branches, eq(branches.id, currentRates.branchId))
    .where(
      and(
        eq(branches.cityId, branchRow.cityId),
        eq(currentRates.currencyCode, input.currencyCode),
        eq(currentRates.isQuarantined, false)
      )
    );

  const maxDeviationPercent =
    input.currencyCode === 'USD' || input.currencyCode === 'EUR' ? 3.5 : 8.0;
  const maxSpreadPercent =
    input.currencyCode === 'USD' || input.currencyCode === 'EUR' ? 4.5 : 14.0;

  // Якщо в місті менше 4 активних точок — якіримося на офіційний курс НБУ
  let nbuReferenceRate: number | null = null;
  if (peerRows.length < 4) {
    const [nbuRow] = await db
      .select({ buyRate: benchmarkRates.buyRate })
      .from(benchmarkRates)
      .where(
        and(
          eq(benchmarkRates.providerKey, 'nbu'),
          eq(benchmarkRates.currencyCode, input.currencyCode)
        )
      )
      .limit(1);
    nbuReferenceRate = nbuRow ? Number(nbuRow.buyRate) : null;
  }

  const anomaly = detectRateAnomaly({
    buyRate: input.buyRate,
    sellRate: input.sellRate,
    wholesaleBuyRate: input.wholesaleBuyRate,
    wholesaleSellRate: input.wholesaleSellRate,
    marketMedianBuy:
      peerRows.length >= 4
        ? calculateMedian(peerRows.map((r) => Number(r.buyRate)))
        : null,
    marketMedianSell:
      peerRows.length >= 4
        ? calculateMedian(peerRows.map((r) => Number(r.sellRate)))
        : null,
    nbuReferenceRate,
    maxDeviationPercent,
    maxSpreadPercent,
  });

  const clearWholesaleOnScraper =
    input.source === 'scraper' &&
    input.wholesaleBuyRate == null &&
    input.wholesaleSellRate == null;

  await db
    .insert(currentRates)
    .values({
      branchId: input.branchId,
      currencyCode: input.currencyCode,
      buyRate: input.buyRate.toFixed(4),
      sellRate: input.sellRate.toFixed(4),
      wholesaleBuyRate: input.wholesaleBuyRate ? input.wholesaleBuyRate.toFixed(4) : null,
      wholesaleSellRate: input.wholesaleSellRate ? input.wholesaleSellRate.toFixed(4) : null,
      wholesaleMinAmount: input.wholesaleMinAmount ?? 1000,
      source: input.source,
      isQuarantined: anomaly.isAnomaly,
      updatedAt: new Date(),
      rateChangedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [currentRates.branchId, currentRates.currencyCode],
      set: {
        buyRate: input.buyRate.toFixed(4),
        sellRate: input.sellRate.toFixed(4),
        wholesaleBuyRate: input.wholesaleBuyRate
          ? input.wholesaleBuyRate.toFixed(4)
          : clearWholesaleOnScraper
            ? null
            : undefined,
        wholesaleSellRate: input.wholesaleSellRate
          ? input.wholesaleSellRate.toFixed(4)
          : clearWholesaleOnScraper
            ? null
            : undefined,
        wholesaleMinAmount: input.wholesaleMinAmount ?? undefined,
        source: input.source,
        isQuarantined: anomaly.isAnomaly,
        updatedAt: new Date(),
        rateChangedAt: sql`CASE WHEN ${currentRates.buyRate} <> ${input.buyRate.toFixed(4)} OR ${currentRates.sellRate} <> ${input.sellRate.toFixed(4)} THEN now() ELSE ${currentRates.rateChangedAt} END`,
      },
    });

  return { quarantined: anomaly.isAnomaly, reason: anomaly.reason };
}

export async function batchUpdateBranchRates(
  tasks: Array<{
    branchId: number;
    currencyCode: CurrencyCode;
    buyRate: number;
    sellRate: number;
    wholesaleBuyRate?: number | null;
    wholesaleSellRate?: number | null;
    wholesaleMinAmount?: number | null;
    source: 'scraper' | 'telegram' | 'admin' | 'partner';
  }>
): Promise<Array<{ quarantined: boolean; reason?: string }>> {
  if (tasks.length === 0) return [];

  const db = getDb();
  if (!db) {
    const out: Array<{ quarantined: boolean; reason?: string }> = [];
    for (const t of tasks) {
      out.push(await updateBranchRate(t));
    }
    return out;
  }

  // Дедуплікація в межах батчу за (branchId, currencyCode) — залишаємо останній запис
  const dedupedMap = new Map<string, (typeof tasks)[number]>();
  for (const t of tasks) {
    dedupedMap.set(`${t.branchId}:${t.currencyCode}`, t);
  }
  const uniqueTasks = Array.from(dedupedMap.values());
  const branchIds = Array.from(new Set(uniqueTasks.map((t) => t.branchId)));

  const [branchRows, nbuRows] = await Promise.all([
    db
      .select({ id: branches.id, cityId: branches.cityId })
      .from(branches)
      .where(inArray(branches.id, branchIds)),
    db
      .select({
        currencyCode: benchmarkRates.currencyCode,
        buyRate: benchmarkRates.buyRate,
      })
      .from(benchmarkRates)
      .where(eq(benchmarkRates.providerKey, 'nbu')),
  ]);

  const branchCityMap = new Map<number, number>();
  const cityIds = new Set<number>();
  for (const b of branchRows) {
    branchCityMap.set(b.id, b.cityId);
    cityIds.add(b.cityId);
  }

  const peerRows =
    cityIds.size > 0
      ? await db
          .select({
            cityId: branches.cityId,
            currencyCode: currentRates.currencyCode,
            buyRate: currentRates.buyRate,
            sellRate: currentRates.sellRate,
          })
          .from(currentRates)
          .innerJoin(branches, eq(branches.id, currentRates.branchId))
          .where(
            and(
              inArray(branches.cityId, Array.from(cityIds)),
              eq(currentRates.isQuarantined, false)
            )
          )
      : [];

  const peersByCityCurrency = new Map<string, { buys: number[]; sells: number[] }>();
  for (const p of peerRows) {
    const key = `${p.cityId}:${p.currencyCode}`;
    const entry = peersByCityCurrency.get(key) ?? { buys: [], sells: [] };
    entry.buys.push(Number(p.buyRate));
    entry.sells.push(Number(p.sellRate));
    peersByCityCurrency.set(key, entry);
  }

  const nbuMap = new Map<string, number>();
  for (const r of nbuRows) {
    nbuMap.set(r.currencyCode, Number(r.buyRate));
  }

  const now = new Date();
  const results: Array<{ quarantined: boolean; reason?: string }> = [];
  const rowsToUpsert: Array<typeof currentRates.$inferInsert> = [];

  for (const input of uniqueTasks) {
    const cityId = branchCityMap.get(input.branchId);
    if (!cityId) continue;

    const peers = peersByCityCurrency.get(`${cityId}:${input.currencyCode}`);
    const hasEnoughPeers = (peers?.buys.length ?? 0) >= 4;
    const maxDeviationPercent =
      input.currencyCode === 'USD' || input.currencyCode === 'EUR' ? 3.5 : 8.0;
    const maxSpreadPercent =
      input.currencyCode === 'USD' || input.currencyCode === 'EUR' ? 4.5 : 14.0;

    const anomaly = detectRateAnomaly({
      buyRate: input.buyRate,
      sellRate: input.sellRate,
      wholesaleBuyRate: input.wholesaleBuyRate,
      wholesaleSellRate: input.wholesaleSellRate,
      marketMedianBuy: hasEnoughPeers && peers ? calculateMedian(peers.buys) : null,
      marketMedianSell: hasEnoughPeers && peers ? calculateMedian(peers.sells) : null,
      nbuReferenceRate: hasEnoughPeers ? null : (nbuMap.get(input.currencyCode) ?? null),
      maxDeviationPercent,
      maxSpreadPercent,
    });

    results.push({ quarantined: anomaly.isAnomaly, reason: anomaly.reason });
    rowsToUpsert.push({
      branchId: input.branchId,
      currencyCode: input.currencyCode,
      buyRate: input.buyRate.toFixed(4),
      sellRate: input.sellRate.toFixed(4),
      wholesaleBuyRate: input.wholesaleBuyRate ? input.wholesaleBuyRate.toFixed(4) : null,
      wholesaleSellRate: input.wholesaleSellRate ? input.wholesaleSellRate.toFixed(4) : null,
      wholesaleMinAmount: input.wholesaleMinAmount ?? 1000,
      source: input.source,
      isQuarantined: anomaly.isAnomaly,
      updatedAt: now,
      rateChangedAt: now,
    });
  }

  const CHUNK_SIZE = 150;
  for (let i = 0; i < rowsToUpsert.length; i += CHUNK_SIZE) {
    const chunk = rowsToUpsert.slice(i, i + CHUNK_SIZE);
    await db
      .insert(currentRates)
      .values(chunk)
      .onConflictDoUpdate({
        target: [currentRates.branchId, currentRates.currencyCode],
        set: {
          buyRate: sql`excluded.buy_rate`,
          sellRate: sql`excluded.sell_rate`,
          wholesaleBuyRate: sql`excluded.wholesale_buy_rate`,
          wholesaleSellRate: sql`excluded.wholesale_sell_rate`,
          wholesaleMinAmount: sql`excluded.wholesale_min_amount`,
          source: sql`excluded.source`,
          isQuarantined: sql`excluded.is_quarantined`,
          updatedAt: sql`excluded.updated_at`,
          rateChangedAt: sql`CASE WHEN ${currentRates.buyRate} <> excluded.buy_rate OR ${currentRates.sellRate} <> excluded.sell_rate THEN now() ELSE ${currentRates.rateChangedAt} END`,
        },
      });
  }

  return results;
}

export async function upsertBenchmarks(
  items: Array<{
    providerKey: string;
    providerName: string;
    currencyCode: CurrencyCode;
    buyRate: number;
    sellRate: number;
  }>
): Promise<void> {
  const db = getDb();
  const nowIso = new Date().toISOString();

  if (!db) {
    const store = getMemoryStore();
    for (const item of items) {
      const idx = store.benchmarks.findIndex(
        (b) =>
          b.providerKey === item.providerKey && b.currencyCode === item.currencyCode
      );
      const next: BenchmarkDTO = { ...item, updatedAt: nowIso };
      if (idx >= 0) {
        store.benchmarks[idx] = next;
      } else {
        store.benchmarks.push(next);
      }
    }
    return;
  }

  for (const item of items) {
    await db
      .insert(benchmarkRates)
      .values({
        providerKey: item.providerKey,
        providerName: item.providerName,
        currencyCode: item.currencyCode,
        buyRate: item.buyRate.toFixed(4),
        sellRate: item.sellRate.toFixed(4),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [benchmarkRates.providerKey, benchmarkRates.currencyCode],
        set: {
          buyRate: item.buyRate.toFixed(4),
          sellRate: item.sellRate.toFixed(4),
          updatedAt: new Date(),
        },
      });
  }
}

export async function recordSyncLog(entry: {
  adapterKey: string;
  status: 'success' | 'partial' | 'error';
  updatedCount: number;
  quarantinedCount: number;
  message?: string;
}): Promise<void> {
  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    store.syncLogs.unshift({
      id: store.nextSyncLogId++,
      adapterKey: entry.adapterKey,
      status: entry.status,
      updatedCount: entry.updatedCount,
      quarantinedCount: entry.quarantinedCount,
      message: entry.message ?? null,
      executedAt: new Date().toISOString(),
    });
    store.syncLogs = store.syncLogs.slice(0, 30);
    return;
  }

  await db.insert(syncLogs).values({
    adapterKey: entry.adapterKey,
    status: entry.status,
    updatedCount: entry.updatedCount,
    quarantinedCount: entry.quarantinedCount,
    message: entry.message ?? null,
  });
}

export async function trackAnalyticsEvent(input: {
  branchId: number;
  eventType: AnalyticsEventType;
  citySlug?: string | null;
}): Promise<void> {
  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    store.analytics.push({
      branchId: input.branchId,
      eventType: input.eventType,
      citySlug: input.citySlug || 'kyiv',
      createdAt: new Date().toISOString(),
    });
    return;
  }

  await db.insert(analyticsEvents).values({
    branchId: input.branchId,
    eventType: input.eventType,
    citySlug: input.citySlug ?? null,
  });
}

export async function getAdminDashboardData(): Promise<{
  mode: 'postgres' | 'memory';
  cities: CityDTO[];
  districts: DistrictDTO[];
  networks: NetworkOptionDTO[];
  branches: BranchWithRatesDTO[];
  quarantinedRates: QuarantinedRateDTO[];
  reports: ReportDTO[];
  syncLogs: SyncLogDTO[];
  analytics: AnalyticsSummaryDTO;
}> {
  const db = getDb();
  const allCities = await getCities();
  const districtGroups = await Promise.all(
    allCities.map((c) => getDistrictsByCity(c.slug))
  );
  const allDistricts = districtGroups.flat();

  if (!db) {
    const store = getMemoryStore();
    const quarantinedRates: QuarantinedRateDTO[] = store.branches.flatMap((b) =>
      b.rates
        .filter((r) => r.isQuarantined)
        .map((r, idx) => ({
          id: b.id * 100 + idx,
          branchId: b.id,
          branchTitle: `${b.networkName} — ${b.addressUk}`,
          citySlug: b.citySlug,
          currencyCode: r.currencyCode,
          buyRate: r.buyRate,
          sellRate: r.sellRate,
          source: r.source,
          updatedAt: r.updatedAt,
        }))
    );

    const byBranchMap = new Map<number, BranchAnalyticsDTO>();
    let totalRoutes = 0;
    let totalPhones = 0;
    let totalViews = 0;

    for (const ev of store.analytics) {
      const branch = store.branches.find((b) => b.id === ev.branchId);
      if (!branch) continue;
      const existing = byBranchMap.get(branch.id) ?? {
        branchId: branch.id,
        branchTitle: `${branch.networkName} — ${branch.addressUk}`,
        citySlug: branch.citySlug,
        openRouteCount: 0,
        revealPhoneCount: 0,
        viewBranchCount: 0,
        totalLeads: 0,
      };

      if (ev.eventType === 'open_route') {
        existing.openRouteCount++;
        existing.totalLeads++;
        totalRoutes++;
      } else if (ev.eventType === 'reveal_phone') {
        existing.revealPhoneCount++;
        existing.totalLeads++;
        totalPhones++;
      } else {
        existing.viewBranchCount++;
        totalViews++;
      }
      byBranchMap.set(branch.id, existing);
    }

    return {
      mode: 'memory',
      cities: allCities,
      districts: allDistricts,
      networks: SEED_NETWORKS.map((n) => ({
        id: n.id,
        slug: n.slug,
        name: n.name,
        nbuLicense: n.nbuLicense,
      })),
      branches: store.branches,
      quarantinedRates,
      reports: store.reports,
      syncLogs: store.syncLogs,
      analytics: {
        days: 30,
        totalRoutes,
        totalPhones,
        totalViews,
        byBranch: Array.from(byBranchMap.values()).sort(
          (a, b) => b.totalLeads - a.totalLeads || b.viewBranchCount - a.viewBranchCount
        ),
      },
    };
  }

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [networkRows, branchRows, rateRows, reportRows, logRows, analyticsRows] =
    await Promise.all([
      db
        .select({
          id: networks.id,
          slug: networks.slug,
          name: networks.name,
          nbuLicense: networks.nbuLicense,
        })
        .from(networks),
      db
        .select({
          id: branches.id,
          slug: branches.slug,
          citySlug: cities.slug,
          cityNameUk: cities.nameUk,
          districtSlug: districts.slug,
          districtNameUk: districts.nameUk,
          networkName: networks.name,
          networkSlug: networks.slug,
          legalEntity: networks.legalEntity,
          nbuLicense: networks.nbuLicense,
          addressUk: branches.addressUk,
          landmarkUk: branches.landmarkUk,
          externalDeskId: branches.externalDeskId,
          lat: branches.lat,
          lng: branches.lng,
          phone: branches.phone,
          workingHours: branches.workingHours,
          features: branches.features,
          trustScore: branches.trustScore,
          isVerified: branches.isVerified,
          isPinned: branches.isPinned,
        })
        .from(branches)
        .innerJoin(cities, eq(cities.id, branches.cityId))
        .innerJoin(networks, eq(networks.id, branches.networkId))
        .leftJoin(districts, eq(districts.id, branches.districtId))
        .orderBy(desc(branches.id)),
      db.select().from(currentRates),
      db
        .select({
          id: rateReports.id,
          branchId: rateReports.branchId,
          addressUk: branches.addressUk,
          networkName: networks.name,
          citySlug: cities.slug,
          currencyCode: rateReports.currencyCode,
          reportType: rateReports.reportType,
          comment: rateReports.comment,
          status: rateReports.status,
          createdAt: rateReports.createdAt,
        })
        .from(rateReports)
        .innerJoin(branches, eq(branches.id, rateReports.branchId))
        .innerJoin(networks, eq(networks.id, branches.networkId))
        .innerJoin(cities, eq(cities.id, branches.cityId))
        .orderBy(desc(rateReports.createdAt))
        .limit(50),
      db.select().from(syncLogs).orderBy(desc(syncLogs.executedAt)).limit(30),
      db
        .select({
          branchId: analyticsEvents.branchId,
          eventType: analyticsEvents.eventType,
        })
        .from(analyticsEvents)
        .where(gte(analyticsEvents.createdAt, thirtyDaysAgo)),
    ]);

  const branchTitleMap = new Map(
    branchRows.map((b) => [
      b.id,
      { title: `${b.networkName} — ${b.addressUk}`, citySlug: b.citySlug },
    ])
  );

  const byBranchMap = new Map<number, BranchAnalyticsDTO>();
  let totalRoutes = 0;
  let totalPhones = 0;
  let totalViews = 0;

  for (const ev of analyticsRows) {
    if (!ev.branchId) continue;
    const meta = branchTitleMap.get(ev.branchId);
    if (!meta) continue;
    const entry = byBranchMap.get(ev.branchId) ?? {
      branchId: ev.branchId,
      branchTitle: meta.title,
      citySlug: meta.citySlug,
      openRouteCount: 0,
      revealPhoneCount: 0,
      viewBranchCount: 0,
      totalLeads: 0,
    };

    if (ev.eventType === 'open_route') {
      entry.openRouteCount++;
      entry.totalLeads++;
      totalRoutes++;
    } else if (ev.eventType === 'reveal_phone') {
      entry.revealPhoneCount++;
      entry.totalLeads++;
      totalPhones++;
    } else if (ev.eventType === 'view_branch') {
      entry.viewBranchCount++;
      totalViews++;
    }
    byBranchMap.set(ev.branchId, entry);
  }

  const ratesByBranch = new Map<number, RateDTO[]>();
  const quarantinedRates: QuarantinedRateDTO[] = [];

  for (const r of rateRows) {
    const dto: RateDTO = {
      currencyCode: r.currencyCode as CurrencyCode,
      buyRate: Number(r.buyRate),
      sellRate: Number(r.sellRate),
      wholesaleBuyRate: r.wholesaleBuyRate ? Number(r.wholesaleBuyRate) : null,
      wholesaleSellRate: r.wholesaleSellRate ? Number(r.wholesaleSellRate) : null,
      wholesaleMinAmount: r.wholesaleMinAmount ?? 1000,
      source: r.source,
      isQuarantined: r.isQuarantined,
      updatedAt: r.updatedAt.toISOString(),
    };
    const arr = ratesByBranch.get(r.branchId) ?? [];
    arr.push(dto);
    ratesByBranch.set(r.branchId, arr);

    if (r.isQuarantined) {
      const meta = branchTitleMap.get(r.branchId);
      quarantinedRates.push({
        id: r.id,
        branchId: r.branchId,
        branchTitle: meta?.title ?? `Відділення #${r.branchId}`,
        citySlug: meta?.citySlug ?? 'kyiv',
        currencyCode: r.currencyCode as CurrencyCode,
        buyRate: Number(r.buyRate),
        sellRate: Number(r.sellRate),
        source: r.source,
        updatedAt: r.updatedAt.toISOString(),
      });
    }
  }

  return {
    mode: 'postgres',
    cities: allCities,
    districts: allDistricts,
    networks: networkRows,
    branches: branchRows.map((b) => ({
      ...b,
      distanceMeters: null,
      rates: ratesByBranch.get(b.id) ?? [],
    })),
    quarantinedRates,
    reports: reportRows.map((r) => ({
      id: r.id,
      branchId: r.branchId,
      branchTitle: `${r.networkName} — ${r.addressUk}`,
      citySlug: r.citySlug,
      currencyCode: r.currencyCode,
      reportType: r.reportType,
      comment: r.comment,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    })),
    syncLogs: logRows.map((l) => ({
      ...l,
      executedAt: l.executedAt.toISOString(),
    })),
    analytics: {
      days: 30,
      totalRoutes,
      totalPhones,
      totalViews,
      byBranch: Array.from(byBranchMap.values()).sort(
        (a, b) => b.totalLeads - a.totalLeads || b.viewBranchCount - a.viewBranchCount
      ),
    },
  };
}

export async function resolveQuarantinedRate(
  rateId: number,
  action: 'approve' | 'delete'
): Promise<void> {
  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    for (const b of store.branches) {
      b.rates.forEach((r, idx) => {
        if (b.id * 100 + idx === rateId) {
          if (action === 'approve') r.isQuarantined = false;
        }
      });
      if (action === 'delete') {
        b.rates = b.rates.filter((_, idx) => b.id * 100 + idx !== rateId);
      }
    }
    return;
  }

  if (action === 'approve') {
    await db
      .update(currentRates)
      .set({ isQuarantined: false, updatedAt: new Date() })
      .where(eq(currentRates.id, rateId));
  } else {
    await db.delete(currentRates).where(eq(currentRates.id, rateId));
  }
}

export async function createBranchAdmin(input: {
  networkId: number;
  cityId: number;
  districtId?: number | null;
  addressUk: string;
  landmarkUk?: string | null;
  lat: number;
  lng: number;
  phone?: string | null;
  workingHours: WorkingHoursSchedule;
  features: BranchFeatures;
  isVerified: boolean;
  initialUsdBuy?: number | null;
  initialUsdSell?: number | null;
}): Promise<{ id: number; slug: string }> {
  const slugBase = input.addressUk
    .toLowerCase()
    .replace(/[^a-z0-9а-яіїєґ]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const slug = `branch-${input.cityId}-${Date.now().toString(36)}-${slugBase ? slugBase.replace(/[^a-z0-9-]/g, '') || 'point' : 'point'}`;

  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    const nextId = Math.max(400, ...store.branches.map((b) => b.id)) + 1;
    const city = SEED_CITIES.find((c) => c.id === input.cityId) ?? SEED_CITIES[0];
    const net = SEED_NETWORKS.find((n) => n.id === input.networkId) ?? SEED_NETWORKS[0];
    const dist = SEED_DISTRICTS.find((d) => d.id === input.districtId);

    store.branches.unshift({
      id: nextId,
      slug,
      citySlug: city.slug,
      cityNameUk: city.nameUk,
      districtSlug: dist?.slug ?? null,
      districtNameUk: dist?.nameUk ?? null,
      networkName: net.name,
      networkSlug: net.slug,
      legalEntity: net.legalEntity,
      nbuLicense: net.nbuLicense,
      addressUk: input.addressUk,
      landmarkUk: input.landmarkUk ?? null,
      externalDeskId: null,
      lat: input.lat,
      lng: input.lng,
      phone: input.phone ?? null,
      workingHours: input.workingHours,
      features: input.features,
      trustScore: input.isVerified ? 95 : 85,
      isVerified: input.isVerified,
      isPinned: false,
      distanceMeters: null,
      rates:
        input.initialUsdBuy && input.initialUsdSell
          ? [
              {
                currencyCode: 'USD',
                buyRate: input.initialUsdBuy,
                sellRate: input.initialUsdSell,
                wholesaleBuyRate: null,
                wholesaleSellRate: null,
                wholesaleMinAmount: 1000,
                source: 'admin',
                isQuarantined: false,
                updatedAt: new Date().toISOString(),
              },
            ]
          : [],
    });

    return { id: nextId, slug };
  }

  const [created] = await db
    .insert(branches)
    .values({
      networkId: input.networkId,
      cityId: input.cityId,
      districtId: input.districtId ?? null,
      slug,
      addressUk: input.addressUk,
      landmarkUk: input.landmarkUk ?? null,
      lat: input.lat,
      lng: input.lng,
      location: { x: input.lng, y: input.lat },
      phone: input.phone ?? null,
      workingHours: input.workingHours,
      features: input.features,
      trustScore: input.isVerified ? 95 : 85,
      isVerified: input.isVerified,
      isPinned: false,
      isActive: true,
    })
    .returning({ id: branches.id, slug: branches.slug });

  if (input.initialUsdBuy && input.initialUsdSell) {
    await db.insert(currentRates).values({
      branchId: created.id,
      currencyCode: 'USD',
      buyRate: input.initialUsdBuy.toFixed(4),
      sellRate: input.initialUsdSell.toFixed(4),
      source: 'admin',
      isQuarantined: false,
      updatedAt: new Date(),
    });
  }

  return created;
}

export async function updateBranchFlagsAdmin(
  branchId: number,
  flags: { isVerified?: boolean; isPinned?: boolean; isActive?: boolean }
): Promise<void> {
  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    const b = store.branches.find((item) => item.id === branchId);
    if (b) {
      if (typeof flags.isVerified === 'boolean') b.isVerified = flags.isVerified;
      if (typeof flags.isPinned === 'boolean') b.isPinned = flags.isPinned;
    }
    return;
  }

  await db
    .update(branches)
    .set({
      ...(typeof flags.isVerified === 'boolean' ? { isVerified: flags.isVerified } : {}),
      ...(typeof flags.isPinned === 'boolean' ? { isPinned: flags.isPinned } : {}),
      ...(typeof flags.isActive === 'boolean' ? { isActive: flags.isActive } : {}),
    })
    .where(eq(branches.id, branchId));
}

export async function resolveReportStatus(
  reportId: number,
  status: 'resolved' | 'dismissed'
): Promise<void> {
  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    const item = store.reports.find((r) => r.id === reportId);
    if (item) item.status = status;
    return;
  }

  await db
    .update(rateReports)
    .set({ status })
    .where(eq(rateReports.id, reportId));
}

// =========================================================================
// User Telegram Rate Alerts
// =========================================================================

export async function createRateAlert(input: {
  chatId: string;
  citySlug: string;
  currencyCode: CurrencyCode;
  operation: 'buy' | 'sell';
  targetRate: number;
}): Promise<RateAlertDTO> {
  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    const activeCount = store.alerts.filter(
      (a) => a.chatId === input.chatId && a.isActive
    ).length;
    if (activeCount >= 10) {
      throw new Error('Максимум 10 активних підписок на користувача.');
    }

    const created: RateAlertDTO = {
      id: store.nextAlertId++,
      chatId: input.chatId,
      citySlug: input.citySlug,
      currencyCode: input.currencyCode,
      operation: input.operation,
      targetRate: input.targetRate,
      isActive: true,
      lastTriggeredAt: null,
      createdAt: new Date().toISOString(),
    };
    store.alerts.unshift(created);
    return created;
  }

  const existing = await db
    .select({ id: rateAlerts.id })
    .from(rateAlerts)
    .where(and(eq(rateAlerts.chatId, input.chatId), eq(rateAlerts.isActive, true)));

  if (existing.length >= 10) {
    throw new Error('Максимум 10 активних підписок. Видаліть старі через /delalert <ID>.');
  }

  const [row] = await db
    .insert(rateAlerts)
    .values({
      chatId: input.chatId,
      citySlug: input.citySlug,
      currencyCode: input.currencyCode,
      operation: input.operation,
      targetRate: input.targetRate.toFixed(4),
      isActive: true,
    })
    .returning();

  return {
    id: row.id,
    chatId: row.chatId,
    citySlug: row.citySlug,
    currencyCode: row.currencyCode as CurrencyCode,
    operation: row.operation === 'sell' ? 'sell' : 'buy',
    targetRate: Number(row.targetRate),
    isActive: row.isActive,
    lastTriggeredAt: row.lastTriggeredAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getUserRateAlerts(chatId: string): Promise<RateAlertDTO[]> {
  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    return store.alerts.filter((a) => a.chatId === chatId && a.isActive);
  }

  const rows = await db
    .select()
    .from(rateAlerts)
    .where(and(eq(rateAlerts.chatId, chatId), eq(rateAlerts.isActive, true)))
    .orderBy(desc(rateAlerts.createdAt));

  return rows.map((row) => ({
    id: row.id,
    chatId: row.chatId,
    citySlug: row.citySlug,
    currencyCode: row.currencyCode as CurrencyCode,
    operation: row.operation === 'sell' ? 'sell' : 'buy',
    targetRate: Number(row.targetRate),
    isActive: row.isActive,
    lastTriggeredAt: row.lastTriggeredAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function deleteRateAlert(
  chatId: string,
  alertId: number
): Promise<boolean> {
  const db = getDb();
  if (!db) {
    const store = getMemoryStore();
    const found = store.alerts.find((a) => a.id === alertId && a.chatId === chatId);
    if (!found) return false;
    found.isActive = false;
    return true;
  }

  const deleted = await db
    .delete(rateAlerts)
    .where(and(eq(rateAlerts.id, alertId), eq(rateAlerts.chatId, chatId)))
    .returning({ id: rateAlerts.id });

  return deleted.length > 0;
}

export async function evaluateAndTriggerRateAlerts(): Promise<TriggeredAlertDTO[]> {
  const allCities = await getCities();
  const cityMap = new Map(allCities.map((c) => [c.slug, c]));
  const cooldownCutoffMs = Date.now() - 12 * 60 * 60 * 1000;

  const db = getDb();
  const activeAlerts: RateAlertDTO[] = !db
    ? getMemoryStore().alerts.filter((a) => a.isActive)
    : (
        await db
          .select()
          .from(rateAlerts)
          .where(eq(rateAlerts.isActive, true))
      ).map((row) => ({
        id: row.id,
        chatId: row.chatId,
        citySlug: row.citySlug,
        currencyCode: row.currencyCode as CurrencyCode,
        operation: row.operation === 'sell' ? 'sell' : 'buy',
        targetRate: Number(row.targetRate),
        isActive: row.isActive,
        lastTriggeredAt: row.lastTriggeredAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
      }));

  const dueAlerts = activeAlerts.filter(
    (a) => !a.lastTriggeredAt || new Date(a.lastTriggeredAt).getTime() < cooldownCutoffMs
  );

  if (dueAlerts.length === 0) return [];

  const uniqueCities = Array.from(new Set(dueAlerts.map((a) => a.citySlug)));
  const branchesByCity = new Map<string, BranchWithRatesDTO[]>();
  await Promise.all(
    uniqueCities.map(async (slug) => {
      branchesByCity.set(slug, await getBranchesForCity({ citySlug: slug }));
    })
  );

  const triggered: TriggeredAlertDTO[] = [];

  for (const alert of dueAlerts) {
    const cityBranches = branchesByCity.get(alert.citySlug) ?? [];
    let bestMatch: {
      rate: number;
      branch: BranchWithRatesDTO;
    } | null = null;

    for (const branch of cityBranches) {
      const r = branch.rates.find(
        (x) => x.currencyCode === alert.currencyCode && !x.isQuarantined
      );
      if (!r) continue;

      if (alert.operation === 'buy') {
        // Користувач хоче купити валюту: шукаємо найнижчий продаж <= targetRate
        if (r.sellRate <= alert.targetRate) {
          if (!bestMatch || r.sellRate < bestMatch.rate) {
            bestMatch = { rate: r.sellRate, branch };
          }
        }
      } else {
        // Користувач хоче здати валюту: шукаємо найвищу купівлю >= targetRate
        if (r.buyRate >= alert.targetRate) {
          if (!bestMatch || r.buyRate > bestMatch.rate) {
            bestMatch = { rate: r.buyRate, branch };
          }
        }
      }
    }

    if (bestMatch) {
      const city = cityMap.get(alert.citySlug);
      triggered.push({
        alertId: alert.id,
        chatId: alert.chatId,
        citySlug: alert.citySlug,
        cityNameUk: city?.nameUk ?? alert.citySlug,
        currencyCode: alert.currencyCode,
        operation: alert.operation,
        targetRate: alert.targetRate,
        bestRate: bestMatch.rate,
        bestBranchName: bestMatch.branch.networkName,
        bestBranchAddress: bestMatch.branch.addressUk,
        bestBranchSlug: bestMatch.branch.slug,
      });

      if (!db) {
        const memAlert = getMemoryStore().alerts.find((a) => a.id === alert.id);
        if (memAlert) memAlert.lastTriggeredAt = new Date().toISOString();
      } else {
        await db
          .update(rateAlerts)
          .set({ lastTriggeredAt: new Date() })
          .where(eq(rateAlerts.id, alert.id));
      }
    }
  }

  return triggered;
}

// ---------------------------------------------------------------------------
// Історія курсів (rate_history)
// ---------------------------------------------------------------------------

export interface RateHistoryPointDTO {
  capturedAt: string;
  bestBuy: number;
  bestSell: number;
  avgBuy: number;
  avgSell: number;
  branchCount: number;
}

const HISTORY_MIN_INTERVAL_MINUTES = 25;

/**
 * Записує знімок «найкращих» і середніх курсів по кожному місту та валюті.
 * Викликається з Cron після синхронізації; не частіше, ніж раз на ~25 хв.
 */
export async function recordRateHistorySnapshots(): Promise<{ inserted: number }> {
  const db = getDb();
  if (!db) return { inserted: 0 };

  const cutoff = new Date(Date.now() - HISTORY_MIN_INTERVAL_MINUTES * 60_000);
  const [allBranches, recentSnapshots] = await Promise.all([
    getAllActiveBranchesWithRates(),
    db
      .select({
        citySlug: rateHistory.citySlug,
        currencyCode: rateHistory.currencyCode,
      })
      .from(rateHistory)
      .where(gte(rateHistory.capturedAt, cutoff)),
  ]);

  const recentSet = new Set(
    recentSnapshots.map((s) => `${s.citySlug}:${s.currencyCode}`)
  );

  const byCityCurrency = new Map<string, RateDTO[]>();
  for (const b of allBranches) {
    for (const r of b.rates) {
      if (r.isQuarantined) continue;
      const key = `${b.citySlug}:${r.currencyCode}`;
      if (recentSet.has(key)) continue;
      const arr = byCityCurrency.get(key) ?? [];
      arr.push(r);
      byCityCurrency.set(key, arr);
    }
  }

  const avg = (v: number[]) => v.reduce((s, n) => s + n, 0) / v.length;
  const rowsToInsert: Array<typeof rateHistory.$inferInsert> = [];

  for (const [key, rates] of byCityCurrency) {
    if (rates.length === 0) continue;
    const [citySlug, currencyCode] = key.split(':');
    const buys = rates.map((r) => r.buyRate);
    const sells = rates.map((r) => r.sellRate);

    rowsToInsert.push({
      citySlug,
      currencyCode,
      bestBuy: Math.max(...buys).toFixed(4),
      bestSell: Math.min(...sells).toFixed(4),
      avgBuy: avg(buys).toFixed(4),
      avgSell: avg(sells).toFixed(4),
      branchCount: rates.length,
    });
  }

  if (rowsToInsert.length > 0) {
    await db.insert(rateHistory).values(rowsToInsert);
  }

  return { inserted: rowsToInsert.length };
}

/**
 * Повертає історію курсів, агреговану по часових відрізках:
 * 7 дн → 3 год, 30 дн → 12 год, 90 дн → 1 день, 365 дн → 3 дні.
 */
export async function getRateHistory(params: {
  citySlug: string;
  currencyCode: string;
  days: 7 | 30 | 90 | 365;
}): Promise<RateHistoryPointDTO[]> {
  const db = getDb();
  if (!db) return [];

  const since = new Date(Date.now() - params.days * 24 * 3600 * 1000);
  const bucketSeconds =
    params.days === 7
      ? 3 * 3600
      : params.days === 30
        ? 12 * 3600
        : params.days === 90
          ? 24 * 3600
          : 72 * 3600;

  const rows = await db
    .select({
      bucket: sql<number>`floor(extract(epoch from ${rateHistory.capturedAt}) / ${bucketSeconds})`,
      capturedAt: sql<string>`max(${rateHistory.capturedAt})`,
      bestBuy: sql<string>`avg(${rateHistory.bestBuy})`,
      bestSell: sql<string>`avg(${rateHistory.bestSell})`,
      avgBuy: sql<string>`avg(${rateHistory.avgBuy})`,
      avgSell: sql<string>`avg(${rateHistory.avgSell})`,
      branchCount: sql<number>`round(avg(${rateHistory.branchCount}))`,
    })
    .from(rateHistory)
    .where(
      and(
        eq(rateHistory.citySlug, params.citySlug.toLowerCase()),
        eq(rateHistory.currencyCode, params.currencyCode.toUpperCase()),
        gte(rateHistory.capturedAt, since)
      )
    )
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  return rows.map((r) => ({
    capturedAt: new Date(r.capturedAt).toISOString(),
    bestBuy: Number(r.bestBuy),
    bestSell: Number(r.bestSell),
    avgBuy: Number(r.avgBuy),
    avgSell: Number(r.avgSell),
    branchCount: Number(r.branchCount),
  }));
}

// ---------------------------------------------------------------------------
// Бронювання курсу (bookings)
// ---------------------------------------------------------------------------

export type BookingStatus = 'pending' | 'confirmed' | 'declined' | 'expired';

export const BOOKING_LOCK_MINUTES = 30;
const BOOKING_MAX_ACTIVE_PER_PHONE = 2;
const BOOKING_MAX_AMOUNT = 100_000;
const BOOKING_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export interface BookingDTO {
  code: string;
  branchId: number;
  branchName: string;
  branchAddress: string;
  branchSlug: string;
  citySlug: string;
  currencyCode: string;
  operation: 'buy' | 'sell';
  amount: number;
  lockedRate: number;
  totalUah: number;
  isWholesale: boolean;
  customerName: string;
  customerPhone: string;
  status: BookingStatus;
  expiresAt: string;
  createdAt: string;
}

export function normalizeUaPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (/^380\d{9}$/.test(digits)) return `+${digits}`;
  if (/^0\d{9}$/.test(digits)) return `+38${digits}`;
  return null;
}

function generateBookingCode(): string {
  const bytes = randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += BOOKING_CODE_ALPHABET[bytes[i] % BOOKING_CODE_ALPHABET.length];
  }
  return `KR-${out}`;
}

async function loadBookingRow(code: string): Promise<BookingDTO | null> {
  const db = getDb();
  if (!db) return null;

  const [row] = await db
    .select({
      booking: bookings,
      branchSlug: branches.slug,
      branchAddress: branches.addressUk,
      networkName: networks.name,
      citySlug: cities.slug,
    })
    .from(bookings)
    .innerJoin(branches, eq(branches.id, bookings.branchId))
    .innerJoin(networks, eq(networks.id, branches.networkId))
    .innerJoin(cities, eq(cities.id, branches.cityId))
    .where(eq(bookings.code, code.toUpperCase()))
    .limit(1);

  if (!row) return null;

  const b = row.booking;
  let status = b.status as BookingStatus;
  if ((status === 'pending' || status === 'confirmed') && b.expiresAt.getTime() < Date.now()) {
    status = 'expired';
  }

  return {
    code: b.code,
    branchId: b.branchId,
    branchName: row.networkName,
    branchAddress: row.branchAddress,
    branchSlug: row.branchSlug,
    citySlug: row.citySlug,
    currencyCode: b.currencyCode,
    operation: b.operation as 'buy' | 'sell',
    amount: Number(b.amount),
    lockedRate: Number(b.lockedRate),
    totalUah: Number(b.totalUah),
    isWholesale: b.isWholesale,
    customerName: b.customerName,
    customerPhone: b.customerPhone,
    status,
    expiresAt: b.expiresAt.toISOString(),
    createdAt: b.createdAt.toISOString(),
  };
}

export async function getBookingByCode(code: string): Promise<BookingDTO | null> {
  return loadBookingRow(code);
}

export async function createBooking(input: {
  branchId: number;
  currencyCode: string;
  operation: 'buy' | 'sell';
  amount: number;
  customerName: string;
  customerPhone: string;
}): Promise<BookingDTO> {
  const db = getDb();
  if (!db) throw new Error('Бронювання тимчасово недоступне');

  const phone = normalizeUaPhone(input.customerPhone);
  if (!phone) throw new Error('Вкажіть український номер телефону у форматі 0XX XXX XX XX');

  const name = input.customerName.trim().slice(0, 60);
  if (name.length < 2) throw new Error("Вкажіть ваше ім'я");

  if (!Number.isFinite(input.amount) || input.amount <= 0 || input.amount > BOOKING_MAX_AMOUNT) {
    throw new Error(`Сума має бути від 1 до ${BOOKING_MAX_AMOUNT}`);
  }

  const currencyCode = input.currencyCode.toUpperCase();

  const [rate] = await db
    .select({
      rate: currentRates,
      isActive: branches.isActive,
      isPartner: networks.isPartner,
    })
    .from(currentRates)
    .innerJoin(branches, eq(branches.id, currentRates.branchId))
    .innerJoin(networks, eq(networks.id, branches.networkId))
    .where(
      and(
        eq(currentRates.branchId, input.branchId),
        eq(currentRates.currencyCode, currencyCode),
        eq(currentRates.isQuarantined, false)
      )
    )
    .limit(1);

  if (!rate || !rate.isActive) {
    throw new Error('Актуальний курс для цього відділення зараз недоступний');
  }

  if (!rate.isPartner) {
    throw new Error('Онлайн-запити для цього відділення наразі не підключені');
  }

  const r = rate.rate;
  const wholesaleMin = r.wholesaleMinAmount ?? 1000;
  const isWholesale =
    r.wholesaleBuyRate != null && r.wholesaleSellRate != null && input.amount >= wholesaleMin;

  const lockedRate =
    input.operation === 'buy'
      ? Number(isWholesale ? r.wholesaleSellRate : r.sellRate)
      : Number(isWholesale ? r.wholesaleBuyRate : r.buyRate);

  const totalUah = Math.round(input.amount * lockedRate * 100) / 100;

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(bookings)
    .where(
      and(
        eq(bookings.customerPhone, phone),
        inArray(bookings.status, ['pending', 'confirmed']),
        gt(bookings.expiresAt, new Date())
      )
    );

  if (count >= BOOKING_MAX_ACTIVE_PER_PHONE) {
    throw new Error('У вас вже є активні бронювання. Дочекайтесь їх завершення або скасування.');
  }

  const expiresAt = new Date(Date.now() + BOOKING_LOCK_MINUTES * 60_000);

  let code = generateBookingCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await db.insert(bookings).values({
        code,
        branchId: input.branchId,
        currencyCode,
        operation: input.operation,
        amount: input.amount.toFixed(2),
        lockedRate: lockedRate.toFixed(4),
        totalUah: totalUah.toFixed(2),
        isWholesale,
        customerName: name,
        customerPhone: phone,
        status: 'pending',
        expiresAt,
      });
      break;
    } catch (err) {
      if (attempt === 4) throw err;
      code = generateBookingCode();
    }
  }

  const created = await loadBookingRow(code);
  if (!created) throw new Error('Не вдалося створити бронювання');
  return created;
}

export async function respondToBooking(
  code: string,
  decision: 'confirmed' | 'declined'
): Promise<{ booking: BookingDTO | null; changed: boolean; reason?: string }> {
  const db = getDb();
  if (!db) return { booking: null, changed: false, reason: 'База даних недоступна' };

  const current = await loadBookingRow(code);
  if (!current) return { booking: null, changed: false, reason: 'Бронювання не знайдено' };

  if (current.status !== 'pending') {
    return {
      booking: current,
      changed: false,
      reason:
        current.status === 'expired'
          ? 'Термін бронювання вже минув'
          : 'Це бронювання вже опрацьовано',
    };
  }

  await db
    .update(bookings)
    .set({ status: decision, respondedAt: new Date() })
    .where(and(eq(bookings.code, current.code), eq(bookings.status, 'pending')));

  return { booking: await loadBookingRow(code), changed: true };
}

export interface BankBranchDTO {
  id: number;
  bankKey: string;
  bankName: string;
  citySlug: string;
  cityNameUk: string;
  addressUk: string;
  lat: number;
  lng: number;
  workingHours: string | null;
}

export async function getBankBranchesForCity(citySlug: string): Promise<BankBranchDTO[]> {
  const db = getDb();
  if (!db) return [];

  try {
    const rows = await db
      .select({
        id: bankBranches.id,
        bankKey: bankBranches.bankKey,
        bankName: bankBranches.bankName,
        citySlug: cities.slug,
        cityNameUk: cities.nameUk,
        addressUk: bankBranches.addressUk,
        lat: bankBranches.lat,
        lng: bankBranches.lng,
        workingHours: bankBranches.workingHours,
      })
      .from(bankBranches)
      .innerJoin(cities, eq(cities.id, bankBranches.cityId))
      .where(and(eq(cities.slug, citySlug), eq(bankBranches.isActive, true)));

    return rows;
  } catch {
    return [];
  }
}

export async function getAllBankBranches(): Promise<BankBranchDTO[]> {
  const db = getDb();
  if (!db) return [];

  try {
    const rows = await db
      .select({
        id: bankBranches.id,
        bankKey: bankBranches.bankKey,
        bankName: bankBranches.bankName,
        citySlug: cities.slug,
        cityNameUk: cities.nameUk,
        addressUk: bankBranches.addressUk,
        lat: bankBranches.lat,
        lng: bankBranches.lng,
        workingHours: bankBranches.workingHours,
      })
      .from(bankBranches)
      .innerJoin(cities, eq(cities.id, bankBranches.cityId))
      .where(eq(bankBranches.isActive, true));

    return rows;
  } catch {
    return [];
  }
}
