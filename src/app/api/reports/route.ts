import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { submitRateReport } from '@/lib/data/repository';
import { sendAdminAlert } from '@/lib/telegram';

const reportSchema = z.object({
  branchId: z.number().int().positive(),
  currencyCode: z.enum(['USD', 'EUR', 'PLN', 'GBP', 'CHF']),
  reportType: z.enum(['mismatch', 'closed', 'no_cash', 'confirmed']),
  comment: z.string().trim().max(300).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = reportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Некоректні дані звернення', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const forwarded = request.headers.get('x-forwarded-for') || '127.0.0.1';
    const ipHash = crypto.createHash('sha256').update(forwarded).digest('hex').slice(0, 16);

    const result = await submitRateReport({
      ...parsed.data,
      ipHash,
    });

    if (parsed.data.reportType !== 'confirmed') {
      await sendAdminAlert(
        [
          `🚩 Нова скарга на обмінник`,
          `Відділення: ${result.branchTitle}`,
          `Валюта: ${parsed.data.currencyCode}`,
          `Тип: ${parsed.data.reportType}`,
          parsed.data.comment ? `Коментар: ${parsed.data.comment}` : '',
          `Новий індекс довіри: ${result.newTrustScore}/100`,
        ]
          .filter(Boolean)
          .join('\n')
      );
    }

    return NextResponse.json({
      ok: true,
      reportId: result.id,
      trustScore: result.newTrustScore,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Помилка збереження' },
      { status: 500 }
    );
  }
}
