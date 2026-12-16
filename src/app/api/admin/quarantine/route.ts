import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { currentRates } from '@/db/schema';
import { getAdminSession } from '@/lib/auth';
import { resolveQuarantinedRate } from '@/lib/data/repository';

const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.enum(['approve', 'delete']),
    rateId: z.number().int().positive(),
  }),
  z.object({
    action: z.enum(['approve_all', 'delete_all']),
  }),
]);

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

  const data = parsed.data;

  if (!('rateId' in data)) {
    const db = getDb();
    if (db) {
      if (data.action === 'approve_all') {
        await db
          .update(currentRates)
          .set({ isQuarantined: false })
          .where(eq(currentRates.isQuarantined, true));
      } else {
        await db.delete(currentRates).where(eq(currentRates.isQuarantined, true));
      }
    }
    revalidatePath('/', 'layout');
    return NextResponse.json({ ok: true });
  }

  await resolveQuarantinedRate(data.rateId, data.action);
  revalidatePath('/', 'layout');
  return NextResponse.json({ ok: true });
}
