import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { runAutoNewsPublish } from '@/lib/news/auto-publisher';

export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
  const adminSession = await getAdminSession();

  if (!isCronAuthorized && !adminSession) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const force = Boolean(adminSession) && url.searchParams.get('force') === '1';

  const result = await runAutoNewsPublish({ force });

  if (result.published) {
    revalidatePath('/news');
    if (result.article?.slug) {
      revalidatePath(`/news/${result.article.slug}`);
    }
    revalidatePath('/sitemap.xml');
  }

  return NextResponse.json({ ok: true, ...result });
}
