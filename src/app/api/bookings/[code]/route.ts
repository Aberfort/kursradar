import { NextResponse } from 'next/server';
import { getBookingByCode } from '@/lib/data/repository';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  if (!/^KR-[A-Z0-9]{8}$/i.test(code)) {
    return NextResponse.json({ error: 'Невірний код' }, { status: 400 });
  }

  const booking = await getBookingByCode(code);
  if (!booking) {
    return NextResponse.json({ error: 'Бронювання не знайдено' }, { status: 404 });
  }

  // Контактні дані клієнта в публічну відповідь не повертаємо
  return NextResponse.json({
    code: booking.code,
    status: booking.status,
    expiresAt: booking.expiresAt,
  });
}
