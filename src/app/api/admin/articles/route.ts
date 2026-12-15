import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth';
import {
  createArticle,
  getAllArticlesAdmin,
  moderateArticle,
} from '@/lib/data/articles';

const createSchema = z.object({
  title: z.string().trim().min(5).max(160),
  excerpt: z.string().trim().min(10).max(360),
  content: z.string().trim().min(30).max(20000),
  category: z.enum(['market', 'nbu', 'tips', 'partners']).default('market'),
  citySlug: z.string().trim().max(40).nullable().optional(),
  publishNow: z.boolean().default(true),
});

const moderateSchema = z.object({
  id: z.number().int().positive(),
  action: z.enum(['publish', 'reject', 'unpublish', 'delete']),
  moderationNote: z.string().trim().max(300).nullable().optional(),
});

export async function GET() {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const list = await getAllArticlesAdmin();
  return NextResponse.json({ articles: list });
}

export async function POST(request: Request) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Перевірте заголовок, анонс (мін. 10 симв.) та текст (мін. 30 симв.)' },
      { status: 400 }
    );
  }

  try {
    const article = await createArticle({
      title: parsed.data.title,
      excerpt: parsed.data.excerpt,
      content: parsed.data.content,
      category: parsed.data.category,
      citySlug: parsed.data.citySlug || null,
      authorType: 'admin',
      authorName: 'Редакція КурсРадар',
      status: parsed.data.publishNow ? 'published' : 'draft',
    });

    revalidatePath('/news');
    revalidatePath(`/news/${article.slug}`);
    revalidatePath('/sitemap.xml');
    return NextResponse.json({ ok: true, article });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Помилка створення статті' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const parsed = moderateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Невірні параметри модерації' }, { status: 400 });
  }

  try {
    await moderateArticle(parsed.data);
    revalidatePath('/news');
    revalidatePath('/sitemap.xml');
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Помилка модерації' },
      { status: 500 }
    );
  }
}
