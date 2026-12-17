import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { evaluateAndTriggerRateAlerts, recordRateHistorySnapshots } from '@/lib/data/repository';
import { runDigestCatchUpIfMissed } from '@/lib/digest';
import { runAutoNewsCatchUpIfDue } from '@/lib/news/auto-publisher';
import { runTelegramMpgNewsCatchUp } from '@/lib/news/telegram-mpg-publisher';
import { runAllSyncAdapters } from '@/lib/scrapers/registry';
import { syncNbuRegistryIfStale } from '@/lib/scrapers/nbu-registry';
import { sendUserRateAlert } from '@/lib/telegram';

export const maxDuration = 60;

async function handleSyncRates(request: Request) {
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

  // Самовідновлюваний catch-up для ранкового/вечірнього дайджесту, автостатей (сайт+Threads) та TG-новин (@mpg_finance)
  let digestCatchUp: Awaited<ReturnType<typeof runDigestCatchUpIfMissed>> = null;
  let autoNewsCatchUp: Awaited<ReturnType<typeof runAutoNewsCatchUpIfDue>> = null;
  let telegramNewsCatchUp: Awaited<ReturnType<typeof runTelegramMpgNewsCatchUp>> = null;
  if (isCronAuthorized) {
    const oidcToken = request.headers.get('x-vercel-oidc-token');
    [digestCatchUp, autoNewsCatchUp, telegramNewsCatchUp] = await Promise.all([
      runDigestCatchUpIfMissed().catch(() => null),
      runAutoNewsCatchUpIfDue(oidcToken).catch(() => null),
      runTelegramMpgNewsCatchUp(oidcToken).catch(() => null),
    ]);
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
    digestCatchUp,
    autoNewsCatchUp,
    telegramNewsCatchUp,
  });
}

export async function GET(request: Request) {
  return handleSyncRates(request);
}

export async function POST(request: Request) {
  return handleSyncRates(request);
}
