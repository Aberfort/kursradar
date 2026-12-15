import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertBranchInNetwork } from '@/lib/data/partners';
import { updateBranchRate } from '@/lib/data/repository';
import { getPartnerSession } from '@/lib/partner-auth';

const schema = z.object({
  branchId: z.number().int().positive(),
  currencyCode: z.enum(['USD', 'EUR', 'PLN', 'GBP', 'CHF']),
  buyRate: z.number().positive(),
  sellRate: z.number().positive(),
});

export async function POST(request: Request) {
  const session = await getPartnerSession();
  if (!session) return NextResponse.json({ error: 'Потрібен вхід' }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Перевірте значення курсів' }, { status: 400 });

  try {
    await assertBranchInNetwork(parsed.data.branchId, session.networkId);
    const result = await updateBranchRate({ ...parsed.data, source: 'partner' });
    revalidatePath('/', 'layout');
    return NextResponse.json({ ok: true, quarantined: result.quarantined, reason: result.reason });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Помилка оновлення' },
      { status: 422 }
    );
  }
}
