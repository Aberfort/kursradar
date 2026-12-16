import { formatRate } from '@/lib/utils';

const THREADS_API_BASE = 'https://graph.threads.net/v1.0';
const MAX_THREADS_CHARS = 490;

export interface ThreadsPublishResult {
  sent: boolean;
  postId?: string;
  replyId?: string;
  reason?: string;
}

function getThreadsConfig() {
  const token = process.env.THREADS_ACCESS_TOKEN?.trim();
  const userId = process.env.THREADS_USER_ID?.trim() || 'me';
  return { token, userId };
}

function trimToLimit(text: string): string {
  const cleaned = text.trim();
  if (cleaned.length <= MAX_THREADS_CHARS) return cleaned;
  return `${cleaned.slice(0, MAX_THREADS_CHARS - 1).trimEnd()}…`;
}

async function createAndPublishContainer(params: {
  userId: string;
  token: string;
  text: string;
  replyToId?: string;
}): Promise<{ id?: string; error?: string }> {
  const createBody = new URLSearchParams({
    media_type: 'TEXT',
    text: trimToLimit(params.text),
    access_token: params.token,
  });
  if (params.replyToId) {
    createBody.set('reply_to_id', params.replyToId);
  }

  const createRes = await fetch(
    `${THREADS_API_BASE}/${encodeURIComponent(params.userId)}/threads`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: createBody,
      signal: AbortSignal.timeout(12_000),
    }
  );
  const createJson = (await createRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };
  if (!createRes.ok || !createJson.id) {
    return {
      error: createJson.error?.message || `Threads container HTTP ${createRes.status}`,
    };
  }

  // Коротка пауза, щоб Meta встигла обробити контейнер перед публікацією
  await new Promise((r) => setTimeout(r, 1200));

  const publishBody = new URLSearchParams({
    creation_id: createJson.id,
    access_token: params.token,
  });
  const publishRes = await fetch(
    `${THREADS_API_BASE}/${encodeURIComponent(params.userId)}/threads_publish`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: publishBody,
      signal: AbortSignal.timeout(12_000),
    }
  );
  const publishJson = (await publishRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };
  if (!publishRes.ok || !publishJson.id) {
    return {
      error: publishJson.error?.message || `Threads publish HTTP ${publishRes.status}`,
    };
  }

  return { id: publishJson.id };
}

/**
 * Публікує основний пост у Threads (без зовнішнього лінка для кращого охоплення)
 * та автоматично додає перший коментар (reply) із посиланням на сайт і Telegram.
 */
export async function publishThreadsPostWithReply(params: {
  mainText: string;
  replyText?: string;
}): Promise<ThreadsPublishResult> {
  const { token, userId } = getThreadsConfig();
  if (!token) {
    return { sent: false, reason: 'THREADS_ACCESS_TOKEN не налаштовано' };
  }

  try {
    const main = await createAndPublishContainer({
      userId,
      token,
      text: params.mainText,
    });
    if (!main.id) {
      return { sent: false, reason: main.error || 'Не вдалося опублікувати пост у Threads' };
    }

    let replyId: string | undefined;
    if (params.replyText?.trim()) {
      await new Promise((r) => setTimeout(r, 1500));
      const reply = await createAndPublishContainer({
        userId,
        token,
        text: params.replyText,
        replyToId: main.id,
      });
      replyId = reply.id;
    }

    return { sent: true, postId: main.id, replyId };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : 'Помилка запиту до Threads API',
    };
  }
}

/**
 * Форматує живий дискусійний ранковий пост для Threads (посилання — лише в reply).
 */
export function formatMorningThreadsPost(params: {
  nbuUsd?: number | null;
  nbuEur?: number | null;
  kyivBuy?: number | null;
  kyivSell?: number | null;
  topCities: Array<{ nameUk: string; bestUsdBuy: number | null; bestUsdSell: number | null }>;
}): { mainText: string; replyText: string } {
  const spreadKop =
    params.kyivBuy && params.kyivSell
      ? Math.round((params.kyivSell - params.kyivBuy) * 100)
      : null;

  const lines: string[] = ['Ранковий зріз по готівковому долару в Україні:'];

  if (params.nbuUsd) {
    lines.push(
      `НБУ сьогодні: USD ${formatRate(params.nbuUsd)} ₴${params.nbuEur ? ` • EUR ${formatRate(params.nbuEur)} ₴` : ''}`
    );
  }

  const cityLines = params.topCities
    .slice(0, 4)
    .filter((c) => c.bestUsdBuy && c.bestUsdSell)
    .map(
      (c) =>
        `• ${c.nameUk}: ${formatRate(c.bestUsdBuy!)} / ${formatRate(c.bestUsdSell!)} ₴`
    );

  if (cityLines.length > 0) {
    lines.push('', ...cityLines);
  }

  if (spreadKop !== null && spreadKop > 0 && spreadKop <= 60) {
    lines.push('', `Спред у Києві зараз ~${spreadKop} коп. Як думаєте — до вечора втримається чи піде вгору? 👇`);
  } else {
    lines.push('', 'А який курс сьогодні у вашому місті? Діліться в коментарях 👇');
  }

  const replyText = [
    'Жива карта обмінників і курси (роздріб + опт) по 20 містах України:',
    'https://kursradar.com.ua',
    '',
    'Швидкі зведення в Telegram: @kursradar_ua',
  ].join('\n');

  return { mainText: lines.join('\n'), replyText };
}

/**
 * Форматує пост-обговорення для нової статті (без посилання в тілі, лінк — у першому reply).
 */
export function formatArticleThreadsPost(article: {
  title: string;
  excerpt: string;
  slug: string;
}): { mainText: string; replyText: string } {
  const mainText = [
    article.title,
    '',
    article.excerpt,
    '',
    'Як гадаєте, чи вплине це на готівковий курс цього тижня? 👇',
  ].join('\n');

  const replyText = [
    'Повний розбір + актуальний курс в обмінниках:',
    `https://kursradar.com.ua/news/${article.slug}`,
    '',
    'Telegram-канал: @kursradar_ua',
  ].join('\n');

  return { mainText, replyText };
}
