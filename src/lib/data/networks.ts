import { and, eq, inArray } from 'drizzle-orm';
import { getDb } from '@/db';
import { branches, cities, currentRates, networks } from '@/db/schema';
import type { CurrencyCode } from '@/db/seed-data';

export interface NetworkSummaryDTO {
  id: number;
  slug: string;
  name: string;
  legalEntity: string | null;
  website: string | null;
  nbuRegistryVerified: boolean;
  nbuRegistryCheckedAt: string | null;
  branchCount: number;
  cityCount: number;
  latestUpdatedAt: string | null;
}

export interface NetworkBranchRowDTO {
  id: number;
  slug: string;
  citySlug: string;
  cityNameUk: string;
  addressUk: string;
  landmarkUk: string | null;
  phone: string | null;
  rates: Array<{
    currencyCode: CurrencyCode;
    buyRate: number;
    sellRate: number;
    wholesaleBuyRate: number | null;
    wholesaleSellRate: number | null;
    wholesaleMinAmount: number;
    updatedAt: string;
  }>;
}

export interface NetworkDetailDTO extends NetworkSummaryDTO {
  branches: NetworkBranchRowDTO[];
}

export async function getAllNetworksWithStats(): Promise<NetworkSummaryDTO[]> {
  const db = getDb();
  if (!db) return [];

  const [netRows, branchRows, rateRows] = await Promise.all([
    db.select().from(networks),
    db
      .select({
        id: branches.id,
        networkId: branches.networkId,
        cityId: branches.cityId,
      })
      .from(branches)
      .where(eq(branches.isActive, true)),
    db
      .select({
        branchId: currentRates.branchId,
        updatedAt: currentRates.updatedAt,
      })
      .from(currentRates)
      .where(eq(currentRates.isQuarantined, false)),
  ]);

  const latestByBranch = new Map<number, number>();
  for (const r of rateRows) {
    const t = r.updatedAt.getTime();
    if (t > (latestByBranch.get(r.branchId) ?? 0)) {
      latestByBranch.set(r.branchId, t);
    }
  }

  return netRows
    .map((n) => {
      const nb = branchRows.filter((b) => b.networkId === n.id);
      const cityIds = new Set(nb.map((b) => b.cityId));
      let maxUpdated = 0;
      for (const b of nb) {
        const t = latestByBranch.get(b.id) ?? 0;
        if (t > maxUpdated) maxUpdated = t;
      }
      return {
        id: n.id,
        slug: n.slug,
        name: n.name,
        legalEntity: n.legalEntity,
        website: n.website,
        nbuRegistryVerified: n.nbuRegistryVerified,
        nbuRegistryCheckedAt: n.nbuRegistryCheckedAt
          ? n.nbuRegistryCheckedAt.toISOString()
          : null,
        branchCount: nb.length,
        cityCount: cityIds.size,
        latestUpdatedAt: maxUpdated > 0 ? new Date(maxUpdated).toISOString() : null,
      };
    })
    .filter((n) => n.branchCount > 0)
    .sort((a, b) => b.branchCount - a.branchCount);
}

export async function getNetworkDetailBySlug(
  slug: string
): Promise<NetworkDetailDTO | null> {
  const db = getDb();
  if (!db) return null;

  const [net] = await db
    .select()
    .from(networks)
    .where(eq(networks.slug, slug.toLowerCase()))
    .limit(1);

  if (!net) return null;

  const branchRows = await db
    .select({
      id: branches.id,
      slug: branches.slug,
      citySlug: cities.slug,
      cityNameUk: cities.nameUk,
      addressUk: branches.addressUk,
      landmarkUk: branches.landmarkUk,
      phone: branches.phone,
    })
    .from(branches)
    .innerJoin(cities, eq(cities.id, branches.cityId))
    .where(and(eq(branches.networkId, net.id), eq(branches.isActive, true)));

  if (branchRows.length === 0) return null;

  const branchIds = branchRows.map((b) => b.id);
  const allRates = await db
    .select()
    .from(currentRates)
    .where(
      and(
        inArray(currentRates.branchId, branchIds),
        eq(currentRates.isQuarantined, false)
      )
    );

  const ratesByBranch = new Map<number, NetworkBranchRowDTO['rates']>();
  let maxUpdated = 0;

  for (const r of allRates) {
    const t = r.updatedAt.getTime();
    if (t > maxUpdated) maxUpdated = t;
    const arr = ratesByBranch.get(r.branchId) ?? [];
    arr.push({
      currencyCode: r.currencyCode as CurrencyCode,
      buyRate: Number(r.buyRate),
      sellRate: Number(r.sellRate),
      wholesaleBuyRate: r.wholesaleBuyRate ? Number(r.wholesaleBuyRate) : null,
      wholesaleSellRate: r.wholesaleSellRate ? Number(r.wholesaleSellRate) : null,
      wholesaleMinAmount: r.wholesaleMinAmount ?? 1000,
      updatedAt: r.updatedAt.toISOString(),
    });
    ratesByBranch.set(r.branchId, arr);
  }

  const citySlugs = new Set(branchRows.map((b) => b.citySlug));

  return {
    id: net.id,
    slug: net.slug,
    name: net.name,
    legalEntity: net.legalEntity,
    website: net.website,
    nbuRegistryVerified: net.nbuRegistryVerified,
    nbuRegistryCheckedAt: net.nbuRegistryCheckedAt
      ? net.nbuRegistryCheckedAt.toISOString()
      : null,
    branchCount: branchRows.length,
    cityCount: citySlugs.size,
    latestUpdatedAt: maxUpdated > 0 ? new Date(maxUpdated).toISOString() : null,
    branches: branchRows.map((b) => ({
      ...b,
      rates: ratesByBranch.get(b.id) ?? [],
    })),
  };
}
