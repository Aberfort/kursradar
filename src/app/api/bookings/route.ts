import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createBooking } from '@/lib/data/repository';
import { sendBookingToCashiers } from '@/lib/telegram';

const bookingSchema = z.object({
  branchId: z.number().int().positive(),
  currencyCode: z.enum(['USD', 'EUR', 'PLN', 'GBP', 'CHF']),
  operation: z.enum(['buy', 'sell']),
  amount: z.number().positive().max(100_000),
  customerName: z.string().trim().min(2).max(60),
  customerPhone: z.string().trim().min(10).max(20),
});

// Проста in-memory захист від спаму: не більше 5 запитів / 10 хв з одного IP на інстанс.
const hits = new Map<string, number[]>();
function isRateLimited(key: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60_000;
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > 5;
}

export async function POST(request: Request) {
  try {
    const ip = (request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: 'Забагато запитів. Спробуйте за кілька хвилин.' },
        { status: 429 }
      );
    }

    const parsed = bookingSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Перевірте введені дані' }, { status: 400 });
    }

    const booking = await createBooking(parsed.data);
    const delivered = await sendBookingToCashiers(booking);

    return NextResponse.json({
      ok: true,
      notified: delivered > 0,
      booking: {
        code: booking.code,
        status: booking.status,
        currencyCode: booking.currencyCode,
        operation: booking.operation,
        amount: booking.amount,
        lockedRate: booking.lockedRate,
        totalUah: booking.totalUah,
        isWholesale: booking.isWholesale,
        expiresAt: booking.expiresAt,
        branchName: booking.branchName,
        branchAddress: booking.branchAddress,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Не вдалося створити бронювання' },
      { status: 422 }
    );
  }
}
