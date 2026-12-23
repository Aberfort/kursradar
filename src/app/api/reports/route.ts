import { and, eq, gte, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { rateReports } from '@/db/schema';
import { submitRateReport } from '@/lib/data/repository';
import { hashClientIp } from '@/lib/ip-hash';
import { sendAdminAlert } from '@/lib/telegram';

const reportSchema = z.object({
  branchId: z.number().int().positive(),
  currencyCode: z.enum(['USD', 'EUR', 'PLN', 'GBP', 'CHF']),
  reportType: z.enum(['mismatch', 'closed', 'no_cash', 'confirmed']),
  comment: z.string().trim().max(300).optional(),
});

const BRANCH_COOLDOWN_MS = 30 * 60 * 1000; // 1 звіт на те саме відділення раз на 30 хв
const HOURLY_IP_LIMIT = 5; // максимум 5 звітів за годину з одного IP
const memoryHits = new Map<string, number[]>();

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = reportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Некоректні дані звернення', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const ipHash = hashClientIp(request.headers.get('x-forwarded-for'));
    const now = Date.now();

    // Швидкий in-memory ліміт (захист від бурст-флуду)
    const recentHits = (memoryHits.get(ipHash) ?? []).filter((t) => now - t < 60 * 60 * 1000);
    if (recentHits.length >= HOURLY_IP_LIMIT) {
      return NextResponse.json(
        { error: 'Забагато звернень за годину. Спробуйте пізніше.' },
        { status: 429 }
      );
    }

    // Персистентна перевірка у БД (працює між serverless-інстансами Vercel)
    const db = getDb();
    if (db) {
      const hourAgo = new Date(now - 60 * 60 * 1000);
      const branchCooldownSince = new Date(now - BRANCH_COOLDOWN_MS);

      const [[ipCountRow], [dupRow]] = await Promise.all([
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(rateReports)
          .where(and(eq(rateReports.ipHash, ipHash), gte(rateReports.createdAt, hourAgo))),
        db
          .select({ id: rateReports.id })
          .from(rateReports)
          .where(
            and(
              eq(rateReports.ipHash, ipHash),
              eq(rateReports.branchId, parsed.data.branchId),
              gte(rateReports.createdAt, branchCooldownSince)
            )
          )
          .limit(1),
      ]);

      if ((ipCountRow?.count ?? 0) >= HOURLY_IP_LIMIT) {
        return NextResponse.json(
          { error: 'Забагато звернень за годину. Спробуйте пізніше.' },
          { status: 429 }
        );
      }

      if (dupRow) {
        return NextResponse.json(
          { error: 'Ви вже надсилали звіт по цьому відділенню нещодавно.' },
          { status: 429 }
        );
      }
    }

    recentHits.push(now);
    memoryHits.set(ipHash, recentHits);

    const result = await submitRateReport({
      ...parsed.data,
      ipHash,
    });

    if (parsed.data.reportType !== 'confirmed') {
      await sendAdminAlert(
        [
          `🚩 Нова скарга на обмінник`,
          `Відділення: ${result.branchTitle}`,
          `Валюта: ${parsed.data.currencyCode}`,
          `Тип: ${parsed.data.reportType}`,
          parsed.data.comment ? `Коментар: ${parsed.data.comment}` : '',
          `Новий індекс довіри: ${result.newTrustScore}/100`,
        ]
          .filter(Boolean)
          .join('\n')
      );
    }

    return NextResponse.json({
      ok: true,
      reportId: result.id,
      trustScore: result.newTrustScore,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Помилка збереження' },
      { status: 500 }
    );
  }
}
