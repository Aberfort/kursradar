import { NextResponse } from 'next/server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { networks } from '@/db/schema';
import { addNetworkCashier, isProActive, removeNetworkCashier } from '@/lib/data/partners';
import { getPartnerSession } from '@/lib/partner-auth';

async function requirePro() {
  const session = await getPartnerSession();
  if (!session) return { error: NextResponse.json({ error: 'Потрібен вхід' }, { status: 401 }) };

  const db = getDb();
  const [network] = db
    ? await db.select().from(networks).where(eq(networks.id, session.networkId)).limit(1)
    : [];
  if (!network || !isProActive(network.partnerTier, network.planUntil)) {
    return {
      error: NextResponse.json(
        { error: 'Власні касири доступні на тарифі PRO' },
        { status: 403 }
      ),
    };
  }
  return { session };
}

const addSchema = z.object({
  telegramId: z.string().trim().min(5).max(15),
  label: z.string().trim().max(40).default('Касир'),
});

export async function POST(request: Request) {
  const guard = await requirePro();
  if (guard.error) return guard.error;

  const parsed = addSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Вкажіть Telegram ID' }, { status: 400 });

  try {
    await addNetworkCashier({ networkId: guard.session.networkId, ...parsed.data });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Помилка' },
      { status: 422 }
    );
  }
}

export async function DELETE(request: Request) {
  const guard = await requirePro();
  if (guard.error) return guard.error;

  const parsed = z
    .object({ id: z.number().int().positive() })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Невірний запит' }, { status: 400 });

  await removeNetworkCashier(guard.session.networkId, parsed.data.id);
  return NextResponse.json({ ok: true });
}
