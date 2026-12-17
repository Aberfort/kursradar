import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { runDigestPublish, type DigestSlot } from '@/lib/digest';

export const maxDuration = 60;

async function handleDigestRequest(request: Request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
  const adminSession = await getAdminSession();

  if (!isCronAuthorized && !adminSession) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const slotParam = url.searchParams.get('slot');
  const requestedSlot: DigestSlot | null =
    slotParam === 'morning' || slotParam === 'evening' ? slotParam : null;

  // Ручний запуск із адмінки (або ?force=1 від адміна) ігнорує часові вікна
  const force =
    Boolean(adminSession) && (!isCronAuthorized || url.searchParams.get('force') === '1');

  const result = await runDigestPublish({ force, requestedSlot });
  return NextResponse.json(result);
}

export async function GET(request: Request) {
  return handleDigestRequest(request);
}

export async function POST(request: Request) {
  return handleDigestRequest(request);
}
