import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminUrl } from '@/lib/auth';
import { createPendingComment } from '@/lib/data/articles';
import { hashClientIp } from '@/lib/ip-hash';
import { sendAdminAlert } from '@/lib/telegram';

const commentSchema = z.object({
  articleId: z.number().int().positive(),
  authorName: z.string().trim().min(2).max(60),
  content: z.string().trim().min(5).max(1500),
  website: z.string().max(0).optional(), // honeypot anti-spam
});

const hits = new Map<string, number[]>();
function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 5;
}

export async function POST(request: Request) {
  const ip = (request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: 'Забагато коментарів. Спробуйте за кілька хвилин.' },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = commentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Вкажіть ім’я (від 2 символів) та коментар (від 5 символів).' },
      { status: 400 }
    );
  }

  try {
    const ipHash = hashClientIp(request.headers.get('x-forwarded-for'));
    const created = await createPendingComment({
      articleId: parsed.data.articleId,
      authorName: parsed.data.authorName,
      content: parsed.data.content,
      ipHash,
    });

    await sendAdminAlert(
      [
        '💬 Новий коментар на модерацію',
        `Стаття: ${created.articleTitle}`,
        `Автор: ${parsed.data.authorName}`,
        `Текст: ${parsed.data.content.slice(0, 220)}`,
        `Схвалити: ${getAdminUrl()}`,
      ].join('\n')
    );

    return NextResponse.json({ ok: true, id: created.id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Помилка збереження коментаря' },
      { status: 422 }
    );
  }
}
