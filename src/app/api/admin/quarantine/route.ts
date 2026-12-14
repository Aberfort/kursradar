import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth';
import { resolveQuarantinedRate } from '@/lib/data/repository';

const schema = z.object({
  rateId: z.number().int().positive(),
  action: z.enum(['approve', 'delete']),
});

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Некоректні параметри' }, { status: 400 });
  }

  await resolveQuarantinedRate(parsed.data.rateId, parsed.data.action);
  revalidatePath('/', 'layout');
  return NextResponse.json({ ok: true });
}
