import { NextResponse } from 'next/server';
import { getAdminSession, isSameOriginPost, isValidCronAuth } from '@/lib/auth';
import { runTelegramMpgNewsPublish } from '@/lib/news/telegram-mpg-publisher';

export const maxDuration = 60;

async function handleTelegramNews(request: Request, allowAdminCookie: boolean) {
  const isCronAuthorized = isValidCronAuth(request);
  const adminSession =
    allowAdminCookie && !isCronAuthorized && isSameOriginPost(request)
      ? await getAdminSession()
      : null;

  if (!isCronAuthorized && !adminSession) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const force =
    Boolean(adminSession) && (!isCronAuthorized || url.searchParams.get('force') === '1');
  const oidcToken = request.headers.get('x-vercel-oidc-token');

  const result = await runTelegramMpgNewsPublish({ force, oidcToken });
  return NextResponse.json(result);
}

// GET використовується лише Vercel Schedules із Bearer CRON_SECRET (захист від CSRF через GET)
export async function GET(request: Request) {
  return handleTelegramNews(request, false);
}

export async function POST(request: Request) {
  return handleTelegramNews(request, true);
}
