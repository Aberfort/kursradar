import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { evaluateAndTriggerRateAlerts, recordRateHistorySnapshots } from '@/lib/data/repository';
import { runAllSyncAdapters } from '@/lib/scrapers/registry';
import { syncNbuRegistryIfStale } from '@/lib/scrapers/nbu-registry';
import { sendUserRateAlert } from '@/lib/telegram';

export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
  const adminSession = await getAdminSession();

  if (!isCronAuthorized && !adminSession) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const summaries = await runAllSyncAdapters();
  const nbuRegistry = await syncNbuRegistryIfStale().catch(() => ({
    checked: false,
    verifiedCount: 0,
    totalNetworks: 0,
  }));
  const history = await recordRateHistorySnapshots().catch(() => ({ inserted: 0 }));
  const triggeredAlerts = await evaluateAndTriggerRateAlerts();

  let alertsSent = 0;
  for (const alert of triggeredAlerts) {
    const ok = await sendUserRateAlert(alert);
    if (ok) alertsSent++;
  }

  revalidatePath('/', 'layout');

  return NextResponse.json({
    ok: true,
    executedAt: new Date().toISOString(),
    summaries,
    nbuRegistry,
    alertsMatched: triggeredAlerts.length,
    alertsSent,
    historySnapshots: history.inserted,
  });
}
