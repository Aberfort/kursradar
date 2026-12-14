import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { runAllSyncAdapters } from '@/lib/scrapers/registry';

export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
  const adminSession = await getAdminSession();

  if (!isCronAuthorized && !adminSession) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const summaries = await runAllSyncAdapters();
  revalidatePath('/', 'layout');

  return NextResponse.json({
    ok: true,
    executedAt: new Date().toISOString(),
    summaries,
  });
}
