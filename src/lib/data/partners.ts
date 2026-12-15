import crypto from 'node:crypto';
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  analyticsEvents,
  bookings,
  branches,
  cities,
  currentRates,
  networks,
  partnerCashiers,
  partnerUsers,
} from '@/db/schema';
import { hashPassword, verifyPassword } from '@/lib/partner-auth';

export function isProActive(tier: string, planUntil: Date | null): boolean {
  return tier === 'pro' && (planUntil == null || planUntil.getTime() > Date.now());
}

function requireDb() {
  const db = getDb();
  if (!db) throw new Error('База даних недоступна');
  return db;
}

// ---------------------------------------------------------------------------
// Акаунти партнерів
// ---------------------------------------------------------------------------

export async function createPartnerUser(input: {
  networkSlug: string;
  email: string;
  name: string;
  password?: string;
}): Promise<{ id: number; email: string; password: string; networkName: string }> {
  const db = requireDb();

  const [network] = await db
    .select({ id: networks.id, name: networks.name })
    .from(networks)
    .where(eq(networks.slug, input.networkSlug))
    .limit(1);
  if (!network) throw new Error(`Мережу "${input.networkSlug}" не знайдено`);

  const password = input.password || crypto.randomBytes(9).toString('base64url');

  const [row] = await db
    .insert(partnerUsers)
    .values({
      networkId: network.id,
      email: input.email.trim().toLowerCase(),
      name: input.name.trim(),
      passwordHash: hashPassword(password),
    })
    .returning({ id: partnerUsers.id });

  await db.update(networks).set({ isPartner: true }).where(eq(networks.id, network.id));

  return { id: row.id, email: input.email.trim().toLowerCase(), password, networkName: network.name };
}

export async function verifyPartnerLogin(
  email: string,
  password: string
): Promise<{ partnerId: number; networkId: number } | null> {
  const db = requireDb();
  const [user] = await db
    .select()
    .from(partnerUsers)
    .where(eq(partnerUsers.email, email.trim().toLowerCase()))
    .limit(1);

  if (!user || !verifyPassword(password, user.passwordHash)) return null;
  return { partnerId: user.id, networkId: user.networkId };
}

export async function setNetworkPlan(input: {
  networkSlug: string;
  tier: 'free' | 'pro';
  planUntil: Date | null;
}): Promise<{ name: string; tier: string; planUntil: string | null }> {
  const db = requireDb();
  const [row] = await db
    .update(networks)
    .set({ partnerTier: input.tier, planUntil: input.planUntil, isPartner: true })
    .where(eq(networks.slug, input.networkSlug))
    .returning({ name: networks.name, tier: networks.partnerTier, planUntil: networks.planUntil });

  if (!row) throw new Error(`Мережу "${input.networkSlug}" не знайдено`);
  return { name: row.name, tier: row.tier, planUntil: row.planUntil?.toISOString() ?? null };
}

// ---------------------------------------------------------------------------
// Касири мережі
// ---------------------------------------------------------------------------

export async function addNetworkCashier(input: {
  networkId: number;
  telegramId: string;
  label: string;
}): Promise<void> {
  const db = requireDb();
  const telegramId = input.telegramId.trim();
  if (!/^\d{5,15}$/.test(telegramId)) {
    throw new Error('Telegram ID — це число (дізнатись можна командою /myid у боті)');
  }
  await db
    .insert(partnerCashiers)
    .values({ networkId: input.networkId, telegramId, label: input.label.trim().slice(0, 40) || 'Касир' })
    .onConflictDoNothing();
}

export async function removeNetworkCashier(networkId: number, cashierId: number): Promise<void> {
  const db = requireDb();
  await db
    .delete(partnerCashiers)
    .where(and(eq(partnerCashiers.id, cashierId), eq(partnerCashiers.networkId, networkId)));
}

/** Telegram ID касирів відділення (лише для активного PRO-тарифу мережі). */
export async function getBranchCashierIds(branchId: number): Promise<string[]> {
  const db = getDb();
  if (!db) return [];

  const rows = await db
    .select({
      telegramId: partnerCashiers.telegramId,
      tier: networks.partnerTier,
      planUntil: networks.planUntil,
    })
    .from(branches)
    .innerJoin(networks, eq(networks.id, branches.networkId))
    .innerJoin(partnerCashiers, eq(partnerCashiers.networkId, networks.id))
    .where(eq(branches.id, branchId));

  return rows.filter((r) => isProActive(r.tier, r.planUntil)).map((r) => r.telegramId);
}

// ---------------------------------------------------------------------------
// Дашборд партнера
// ---------------------------------------------------------------------------

export interface PartnerBranchStat {
  id: number;
  address: string;
  citySlug: string;
  cityName: string;
  slug: string;
  trustScore: number;
  isVerified: boolean;
  views: number;
  routes: number;
  phones: number;
  bookings: number;
  rates: { currencyCode: string; buyRate: number; sellRate: number; updatedAt: string }[];
}

export interface PartnerBookingRow {
  code: string;
  branchAddress: string;
  currencyCode: string;
  operation: 'buy' | 'sell';
  amount: number;
  lockedRate: number;
  totalUah: number;
  customerName: string;
  customerPhone: string;
  status: 'pending' | 'confirmed' | 'declined' | 'expired';
  expiresAt: string;
  createdAt: string;
}

export interface PartnerDashboard {
  network: { id: number; name: string; slug: string; tier: 'free' | 'pro'; planUntil: string | null; isPro: boolean };
  user: { name: string; email: string };
  totals: { views: number; routes: number; phones: number; bookings: number; confirmed: number };
  branches: PartnerBranchStat[];
  bookings: PartnerBookingRow[];
  cashiers: { id: number; telegramId: string; label: string }[];
}

export async function getPartnerDashboard(
  partnerId: number,
  networkId: number
): Promise<PartnerDashboard | null> {
  const db = requireDb();
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);

  const [user] = await db.select().from(partnerUsers).where(eq(partnerUsers.id, partnerId)).limit(1);
  const [network] = await db.select().from(networks).where(eq(networks.id, networkId)).limit(1);
  if (!user || !network || user.networkId !== networkId) return null;

  const branchRows = await db
    .select({
      id: branches.id,
      address: branches.addressUk,
      slug: branches.slug,
      trustScore: branches.trustScore,
      isVerified: branches.isVerified,
      citySlug: cities.slug,
      cityName: cities.nameUk,
    })
    .from(branches)
    .innerJoin(cities, eq(cities.id, branches.cityId))
    .where(eq(branches.networkId, networkId));

  const ids = branchRows.map((b) => b.id);

  const [events, rateRows, bookingRows, cashierRows] = await Promise.all([
    ids.length
      ? db
          .select({
            branchId: analyticsEvents.branchId,
            eventType: analyticsEvents.eventType,
            count: sql<number>`count(*)::int`,
          })
          .from(analyticsEvents)
          .where(and(inArray(analyticsEvents.branchId, ids), gte(analyticsEvents.createdAt, since)))
          .groupBy(analyticsEvents.branchId, analyticsEvents.eventType)
      : Promise.resolve([]),
    ids.length
      ? db
          .select()
          .from(currentRates)
          .where(and(inArray(currentRates.branchId, ids), eq(currentRates.isQuarantined, false)))
      : Promise.resolve([]),
    ids.length
      ? db
          .select({ b: bookings, address: branches.addressUk })
          .from(bookings)
          .innerJoin(branches, eq(branches.id, bookings.branchId))
          .where(and(inArray(bookings.branchId, ids), gte(bookings.createdAt, since)))
          .orderBy(desc(bookings.createdAt))
          .limit(100)
      : Promise.resolve([]),
    db.select().from(partnerCashiers).where(eq(partnerCashiers.networkId, networkId)),
  ]);

  const stat = new Map<number, PartnerBranchStat>();
  for (const b of branchRows) {
    stat.set(b.id, {
      id: b.id,
      address: b.address,
      citySlug: b.citySlug,
      cityName: b.cityName,
      slug: b.slug,
      trustScore: b.trustScore,
      isVerified: b.isVerified,
      views: 0,
      routes: 0,
      phones: 0,
      bookings: 0,
      rates: [],
    });
  }

  for (const e of events) {
    const s = e.branchId != null ? stat.get(e.branchId) : null;
    if (!s) continue;
    if (e.eventType === 'view_branch') s.views += e.count;
    else if (e.eventType === 'open_route') s.routes += e.count;
    else if (e.eventType === 'reveal_phone') s.phones += e.count;
  }

  for (const r of rateRows) {
    stat.get(r.branchId)?.rates.push({
      currencyCode: r.currencyCode,
      buyRate: Number(r.buyRate),
      sellRate: Number(r.sellRate),
      updatedAt: r.updatedAt.toISOString(),
    });
  }

  const bookingList: PartnerBookingRow[] = bookingRows.map(({ b, address }) => {
    let status = b.status as PartnerBookingRow['status'];
    if ((status === 'pending' || status === 'confirmed') && b.expiresAt.getTime() < Date.now()) {
      status = 'expired';
    }
    const s = stat.get(b.branchId);
    if (s) s.bookings += 1;
    return {
      code: b.code,
      branchAddress: address,
      currencyCode: b.currencyCode,
      operation: b.operation as 'buy' | 'sell',
      amount: Number(b.amount),
      lockedRate: Number(b.lockedRate),
      totalUah: Number(b.totalUah),
      customerName: b.customerName,
      customerPhone: b.customerPhone,
      status,
      expiresAt: b.expiresAt.toISOString(),
      createdAt: b.createdAt.toISOString(),
    };
  });

  const branchStats = [...stat.values()].sort((a, b) => a.cityName.localeCompare(b.cityName));
  const tier = (network.partnerTier === 'pro' ? 'pro' : 'free') as 'free' | 'pro';

  return {
    network: {
      id: network.id,
      name: network.name,
      slug: network.slug,
      tier,
      planUntil: network.planUntil?.toISOString() ?? null,
      isPro: isProActive(network.partnerTier, network.planUntil),
    },
    user: { name: user.name, email: user.email },
    totals: {
      views: branchStats.reduce((s, b) => s + b.views, 0),
      routes: branchStats.reduce((s, b) => s + b.routes, 0),
      phones: branchStats.reduce((s, b) => s + b.phones, 0),
      bookings: bookingList.length,
      confirmed: bookingList.filter((b) => b.status === 'confirmed').length,
    },
    branches: branchStats,
    bookings: bookingList,
    cashiers: cashierRows.map((c) => ({ id: c.id, telegramId: c.telegramId, label: c.label })),
  };
}

/** Перевіряє, що відділення належить мережі партнера. */
export async function assertBranchInNetwork(branchId: number, networkId: number): Promise<void> {
  const db = requireDb();
  const [row] = await db
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.id, branchId), eq(branches.networkId, networkId)))
    .limit(1);
  if (!row) throw new Error('Це відділення не належить вашій мережі');
}

export async function assertBookingInNetwork(code: string, networkId: number): Promise<void> {
  const db = requireDb();
  const [row] = await db
    .select({ id: bookings.id })
    .from(bookings)
    .innerJoin(branches, eq(branches.id, bookings.branchId))
    .where(and(eq(bookings.code, code.toUpperCase()), eq(branches.networkId, networkId)))
    .limit(1);
  if (!row) throw new Error('Бронювання не знайдено');
}

/** Чи має користувач Telegram право відповідати на бронювання цього відділення. */
export async function isCashierForBranch(telegramId: string, branchId: number): Promise<boolean> {
  const ids = await getBranchCashierIds(branchId);
  return ids.includes(telegramId);
}
