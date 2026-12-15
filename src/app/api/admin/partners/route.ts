import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth';
import { createPartnerUser, setNetworkPlan } from '@/lib/data/partners';

const createSchema = z.object({
  action: z.literal('create_user'),
  networkSlug: z.string().min(1),
  email: z.string().email(),
  name: z.string().trim().min(2).max(80),
  password: z.string().min(8).optional(),
});

const planSchema = z.object({
  action: z.literal('set_plan'),
  networkSlug: z.string().min(1),
  tier: z.enum(['free', 'pro']),
  planUntil: z.string().datetime().nullable().optional(),
});

export async function POST(request: Request) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);

  try {
    const create = createSchema.safeParse(body);
    if (create.success) {
      const { action: _a, ...input } = create.data;
      const user = await createPartnerUser(input);
      // Пароль повертається один раз — його потрібно передати партнеру
      return NextResponse.json({ ok: true, ...user });
    }

    const plan = planSchema.safeParse(body);
    if (plan.success) {
      const result = await setNetworkPlan({
        networkSlug: plan.data.networkSlug,
        tier: plan.data.tier,
        planUntil: plan.data.planUntil ? new Date(plan.data.planUntil) : null,
      });
      revalidatePath('/', 'layout');
      return NextResponse.json({ ok: true, ...result });
    }

    return NextResponse.json({ error: 'Невірні дані' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Помилка' },
      { status: 422 }
    );
  }
}
