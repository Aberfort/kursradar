import { NextResponse } from 'next/server';
import { z } from 'zod';
import { trackAnalyticsEvent } from '@/lib/data/repository';

const analyticsSchema = z.object({
  branchId: z.number().int().positive(),
  eventType: z.enum(['open_route', 'reveal_phone', 'view_branch']),
  citySlug: z.string().trim().max(40).optional(),
});

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (!raw) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const json = JSON.parse(raw) as unknown;
    const parsed = analyticsSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    await trackAnalyticsEvent(parsed.data);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
