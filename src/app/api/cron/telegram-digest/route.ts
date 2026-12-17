import { NextResponse } from 'next/server';
import { getAdminSession, isSameOriginPost, isValidCronAuth } from '@/lib/auth';
import { runDigestPublish, type DigestSlot } from '@/lib/digest';

export const maxDuration = 60;

async function handleDigestRequest(request: Request, allowAdminCookie: boolean) {
  const isCronAuthorized = isValidCronAuth(request);
  const adminSession =
    allowAdminCookie && !isCronAuthorized && isSameOriginPost(request)
      ? await getAdminSession()
      : null;

  if (!isCronAuthorized && !adminSession) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const slotParam = url.searchParams.get('slot');
  const requestedSlot: DigestSlot | null =
    slotParam === 'morning' || slotParam === 'evening' ? slotParam : null;

  // Ручний POST із адмінки ігнорує часові вікна
  const force =
    Boolean(adminSession) && (!isCronAuthorized || url.searchParams.get('force') === '1');

  const result = await runDigestPublish({ force, requestedSlot });
  return NextResponse.json(result);
}

// GET використовується лише Vercel Schedules із Bearer CRON_SECRET (захист від CSRF через GET)
export async function GET(request: Request) {
  return handleDigestRequest(request, false);
}

export async function POST(request: Request) {
  return handleDigestRequest(request, true);
}
