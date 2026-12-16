import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth';
import { getAllCommentsAdmin, moderateComment } from '@/lib/data/articles';

const schema = z.object({
  id: z.number().int().positive(),
  action: z.enum(['approve', 'reject', 'delete']),
});

export async function GET() {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const comments = await getAllCommentsAdmin();
  return NextResponse.json({ comments });
}

export async function PATCH(request: Request) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Невірний запит' }, { status: 400 });
  }

  const slug = await moderateComment(parsed.data);
  if (slug) {
    revalidatePath(`/news/${slug}`);
  }
  return NextResponse.json({ ok: true });
}
