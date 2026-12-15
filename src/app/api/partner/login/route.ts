import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyPartnerLogin } from '@/lib/data/partners';
import { setPartnerSessionCookie } from '@/lib/partner-auth';

const schema = z.object({ email: z.string().email(), password: z.string().min(1) });

const attempts = new Map<string, number[]>();

export async function POST(request: Request) {
  const ip = (request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const now = Date.now();
  const recent = (attempts.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  attempts.set(ip, recent);
  if (recent.length > 10) {
    return NextResponse.json({ error: 'Забагато спроб. Спробуйте пізніше.' }, { status: 429 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Введіть email та пароль' }, { status: 400 });
  }

  const result = await verifyPartnerLogin(parsed.data.email, parsed.data.password);
  if (!result) {
    return NextResponse.json({ error: 'Невірний email або пароль' }, { status: 401 });
  }

  await setPartnerSessionCookie(result);
  return NextResponse.json({ ok: true });
}
