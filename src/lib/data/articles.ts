import { and, asc, desc, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { articleComments, articles, networks } from '@/db/schema';

export type ArticleCategory = 'market' | 'nbu' | 'tips' | 'partners';
export type ArticleStatus = 'draft' | 'pending_review' | 'published' | 'rejected';

export const ARTICLE_CATEGORIES: Record<ArticleCategory, string> = {
  market: 'Аналітика ринку',
  nbu: 'Рішення НБУ',
  tips: 'Поради щодо обміну',
  partners: 'Новини партнерів',
};

export interface ArticleDTO {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: ArticleCategory;
  citySlug: string | null;
  authorType: 'admin' | 'partner';
  authorName: string;
  networkId: number | null;
  networkName: string | null;
  status: ArticleStatus;
  moderationNote: string | null;
  sourceUrl: string | null;
  sourceName: string | null;
  imageUrl: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const UK_TO_LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh',
  з: 'z', и: 'y', і: 'i', ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n',
  о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'shch', ю: 'yu', я: 'ya', ь: '', "'": '', '’': '',
};

export function slugifyUk(input: string): string {
  const translit = input
    .toLowerCase()
    .split('')
    .map((ch) => (ch in UK_TO_LATIN ? UK_TO_LATIN[ch] : ch))
    .join('');

  const cleaned = translit
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);

  return cleaned || `article-${Date.now()}`;
}

function mapRow(
  row: typeof articles.$inferSelect,
  networkName: string | null
): ArticleDTO {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    content: row.content,
    category: (row.category as ArticleCategory) || 'market',
    citySlug: row.citySlug,
    authorType: (row.authorType as 'admin' | 'partner') || 'admin',
    authorName: row.authorName,
    networkId: row.networkId,
    networkName,
    status: (row.status as ArticleStatus) || 'draft',
    moderationNote: row.moderationNote,
    sourceUrl: row.sourceUrl,
    sourceName: row.sourceName,
    imageUrl: row.imageUrl,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getPublishedArticles(category?: string): Promise<ArticleDTO[]> {
  const db = getDb();
  if (!db) return [];

  const conds = [eq(articles.status, 'published')];
  if (category && category in ARTICLE_CATEGORIES) {
    conds.push(eq(articles.category, category));
  }

  const rows = await db
    .select({ a: articles, networkName: networks.name })
    .from(articles)
    .leftJoin(networks, eq(networks.id, articles.networkId))
    .where(and(...conds))
    .orderBy(desc(articles.publishedAt), desc(articles.createdAt))
    .limit(60);

  return rows.map((r) => mapRow(r.a, r.networkName));
}

export async function getPublishedArticleBySlug(slug: string): Promise<ArticleDTO | null> {
  const db = getDb();
  if (!db) return null;

  const [row] = await db
    .select({ a: articles, networkName: networks.name })
    .from(articles)
    .leftJoin(networks, eq(networks.id, articles.networkId))
    .where(and(eq(articles.slug, slug.toLowerCase()), eq(articles.status, 'published')))
    .limit(1);

  return row ? mapRow(row.a, row.networkName) : null;
}

export async function getAllArticlesAdmin(): Promise<ArticleDTO[]> {
  const db = getDb();
  if (!db) return [];

  const rows = await db
    .select({ a: articles, networkName: networks.name })
    .from(articles)
    .leftJoin(networks, eq(networks.id, articles.networkId))
    .orderBy(desc(articles.createdAt))
    .limit(100);

  const list = rows.map((r) => mapRow(r.a, r.networkName));
  // Черга на модерацію завжди зверху
  return list.sort((a, b) => {
    const aPend = a.status === 'pending_review' ? 0 : 1;
    const bPend = b.status === 'pending_review' ? 0 : 1;
    return aPend - bPend;
  });
}

export async function getPartnerArticles(networkId: number): Promise<ArticleDTO[]> {
  const db = getDb();
  if (!db) return [];

  const rows = await db
    .select({ a: articles, networkName: networks.name })
    .from(articles)
    .leftJoin(networks, eq(networks.id, articles.networkId))
    .where(eq(articles.networkId, networkId))
    .orderBy(desc(articles.createdAt))
    .limit(50);

  return rows.map((r) => mapRow(r.a, r.networkName));
}

async function ensureUniqueSlug(base: string): Promise<string> {
  const db = getDb();
  if (!db) return base;

  let candidate = base;
  for (let i = 0; i < 6; i++) {
    const [exists] = await db
      .select({ id: articles.id })
      .from(articles)
      .where(eq(articles.slug, candidate))
      .limit(1);
    if (!exists) return candidate;
    candidate = `${base}-${Math.floor(100 + Math.random() * 900)}`;
  }
  return `${base}-${Date.now()}`;
}

export async function createArticle(input: {
  title: string;
  excerpt: string;
  content: string;
  category: ArticleCategory;
  citySlug?: string | null;
  authorType: 'admin' | 'partner';
  authorName: string;
  networkId?: number | null;
  status: ArticleStatus;
  sourceUrl?: string | null;
  sourceName?: string | null;
  imageUrl?: string | null;
}): Promise<ArticleDTO> {
  const db = getDb();
  if (!db) throw new Error('База даних недоступна');

  const slug = await ensureUniqueSlug(slugifyUk(input.title));
  const now = new Date();

  const [created] = await db
    .insert(articles)
    .values({
      slug,
      title: input.title.trim(),
      excerpt: input.excerpt.trim(),
      content: input.content.trim(),
      category: input.category,
      citySlug: input.citySlug?.trim() || null,
      authorType: input.authorType,
      authorName: input.authorName.trim(),
      networkId: input.networkId ?? null,
      status: input.status,
      sourceUrl: input.sourceUrl ?? null,
      sourceName: input.sourceName ?? null,
      imageUrl: input.imageUrl?.trim() || null,
      publishedAt: input.status === 'published' ? now : null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return mapRow(created, null);
}

export async function moderateArticle(input: {
  id: number;
  action: 'publish' | 'reject' | 'unpublish' | 'delete';
  moderationNote?: string | null;
}): Promise<void> {
  const db = getDb();
  if (!db) throw new Error('База даних недоступна');

  if (input.action === 'delete') {
    await db.delete(articles).where(eq(articles.id, input.id));
    return;
  }

  const now = new Date();
  if (input.action === 'publish') {
    await db
      .update(articles)
      .set({
        status: 'published',
        moderationNote: input.moderationNote?.trim() || null,
        publishedAt: now,
        updatedAt: now,
      })
      .where(eq(articles.id, input.id));
    return;
  }

  if (input.action === 'reject') {
    await db
      .update(articles)
      .set({
        status: 'rejected',
        moderationNote:
          input.moderationNote?.trim() || 'Статтю відхилено модератором',
        updatedAt: now,
      })
      .where(eq(articles.id, input.id));
    return;
  }

  await db
    .update(articles)
    .set({
      status: 'draft',
      updatedAt: now,
    })
    .where(eq(articles.id, input.id));
}

// ---------------------------------------------------------------------------
// Коментарі до статей із премодерацією (article_comments)
// ---------------------------------------------------------------------------

export type CommentStatus = 'pending' | 'approved' | 'rejected';

export interface ArticleCommentDTO {
  id: number;
  articleId: number;
  articleTitle?: string;
  articleSlug?: string;
  authorName: string;
  content: string;
  status: CommentStatus;
  createdAt: string;
}

export async function getApprovedCommentsForArticle(
  articleId: number
): Promise<ArticleCommentDTO[]> {
  const db = getDb();
  if (!db) return [];

  const rows = await db
    .select()
    .from(articleComments)
    .where(
      and(
        eq(articleComments.articleId, articleId),
        eq(articleComments.status, 'approved')
      )
    )
    .orderBy(asc(articleComments.createdAt))
    .limit(100);

  return rows.map((r) => ({
    id: r.id,
    articleId: r.articleId,
    authorName: r.authorName,
    content: r.content,
    status: r.status as CommentStatus,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createPendingComment(input: {
  articleId: number;
  authorName: string;
  content: string;
  ipHash?: string | null;
}): Promise<{ id: number; articleTitle: string; articleSlug: string }> {
  const db = getDb();
  if (!db) throw new Error('База даних недоступна');

  const [art] = await db
    .select({ id: articles.id, title: articles.title, slug: articles.slug })
    .from(articles)
    .where(and(eq(articles.id, input.articleId), eq(articles.status, 'published')))
    .limit(1);

  if (!art) throw new Error('Статтю не знайдено');

  const [created] = await db
    .insert(articleComments)
    .values({
      articleId: art.id,
      authorName: input.authorName.trim(),
      content: input.content.trim(),
      status: 'pending',
      ipHash: input.ipHash ?? null,
    })
    .returning({ id: articleComments.id });

  return { id: created.id, articleTitle: art.title, articleSlug: art.slug };
}

export async function getAllCommentsAdmin(): Promise<ArticleCommentDTO[]> {
  const db = getDb();
  if (!db) return [];

  const rows = await db
    .select({
      c: articleComments,
      articleTitle: articles.title,
      articleSlug: articles.slug,
    })
    .from(articleComments)
    .innerJoin(articles, eq(articles.id, articleComments.articleId))
    .orderBy(desc(articleComments.createdAt))
    .limit(100);

  const list = rows.map((r) => ({
    id: r.c.id,
    articleId: r.c.articleId,
    articleTitle: r.articleTitle,
    articleSlug: r.articleSlug,
    authorName: r.c.authorName,
    content: r.c.content,
    status: r.c.status as CommentStatus,
    createdAt: r.c.createdAt.toISOString(),
  }));

  return list.sort((a, b) => {
    const ap = a.status === 'pending' ? 0 : 1;
    const bp = b.status === 'pending' ? 0 : 1;
    return ap - bp;
  });
}

export async function moderateComment(input: {
  id: number;
  action: 'approve' | 'reject' | 'delete';
}): Promise<string | null> {
  const db = getDb();
  if (!db) throw new Error('База даних недоступна');

  const [row] = await db
    .select({ slug: articles.slug })
    .from(articleComments)
    .innerJoin(articles, eq(articles.id, articleComments.articleId))
    .where(eq(articleComments.id, input.id))
    .limit(1);

  if (input.action === 'delete') {
    await db.delete(articleComments).where(eq(articleComments.id, input.id));
    return row?.slug ?? null;
  }

  await db
    .update(articleComments)
    .set({
      status: input.action === 'approve' ? 'approved' : 'rejected',
      moderatedAt: new Date(),
    })
    .where(eq(articleComments.id, input.id));

  return row?.slug ?? null;
}
