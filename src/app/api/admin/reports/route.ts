import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth';
import { resolveReportStatus } from '@/lib/data/repository';

const schema = z.object({
  reportId: z.number().int().positive(),
  status: z.enum(['resolved', 'dismissed']),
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

  await resolveReportStatus(parsed.data.reportId, parsed.data.status);
  return NextResponse.json({ ok: true });
}
