import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth';
import { getAllReviewsAdmin, moderateReview } from '@/lib/data/reviews';

const schema = z.object({
  id: z.number().int().positive(),
  action: z.enum(['approve', 'reject', 'delete']),
});

export async function GET() {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const reviews = await getAllReviewsAdmin();
  return NextResponse.json({ reviews });
}

export async function PATCH(request: Request) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Невірний запит' }, { status: 400 });
  }

  const target = await moderateReview(parsed.data);
  revalidatePath('/');
  if (target) {
    revalidatePath(`/${target.citySlug}/branch/${target.branchSlug}`);
  }
  return NextResponse.json({ ok: true });
}
