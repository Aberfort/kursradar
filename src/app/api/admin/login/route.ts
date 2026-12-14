import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminCredentials, setAdminSessionCookie } from '@/lib/auth';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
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
    return NextResponse.json({ error: 'Невірний email або пароль' }, { status: 401 });
  }

  await setAdminSessionCookie(expected.email);
  return NextResponse.json({ ok: true });
}
