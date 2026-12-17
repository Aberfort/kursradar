import { and, asc, desc, eq, gte, like } from 'drizzle-orm';
import { getDb } from '@/db';
import { rateHistory, syncLogs } from '@/db/schema';
import { getCityMarketSummaries } from '@/lib/data/city-summaries';
import { getBenchmarks, recordSyncLog } from '@/lib/data/repository';
import { escapeTelegramHtml, sendChannelPost } from '@/lib/telegram';
import {
  formatDigestThreadsConversation,
  publishThreadsConversation,
  type ThreadsPublishResult,
} from '@/lib/threads';
import { formatRate } from '@/lib/utils';

export type DigestSlot = 'morning' | 'evening';

export interface KyivClock {
  dateKey: string; // YYYY-MM-DD in Europe/Kyiv
  timeLabel: string; // HH:MM in Europe/Kyiv
  hour: number;
  minute: number;
  totalMinutes: number;
}

export function getKyivClock(now = new Date()): KyivClock {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = Number(get('hour'));
  const minute = Number(get('minute'));

  return {
    dateKey: `${year}-${month}-${day}`,
    timeLabel: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
  };
}

/**
 * Визначає дозволене вікно публікації дайджесту за київським часом:
 * - Ранковий дайджест: 08:30 – 11:45 (510..705 хв)
 * - Вечірній дайджест: 17:30 – 20:45 (1050..1245 хв)
 * Усі нічні/пізні спрацювання (наприклад, затримані GitHub Actions о 23:45) блокуються!
 */
export function resolveDigestSlot(
  clock: KyivClock,
  options?: { force?: boolean; requestedSlot?: DigestSlot | null }
): DigestSlot | null {
  if (options?.requestedSlot === 'morning' || options?.requestedSlot === 'evening') {
    if (options.force) return options.requestedSlot;
  }

  const m = clock.totalMinutes;
  if (m >= 8 * 60 + 30 && m <= 11 * 60 + 45) {
    return 'morning';
  }
  if (m >= 17 * 60 + 30 && m <= 20 * 60 + 45) {
    return 'evening';
  }

  if (options?.force) {
    return clock.hour < 15 ? 'morning' : 'evening';
  }

  return null;
}

async function wasDigestAlreadySentToday(slot: DigestSlot, dateKey: string): Promise<boolean> {
  const db = getDb();
  if (!db) return false;

  const adapterKey = `digest_${slot}`;
  const recent = await db
    .select({ id: syncLogs.id })
    .from(syncLogs)
    .where(
      and(
        eq(syncLogs.adapterKey, adapterKey),
        eq(syncLogs.status, 'success'),
        like(syncLogs.message, `[${dateKey}]%`)
      )
    )
    .orderBy(desc(syncLogs.executedAt))
    .limit(1);

  return recent.length > 0;
}

async function getMorningKyivSellRate(): Promise<number | null> {
  const db = getDb();
  if (!db) return null;

  const twelveHoursAgo = new Date(Date.now() - 14 * 3600 * 1000);
  const [earliest] = await db
    .select({ bestSell: rateHistory.bestSell })
    .from(rateHistory)
    .where(
      and(
        eq(rateHistory.citySlug, 'kyiv'),
        eq(rateHistory.currencyCode, 'USD'),
        gte(rateHistory.capturedAt, twelveHoursAgo)
      )
    )
    .orderBy(asc(rateHistory.capturedAt))
    .limit(1);

  return earliest ? Number(earliest.bestSell) : null;
}

export interface DigestRunResult {
  ok: boolean;
  sent: boolean;
  skipped?: boolean;
  slot?: DigestSlot;
  reason?: string;
  kyivTime: string;
  threads?: ThreadsPublishResult;
}

export async function runDigestPublish(options?: {
  force?: boolean;
  requestedSlot?: DigestSlot | null;
}): Promise<DigestRunResult> {
  const clock = getKyivClock();
  const slot = resolveDigestSlot(clock, options);

  if (!slot) {
    return {
      ok: true,
      sent: false,
      skipped: true,
      kyivTime: `${clock.dateKey} ${clock.timeLabel}`,
      reason: `Поза дозволеним вікном дайджесту (${clock.timeLabel} за Києвом; дозволено 08:30–11:45 та 17:30–20:45, нічні публікації заблоковано)`,
    };
  }

  if (!options?.force) {
    const alreadySent = await wasDigestAlreadySentToday(slot, clock.dateKey).catch(() => false);
    if (alreadySent) {
      return {
        ok: true,
        sent: false,
        skipped: true,
        slot,
        kyivTime: `${clock.dateKey} ${clock.timeLabel}`,
        reason: `${slot === 'morning' ? 'Ранковий' : 'Вечірній'} дайджест за ${clock.dateKey} вже було опубліковано`,
      };
    }
  }

  const [{ summaries }, benchmarks, morningKyivSell] = await Promise.all([
    getCityMarketSummaries(),
    getBenchmarks(),
    slot === 'evening' ? getMorningKyivSellRate().catch(() => null) : Promise.resolve(null),
  ]);

  const nbuUsd = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'USD');
  const nbuEur = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'EUR');
  const privatUsd = benchmarks.find(
    (b) => b.providerKey === 'privatbank' && b.currencyCode === 'USD'
  );

  const top5 = summaries.slice(0, 5);
  const kyiv = summaries.find((s) => s.city.slug === 'kyiv');
  const isEvening = slot === 'evening';

  const headerLine = isEvening
    ? `🌙 <b>КурсРадар — вечірній підсумок курсів (${clock.timeLabel})</b>`
    : `☀️ <b>КурсРадар — ранковий дайджест курсів (${clock.timeLabel})</b>`;

  const deltaKop =
    isEvening && kyiv?.bestUsdSell && morningKyivSell
      ? Math.round((kyiv.bestUsdSell - morningKyivSell) * 100)
      : null;

  const deltaLine =
    isEvening && deltaKop !== null
      ? deltaKop === 0
        ? '📈 Динаміка за день у Києві: без змін з ранку'
        : `📈 Динаміка за день у Києві: ${deltaKop > 0 ? `+${deltaKop}` : deltaKop} коп. з ранку`
      : '';

  const lines = [
    headerLine,
    '',
    nbuUsd
      ? `🏛 <b>НБУ:</b> USD ${formatRate(nbuUsd.buyRate)} ₴${nbuEur ? ` • EUR ${formatRate(nbuEur.buyRate)} ₴` : ''}`
      : '',
    privatUsd
      ? `🏦 <b>ПриватБанк (готівка):</b> USD ${formatRate(privatUsd.buyRate)} / ${formatRate(privatUsd.sellRate)} ₴`
      : '',
    deltaLine,
    '',
    '💵 <b>Найкращий готівковий USD (купівля / продаж):</b>',
    ...top5.map(
      (s) =>
        `• <b>${escapeTelegramHtml(s.city.nameUk)}:</b> ${s.bestUsdBuy ? formatRate(s.bestUsdBuy) : '—'} / ${s.bestUsdSell ? formatRate(s.bestUsdSell) : '—'} ₴`
    ),
    kyiv?.bestEurBuy && kyiv?.bestEurSell
      ? `\n💶 <b>Готівковий EUR (Київ):</b> ${formatRate(kyiv.bestEurBuy)} / ${formatRate(kyiv.bestEurSell)} ₴`
      : '',
    '',
    '🗺 <a href="https://kursradar.com.ua">Усі 20 міст, карта поруч та індекс актуальності →</a>',
  ].filter((l, i, arr) => !(l === '' && (i === 0 || arr[i - 1] === '')));

  const [tgResult, threadsResult] = await Promise.all([
    sendChannelPost(lines.join('\n'), {
      parseMode: 'HTML',
      disableWebPagePreview: true,
      button: { text: '🗺 Відкрити карту курсів', url: 'https://kursradar.com.ua' },
    }),
    publishThreadsConversation(
      formatDigestThreadsConversation({
        slot,
        nbuUsd: nbuUsd?.buyRate ?? null,
        nbuEur: nbuEur?.buyRate ?? null,
        kyivBuy: kyiv?.bestUsdBuy ?? null,
        kyivSell: kyiv?.bestUsdSell ?? null,
        morningKyivSell,
        topCities: top5.map((s) => ({
          nameUk: s.city.nameUk,
          bestUsdBuy: s.bestUsdBuy,
          bestUsdSell: s.bestUsdSell,
        })),
      })
    ).catch(
      (err): ThreadsPublishResult => ({
        sent: false,
        reason: err instanceof Error ? err.message : 'Threads error',
      })
    ),
  ]);

  if (tgResult.sent || threadsResult.sent) {
    await recordSyncLog({
      adapterKey: `digest_${slot}`,
      status: tgResult.sent && threadsResult.sent ? 'success' : 'partial',
      updatedCount: (tgResult.sent ? 1 : 0) + (threadsResult.sent ? 1 : 0),
      quarantinedCount: 0,
      message: `[${clock.dateKey}] ${slot} digest @ ${clock.timeLabel} (TG: ${tgResult.sent ? 'ok' : 'fail'}, Threads: ${threadsResult.sent ? 'ok' : 'fail'})`,
    }).catch(() => null);

    // Якщо хоча б основний канал (Telegram) відправлено — фіксуємо success для дедуплікації на сьогодні
    if (tgResult.sent && !threadsResult.sent) {
      await recordSyncLog({
        adapterKey: `digest_${slot}`,
        status: 'success',
        updatedCount: 1,
        quarantinedCount: 0,
        message: `[${clock.dateKey}] ${slot} digest TG delivered @ ${clock.timeLabel}`,
      }).catch(() => null);
    }
  }

  return {
    ok: true,
    sent: tgResult.sent,
    slot,
    reason: tgResult.reason,
    kyivTime: `${clock.dateKey} ${clock.timeLabel}`,
    threads: threadsResult,
  };
}

/**
 * Страхувальний самовідновлюваний виклик із 30-хвилинного крона sync-rates:
 * якщо основний тригер дайджесту спізнився або не спрацював, підхоплює публікацію
 * у вікнах 09:20–11:45 (ранок) та 18:45–20:45 (вечір) за Києвом.
 */
export async function runDigestCatchUpIfMissed(): Promise<DigestRunResult | null> {
  const clock = getKyivClock();
  const m = clock.totalMinutes;
  const inMorningCatchUp = m >= 9 * 60 + 20 && m <= 11 * 60 + 45;
  const inEveningCatchUp = m >= 18 * 60 + 45 && m <= 20 * 60 + 45;

  if (!inMorningCatchUp && !inEveningCatchUp) {
    return null;
  }

  return runDigestPublish({ force: false });
}
