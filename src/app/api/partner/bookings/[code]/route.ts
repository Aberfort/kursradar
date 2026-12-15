import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertBookingInNetwork } from '@/lib/data/partners';
import { respondToBooking } from '@/lib/data/repository';
import { getPartnerSession } from '@/lib/partner-auth';

const schema = z.object({ decision: z.enum(['confirmed', 'declined']) });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const session = await getPartnerSession();
  if (!session) return NextResponse.json({ error: 'Потрібен вхід' }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Невірне рішення' }, { status: 400 });

  const { code } = await params;
  try {
    await assertBookingInNetwork(code, session.networkId);
    const result = await respondToBooking(code, parsed.data.decision);
    if (!result.changed) {
      return NextResponse.json({ error: result.reason ?? 'Не вдалося оновити' }, { status: 409 });
    }
    return NextResponse.json({ ok: true, status: result.booking?.status });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Помилка' },
      { status: 422 }
    );
  }
}
