import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAdminSession, isSameOriginPost, isValidCronAuth } from '@/lib/auth';
import { runAutoNewsPublish } from '@/lib/news/auto-publisher';

export const maxDuration = 60;

async function handleSyncNews(request: Request, allowAdminCookie: boolean) {
  const isCronAuthorized = isValidCronAuth(request);
  const adminSession =
    allowAdminCookie && !isCronAuthorized && isSameOriginPost(request)
      ? await getAdminSession()
      : null;

  if (!isCronAuthorized && !adminSession) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const force = Boolean(adminSession) && url.searchParams.get('force') === '1';
  const autoPublish = url.searchParams.get('moderate') !== '1';
  const oidcToken = request.headers.get('x-vercel-oidc-token');

  const result = await runAutoNewsPublish({
    force,
    autoPublish,
    oidcToken,
  });

  if (result.published) {
    revalidatePath('/');
    revalidatePath('/news');
    if (result.article?.slug) {
      revalidatePath(`/news/${result.article.slug}`);
    }
    revalidatePath('/sitemap.xml');
  }

  return NextResponse.json({ ok: true, ...result });
}

// GET використовується лише Vercel Schedules із Bearer CRON_SECRET (захист від CSRF через GET)
export async function GET(request: Request) {
  return handleSyncNews(request, false);
}

export async function POST(request: Request) {
  return handleSyncNews(request, true);
}
