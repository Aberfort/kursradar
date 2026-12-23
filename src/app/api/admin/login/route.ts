import { and, eq, gte, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { syncLogs } from '@/db/schema';
import {
  getAdminCredentials,
  setAdminSessionCookie,
  timingSafeStringEqual,
} from '@/lib/auth';
import { hashClientIp } from '@/lib/ip-hash';
import { sendAdminAlert } from '@/lib/telegram';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_ADAPTER = 'admin_login_fail';
const memoryFailures = new Map<string, number[]>();

async function countRecentFailures(ipKey: string): Promise<number> {
  const db = getDb();
  const since = new Date(Date.now() - WINDOW_MS);

  if (db) {
    try {
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(syncLogs)
        .where(
          and(
            eq(syncLogs.adapterKey, RATE_LIMIT_ADAPTER),
            eq(syncLogs.message, ipKey),
            gte(syncLogs.executedAt, since)
          )
        );
      return Number(row?.count ?? 0);
    } catch {
      // fallback to memory below
    }
  }

  const now = Date.now();
  const recent = (memoryFailures.get(ipKey) ?? []).filter((t) => now - t < WINDOW_MS);
  memoryFailures.set(ipKey, recent);
  return recent.length;
}

async function recordFailure(ipKey: string): Promise<number> {
  const db = getDb();
  if (db) {
    try {
      await db.insert(syncLogs).values({
        adapterKey: RATE_LIMIT_ADAPTER,
        status: 'error',
        updatedCount: 0,
        quarantinedCount: 0,
        message: ipKey,
      });
      return await countRecentFailures(ipKey);
    } catch {
      // fallback to memory
    }
  }

  const now = Date.now();
  const recent = (memoryFailures.get(ipKey) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  memoryFailures.set(ipKey, recent);
  return recent.length;
}

export async function POST(request: Request) {
  const expected = getAdminCredentials();
  if (!expected) {
    return NextResponse.json(
      { error: 'Адмін-доступ не налаштовано на сервері (ADMIN_EMAIL / ADMIN_PASSWORD)' },
      { status: 503 }
    );
  }

  const ipKey = hashClientIp(request.headers.get('x-forwarded-for'));
  const priorFailures = await countRecentFailures(ipKey);

  if (priorFailures >= MAX_ATTEMPTS) {
    return NextResponse.json(
      { error: 'Забагато невдалих спроб входу. Спробуйте знову через 15 хвилин.' },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: 'Введіть коректний email та пароль' }, { status: 400 });
  }

  const emailMatches = timingSafeStringEqual(
    parsed.data.email.toLowerCase(),
    expected.email.toLowerCase()
  );
  const passwordMatches = timingSafeStringEqual(parsed.data.password, expected.password);

  if (!emailMatches || !passwordMatches) {
    const newCount = await recordFailure(ipKey);

    if (newCount === MAX_ATTEMPTS) {
      await sendAdminAlert(
        `🔐 Заблоковано ${MAX_ATTEMPTS} невдалих спроб входу в адмін-панель (IP-хеш: ${ipKey.slice(0, 8)}…) на 15 хв.`
      ).catch(() => null);
    }

    return NextResponse.json({ error: 'Невірний email або пароль' }, { status: 401 });
  }

  memoryFailures.delete(ipKey);
  try {
    await setAdminSessionCookie(expected.email);
  } catch {
    return NextResponse.json(
      { error: 'ADMIN_SESSION_SECRET не налаштовано на сервері' },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true });
}
