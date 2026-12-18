import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { branchReviews, branches, cities, networks } from '@/db/schema';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface BranchReviewDTO {
  id: number;
  branchId: number;
  branchName?: string;
  branchAddress?: string;
  branchSlug?: string;
  citySlug?: string;
  cityNameUk?: string;
  authorName: string;
  rating: number;
  rateMatched: boolean | null;
  comment: string;
  status: ReviewStatus;
  createdAt: string;
}

export async function getApprovedReviewsForBranch(branchId: number): Promise<{
  reviews: BranchReviewDTO[];
  averageRating: number | null;
  reviewCount: number;
}> {
  const db = getDb();
  if (!db) return { reviews: [], averageRating: null, reviewCount: 0 };

  const rows = await db
    .select()
    .from(branchReviews)
    .where(
      and(eq(branchReviews.branchId, branchId), eq(branchReviews.status, 'approved'))
    )
    .orderBy(desc(branchReviews.createdAt))
    .limit(50);

  const reviews: BranchReviewDTO[] = rows.map((r) => ({
    id: r.id,
    branchId: r.branchId,
    authorName: r.authorName,
    rating: r.rating,
    rateMatched: r.rateMatched ?? null,
    comment: r.comment,
    status: r.status as ReviewStatus,
    createdAt: r.createdAt.toISOString(),
  }));

  const reviewCount = reviews.length;
  const averageRating =
    reviewCount > 0
      ? Number(
          (reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1)
        )
      : null;

  return { reviews, averageRating, reviewCount };
}

export async function getLatestApprovedReviews(
  limit = 3
): Promise<BranchReviewDTO[]> {
  const db = getDb();
  if (!db) return [];

  const rows = await db
    .select({
      r: branchReviews,
      branchAddress: branches.addressUk,
      branchSlug: branches.slug,
      branchName: networks.name,
      citySlug: cities.slug,
      cityNameUk: cities.nameUk,
    })
    .from(branchReviews)
    .innerJoin(branches, eq(branches.id, branchReviews.branchId))
    .innerJoin(networks, eq(networks.id, branches.networkId))
    .innerJoin(cities, eq(cities.id, branches.cityId))
    .where(eq(branchReviews.status, 'approved'))
    .orderBy(desc(branchReviews.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.r.id,
    branchId: row.r.branchId,
    branchName: row.branchName,
    branchAddress: row.branchAddress,
    branchSlug: row.branchSlug,
    citySlug: row.citySlug,
    cityNameUk: row.cityNameUk,
    authorName: row.r.authorName,
    rating: row.r.rating,
    rateMatched: row.r.rateMatched ?? null,
    comment: row.r.comment,
    status: row.r.status as ReviewStatus,
    createdAt: row.r.createdAt.toISOString(),
  }));
}

export async function createPendingReview(input: {
  branchId: number;
  authorName: string;
  rating: number;
  rateMatched?: boolean | null;
  comment: string;
  ipHash?: string | null;
}): Promise<{ id: number; branchTitle: string }> {
  const db = getDb();
  if (!db) throw new Error('База даних недоступна');

  const [branchRow] = await db
    .select({
      id: branches.id,
      address: branches.addressUk,
      networkName: networks.name,
      cityName: cities.nameUk,
    })
    .from(branches)
    .innerJoin(networks, eq(networks.id, branches.networkId))
    .innerJoin(cities, eq(cities.id, branches.cityId))
    .where(eq(branches.id, input.branchId))
    .limit(1);

  if (!branchRow) throw new Error('Відділення не знайдено');

  const rating = Math.max(1, Math.min(5, Math.round(input.rating)));

  const [created] = await db
    .insert(branchReviews)
    .values({
      branchId: branchRow.id,
      authorName: input.authorName.trim(),
      rating,
      rateMatched: input.rateMatched ?? null,
      comment: input.comment.trim(),
      status: 'pending',
      ipHash: input.ipHash ?? null,
    })
    .returning({ id: branchReviews.id });

  return {
    id: created.id,
    branchTitle: `${branchRow.networkName} (${branchRow.cityName}, ${branchRow.address})`,
  };
}

export async function getAllReviewsAdmin(): Promise<BranchReviewDTO[]> {
  const db = getDb();
  if (!db) return [];

  const rows = await db
    .select({
      r: branchReviews,
      branchAddress: branches.addressUk,
      branchSlug: branches.slug,
      branchName: networks.name,
      citySlug: cities.slug,
      cityNameUk: cities.nameUk,
    })
    .from(branchReviews)
    .innerJoin(branches, eq(branches.id, branchReviews.branchId))
    .innerJoin(networks, eq(networks.id, branches.networkId))
    .innerJoin(cities, eq(cities.id, branches.cityId))
    .orderBy(desc(branchReviews.createdAt))
    .limit(100);

  const list: BranchReviewDTO[] = rows.map((row) => ({
    id: row.r.id,
    branchId: row.r.branchId,
    branchName: row.branchName,
    branchAddress: row.branchAddress,
    branchSlug: row.branchSlug,
    citySlug: row.citySlug,
    cityNameUk: row.cityNameUk,
    authorName: row.r.authorName,
    rating: row.r.rating,
    rateMatched: row.r.rateMatched ?? null,
    comment: row.r.comment,
    status: row.r.status as ReviewStatus,
    createdAt: row.r.createdAt.toISOString(),
  }));

  return list.sort((a, b) => {
    const ap = a.status === 'pending' ? 0 : 1;
    const bp = b.status === 'pending' ? 0 : 1;
    return ap - bp;
  });
}

export async function moderateReview(input: {
  id: number;
  action: 'approve' | 'reject' | 'delete';
}): Promise<{ citySlug: string; branchSlug: string } | null> {
  const db = getDb();
  if (!db) throw new Error('База даних недоступна');

  const [row] = await db
    .select({ citySlug: cities.slug, branchSlug: branches.slug })
    .from(branchReviews)
    .innerJoin(branches, eq(branches.id, branchReviews.branchId))
    .innerJoin(cities, eq(cities.id, branches.cityId))
    .where(eq(branchReviews.id, input.id))
    .limit(1);

  if (input.action === 'delete') {
    await db.delete(branchReviews).where(eq(branchReviews.id, input.id));
    return row ?? null;
  }

  await db
    .update(branchReviews)
    .set({
      status: input.action === 'approve' ? 'approved' : 'rejected',
      moderatedAt: new Date(),
    })
    .where(eq(branchReviews.id, input.id));

  return row ?? null;
}
