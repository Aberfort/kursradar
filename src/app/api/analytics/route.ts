import { NextResponse } from 'next/server';
import { z } from 'zod';
import { trackAnalyticsEvent } from '@/lib/data/repository';
import { hashClientIp } from '@/lib/ip-hash';

const analyticsSchema = z.object({
  branchId: z.number().int().positive(),
  eventType: z.enum(['open_route', 'reveal_phone', 'view_branch']),
  citySlug: z.string().trim().max(40).optional(),
});

const WINDOW_MS = 5 * 60 * 1000;
const MAX_EVENTS_PER_WINDOW = 30;
const rateBucket = new Map<string, number[]>();

export async function POST(request: Request) {
  try {
    const ipHash = hashClientIp(request.headers.get('x-forwarded-for'));
    const now = Date.now();
    const hits = (rateBucket.get(ipHash) ?? []).filter((t) => now - t < WINDOW_MS);
    if (hits.length >= MAX_EVENTS_PER_WINDOW) {
      return NextResponse.json({ ok: false }, { status: 429 });
    }

    const raw = await request.text();
    if (!raw || raw.length > 1024) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const json = JSON.parse(raw) as unknown;
    const parsed = analyticsSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    hits.push(now);
    rateBucket.set(ipHash, hits);
    if (rateBucket.size > 2000) {
      rateBucket.clear();
    }

    await trackAnalyticsEvent(parsed.data);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
