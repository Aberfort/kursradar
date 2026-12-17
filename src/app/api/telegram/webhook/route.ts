import { NextResponse } from 'next/server';
import { webhookCallback } from 'grammy';
import { timingSafeStringEqual } from '@/lib/auth';
import { getTelegramBot } from '@/lib/telegram';

export async function POST(request: Request) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!expectedSecret) {
    return NextResponse.json(
      { error: 'TELEGRAM_WEBHOOK_SECRET не налаштовано' },
      { status: 503 }
    );
  }

  const receivedSecret = request.headers.get('x-telegram-bot-api-secret-token')?.trim() ?? '';
  if (!receivedSecret || !timingSafeStringEqual(receivedSecret, expectedSecret)) {
    return NextResponse.json({ error: 'Invalid webhook secret' }, { status: 401 });
  }

  const bot = getTelegramBot();
  if (!bot) {
    return NextResponse.json(
      { error: 'TELEGRAM_BOT_TOKEN не налаштовано' },
      { status: 503 }
    );
  }

  const handler = webhookCallback(bot, 'std/http');
  return handler(request);
}
