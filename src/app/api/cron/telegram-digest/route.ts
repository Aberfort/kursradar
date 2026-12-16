import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getCityMarketSummaries } from '@/lib/data/city-summaries';
import { getBenchmarks } from '@/lib/data/repository';
import { sendChannelPost } from '@/lib/telegram';
import { formatMorningThreadsPost, publishThreadsPostWithReply } from '@/lib/threads';
import { formatRate } from '@/lib/utils';

export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
  const adminSession = await getAdminSession();

  if (!isCronAuthorized && !adminSession) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [{ summaries }, benchmarks] = await Promise.all([
    getCityMarketSummaries(),
    getBenchmarks(),
  ]);

  const nbuUsd = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'USD');
  const nbuEur = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'EUR');

  const top5 = summaries.slice(0, 5);
  const nowKyiv = new Date().toLocaleTimeString('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Kyiv',
  });

  const lines = [
    `📊 КурсРадар — дайджест готівкових курсів (${nowKyiv})`,
    '',
    nbuUsd
      ? `🏛 НБУ: USD ${formatRate(nbuUsd.buyRate)} ₴${nbuEur ? ` • EUR ${formatRate(nbuEur.buyRate)} ₴` : ''}`
      : '',
    '',
    '💵 Найкращий готівковий USD (купівля / продаж):',
    ...top5.map(
      (s) =>
        `• ${s.city.nameUk}: ${s.bestUsdBuy ? formatRate(s.bestUsdBuy) : '—'} / ${s.bestUsdSell ? formatRate(s.bestUsdSell) : '—'} ₴`
    ),
    '',
    '🗺 Усі 20 міст, карта та запит на підтвердження курсу:',
    'https://kursradar.com.ua',
  ].filter((l, i, arr) => !(l === '' && arr[i - 1] === ''));

  const result = await sendChannelPost(lines.join('\n'));

  const kyiv = summaries.find((s) => s.city.slug === 'kyiv');
  const threadsPost = formatMorningThreadsPost({
    nbuUsd: nbuUsd?.buyRate ?? null,
    nbuEur: nbuEur?.buyRate ?? null,
    kyivBuy: kyiv?.bestUsdBuy ?? null,
    kyivSell: kyiv?.bestUsdSell ?? null,
    topCities: top5.map((s) => ({
      nameUk: s.city.nameUk,
      bestUsdBuy: s.bestUsdBuy,
      bestUsdSell: s.bestUsdSell,
    })),
  });
  const threadsResult = await publishThreadsPostWithReply(threadsPost).catch(() => ({
    sent: false,
    reason: 'Threads error',
  }));

  return NextResponse.json({ ok: true, ...result, threads: threadsResult });
}
