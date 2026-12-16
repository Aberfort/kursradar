import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminCredentials, setAdminSessionCookie } from '@/lib/auth';
import { hashClientIp } from '@/lib/ip-hash';
import { sendAdminAlert } from '@/lib/telegram';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const failedAttempts = new Map<string, number[]>();

function getRecentFailures(key: string): number[] {
  const now = Date.now();
  const recent = (failedAttempts.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  failedAttempts.set(key, recent);
  return recent;
}

export async function POST(request: Request) {
  const ipKey = hashClientIp(request.headers.get('x-forwarded-for'));
  const recent = getRecentFailures(ipKey);

  if (recent.length >= MAX_ATTEMPTS) {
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

  const expected = getAdminCredentials();
  if (
    parsed.data.email.toLowerCase() !== expected.email.toLowerCase() ||
    parsed.data.password !== expected.password
  ) {
    recent.push(Date.now());
    failedAttempts.set(ipKey, recent);

    if (recent.length === MAX_ATTEMPTS) {
      await sendAdminAlert(
        `🔐 Заблоковано 5 невдалих спроб входу в /admin (IP-хеш: ${ipKey.slice(0, 8)}…) на 15 хв.`
      ).catch(() => null);
    }

    return NextResponse.json({ error: 'Невірний email або пароль' }, { status: 401 });
  }

  failedAttempts.delete(ipKey);
  await setAdminSessionCookie(expected.email);
  return NextResponse.json({ ok: true });
}
