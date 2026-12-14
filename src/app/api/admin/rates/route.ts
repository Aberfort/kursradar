import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth';
import { updateBranchRate } from '@/lib/data/repository';

const rateUpdateSchema = z.object({
  branchId: z.number().int().positive(),
  currencyCode: z.enum(['USD', 'EUR', 'PLN', 'GBP', 'CHF']),
  buyRate: z.number().positive(),
  sellRate: z.number().positive(),
  wholesaleBuyRate: z.number().positive().nullable().optional(),
  wholesaleSellRate: z.number().positive().nullable().optional(),
});

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = rateUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Некоректні значення курсу' }, { status: 400 });
  }

  const result = await updateBranchRate({
    ...parsed.data,
    source: 'admin',
  });

  revalidatePath('/', 'layout');
  return NextResponse.json({ ok: true, ...result });
}
