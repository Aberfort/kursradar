import { NextResponse } from 'next/server';
import { getAdminSession, isSameOriginPost, isValidCronAuth } from '@/lib/auth';
import { fetchGscReport, formatGscTelegramReport, isGscConfigured } from '@/lib/gsc';
import { sendAdminAlert } from '@/lib/telegram';

export const maxDuration = 30;

async function handleGscReport(request: Request, allowAdminCookie: boolean) {
  const isCronAuthorized = isValidCronAuth(request);
  const adminSession =
    allowAdminCookie && !isCronAuthorized && isSameOriginPost(request)
      ? await getAdminSession()
      : null;

  if (!isCronAuthorized && !adminSession) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isGscConfigured()) {
    return NextResponse.json({
      ok: false,
      configured: false,
      message: 'GSC_SERVICE_ACCOUNT_JSON не налаштовано в env',
    });
  }

  try {
    const url = new URL(request.url);
    const days = Math.min(90, Math.max(1, Number(url.searchParams.get('days')) || 7));
    const notify = url.searchParams.get('notify') !== '0';

    const report = await fetchGscReport(days);
    if (notify) {
      await sendAdminAlert(formatGscTelegramReport(report));
    }

    return NextResponse.json({ ok: true, report });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown GSC error';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return handleGscReport(request, false);
}

export async function POST(request: Request) {
  return handleGscReport(request, true);
}
