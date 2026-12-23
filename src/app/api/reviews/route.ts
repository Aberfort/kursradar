import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminUrl } from '@/lib/auth';
import { createPendingReview } from '@/lib/data/reviews';
import { hashClientIp } from '@/lib/ip-hash';
import { sendAdminAlert } from '@/lib/telegram';

const reviewSchema = z.object({
  branchId: z.number().int().positive(),
  authorName: z.string().trim().min(2).max(60),
  rating: z.number().int().min(1).max(5),
  rateMatched: z.boolean().nullable().optional(),
  comment: z.string().trim().min(10).max(1000),
  website: z.string().max(0).optional(), // honeypot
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
      { error: 'Забагато запитів. Спробуйте за кілька хвилин.' },
      { status: 429 }
    );
  }

  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Оберіть оцінку (1–5), вкажіть ім’я та текст відгуку (від 10 символів).' },
      { status: 400 }
    );
  }

  try {
    const ipHash = hashClientIp(request.headers.get('x-forwarded-for'));
    const created = await createPendingReview({
      branchId: parsed.data.branchId,
      authorName: parsed.data.authorName,
      rating: parsed.data.rating,
      rateMatched: parsed.data.rateMatched ?? null,
      comment: parsed.data.comment,
      ipHash,
    });

    const matchLabel =
      parsed.data.rateMatched === true
        ? '✅ Курс збігся'
        : parsed.data.rateMatched === false
          ? '⚠️ Курс НЕ збігся'
          : 'Без позначки курсу';

    await sendAdminAlert(
      [
        `⭐ Новий відгук (${parsed.data.rating}/5 • ${matchLabel}) на модерацію`,
        `Відділення: ${created.branchTitle}`,
        `Автор: ${parsed.data.authorName}`,
        `Текст: ${parsed.data.comment.slice(0, 220)}`,
        `Схвалити: ${getAdminUrl()}`,
      ].join('\n')
    );

    return NextResponse.json({ ok: true, id: created.id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Помилка збереження відгуку' },
      { status: 422 }
    );
  }
}
