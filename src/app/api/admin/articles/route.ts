import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth';
import {
  createArticle,
  getAllArticlesAdmin,
  moderateArticle,
} from '@/lib/data/articles';
import { sendChannelArticlePost } from '@/lib/telegram';
import { formatArticleThreadsConversation, publishThreadsConversation } from '@/lib/threads';

export const maxDuration = 60;

const createSchema = z.object({
  title: z.string().trim().min(5).max(160),
  excerpt: z.string().trim().min(10).max(360),
  content: z.string().trim().min(30).max(20000),
  category: z.enum(['market', 'nbu', 'tips', 'partners']).default('market'),
  citySlug: z.string().trim().max(40).nullable().optional(),
  imageUrl: z
    .string()
    .trim()
    .url()
    .max(1000)
    .refine((v) => v.startsWith('https://'), 'URL зображення має починатися з https://')
    .nullable()
    .optional()
    .or(z.literal('')),
  publishNow: z.boolean().default(true),
});

const moderateSchema = z.object({
  id: z.number().int().positive(),
  action: z.enum(['publish', 'reject', 'unpublish', 'delete', 'post_telegram', 'post_threads']),
  moderationNote: z.string().trim().max(300).nullable().optional(),
});

async function postArticleToChannel(article: {
  title: string;
  excerpt: string;
  content?: string;
  slug: string;
  imageUrl?: string | null;
}) {
  return sendChannelArticlePost(article);
}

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
      imageUrl: parsed.data.imageUrl || null,
      status: parsed.data.publishNow ? 'published' : 'draft',
    });

    let channelSent = false;
    let threadsSent = false;
    if (parsed.data.publishNow) {
      const [tg, th] = await Promise.all([
        postArticleToChannel(article).catch(() => ({ sent: false })),
        publishThreadsConversation(formatArticleThreadsConversation(article)).catch(() => ({
          sent: false,
        })),
      ]);
      channelSent = tg.sent;
      threadsSent = th.sent;
    }

    revalidatePath('/news');
    revalidatePath(`/news/${article.slug}`);
    revalidatePath('/sitemap.xml');
    return NextResponse.json({ ok: true, article, channelSent, threadsSent });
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
    if (parsed.data.action === 'post_telegram') {
      const all = await getAllArticlesAdmin();
      const target = all.find((a) => a.id === parsed.data.id);
      if (!target) {
        return NextResponse.json({ error: 'Статтю не знайдено' }, { status: 404 });
      }
      const tg = await postArticleToChannel(target);
      return NextResponse.json({ ok: true, channelSent: tg.sent, reason: tg.reason });
    }

    if (parsed.data.action === 'post_threads') {
      const all = await getAllArticlesAdmin();
      const target = all.find((a) => a.id === parsed.data.id);
      if (!target) {
        return NextResponse.json({ error: 'Статтю не знайдено' }, { status: 404 });
      }
      const th = await publishThreadsConversation(formatArticleThreadsConversation(target));
      return NextResponse.json({ ok: true, threadsSent: th.sent, reason: th.reason });
    }

    await moderateArticle({
      id: parsed.data.id,
      action: parsed.data.action,
      moderationNote: parsed.data.moderationNote,
    });

    let channelSent = false;
    let threadsSent = false;
    if (parsed.data.action === 'publish') {
      const all = await getAllArticlesAdmin();
      const target = all.find((a) => a.id === parsed.data.id);
      if (target) {
        const [tg, th] = await Promise.all([
          postArticleToChannel(target).catch(() => ({ sent: false })),
          publishThreadsConversation(formatArticleThreadsConversation(target)).catch(() => ({
            sent: false,
          })),
        ]);
        channelSent = tg.sent;
        threadsSent = th.sent;
      }
    }

    revalidatePath('/news');
    revalidatePath('/sitemap.xml');
    return NextResponse.json({ ok: true, channelSent, threadsSent });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Помилка модерації' },
      { status: 500 }
    );
  }
}
