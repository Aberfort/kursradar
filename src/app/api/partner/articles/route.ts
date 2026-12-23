import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { networks } from '@/db/schema';
import { getAdminUrl } from '@/lib/auth';
import { createArticle, getPartnerArticles } from '@/lib/data/articles';
import { isProActive } from '@/lib/data/partners';
import { getPartnerSession } from '@/lib/partner-auth';
import { sendAdminAlert } from '@/lib/telegram';

const submitSchema = z.object({
  title: z.string().trim().min(5).max(160),
  excerpt: z.string().trim().min(10).max(360),
  content: z.string().trim().min(40).max(15000),
  category: z.enum(['market', 'tips', 'partners']).default('partners'),
  citySlug: z.string().trim().max(40).nullable().optional(),
});

export async function GET() {
  const session = await getPartnerSession();
  if (!session) {
    return NextResponse.json({ error: 'Потрібен вхід' }, { status: 401 });
  }
  const list = await getPartnerArticles(session.networkId);
  return NextResponse.json({ articles: list });
}

export async function POST(request: Request) {
  const session = await getPartnerSession();
  if (!session) {
    return NextResponse.json({ error: 'Потрібен вхід' }, { status: 401 });
  }

  const db = getDb();
  const [network] = db
    ? await db.select().from(networks).where(eq(networks.id, session.networkId)).limit(1)
    : [];

  if (!network || !isProActive(network.partnerTier, network.planUntil)) {
    return NextResponse.json(
      { error: 'Публікація статей доступна на тарифі PRO' },
      { status: 403 }
    );
  }

  const parsed = submitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Заповніть заголовок, короткий анонс і текст (від 40 символів)' },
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
      authorType: 'partner',
      authorName: network.name,
      networkId: network.id,
      status: 'pending_review',
    });

    await sendAdminAlert(
      [
        '📰 Нова стаття від PRO-партнера на модерацію',
        `Мережа: ${network.name}`,
        `Заголовок: ${article.title}`,
        `Перевірити та схвалити: ${getAdminUrl()}`,
      ].join('\n')
    );

    return NextResponse.json({ ok: true, article });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Не вдалося подати статтю' },
      { status: 500 }
    );
  }
}
