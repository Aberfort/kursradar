import { formatRate } from '@/lib/utils';

const THREADS_API_BASE = 'https://graph.threads.net/v1.0';
const MAX_THREADS_CHARS = 490;

export interface ThreadsPublishResult {
  sent: boolean;
  postId?: string;
  replyId?: string;
  postIds?: string[];
  reason?: string;
}

export interface ThreadsChainItem {
  text: string;
  imageUrl?: string;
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

async function waitForContainerReady(params: {
  containerId: string;
  token: string;
  isMedia: boolean;
}): Promise<{ ready: boolean; errorMessage?: string }> {
  const attempts = params.isMedia ? 4 : 1;
  const delayMs = params.isMedia ? 1500 : 1100;

  for (let i = 0; i < attempts; i++) {
    await new Promise((r) => setTimeout(r, delayMs));
    if (!params.isMedia) return { ready: true };

    try {
      const statusUrl = `${THREADS_API_BASE}/${encodeURIComponent(params.containerId)}?fields=status,error_message&access_token=${encodeURIComponent(params.token)}`;
      const res = await fetch(statusUrl, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) continue;
      const data = (await res.json().catch(() => ({}))) as {
        status?: string;
        error_message?: string;
      };
      if (data.status === 'FINISHED' || data.status === 'PUBLISHED') {
        return { ready: true };
      }
      if (data.status === 'ERROR' || data.status === 'EXPIRED') {
        return {
          ready: false,
          errorMessage: data.error_message || `Threads container status: ${data.status}`,
        };
      }
    } catch {
      // Продовжуємо очікування
    }
  }

  return { ready: true };
}

async function createAndPublishSingle(params: {
  userId: string;
  token: string;
  text: string;
  imageUrl?: string;
  replyToId?: string;
}): Promise<{ id?: string; error?: string }> {
  const isImage = Boolean(params.imageUrl);
  const createBody = new URLSearchParams({
    media_type: isImage ? 'IMAGE' : 'TEXT',
    text: trimToLimit(params.text),
    access_token: params.token,
  });
  if (params.imageUrl) {
    createBody.set('image_url', params.imageUrl);
  }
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

  const readiness = await waitForContainerReady({
    containerId: createJson.id,
    token: params.token,
    isMedia: isImage,
  });
  if (!readiness.ready) {
    return { error: readiness.errorMessage || 'Threads media container error' };
  }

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
 * Публікує повноцінну гілку-розмову (thread) у Threads:
 * кожен наступний пост автоматично прив’язується як reply до попереднього.
 * Якщо перший пост має imageUrl, але Meta не змогла підвантажити картинку — автоматично фолбечиться на TEXT.
 */
export async function publishThreadsConversation(
  items: ThreadsChainItem[]
): Promise<ThreadsPublishResult> {
  const { token, userId } = getThreadsConfig();
  if (!token) {
    return { sent: false, reason: 'THREADS_ACCESS_TOKEN не налаштовано' };
  }

  const validItems = items.filter((it) => it.text.trim().length > 0);
  if (validItems.length === 0) {
    return { sent: false, reason: 'Порожній текст для Threads' };
  }

  try {
    const publishedIds: string[] = [];
    let parentId: string | undefined;

    for (let idx = 0; idx < validItems.length; idx++) {
      const item = validItems[idx];
      if (idx > 0) {
        await new Promise((r) => setTimeout(r, 1400));
      }

      let res = await createAndPublishSingle({
        userId,
        token,
        text: item.text,
        imageUrl: item.imageUrl,
        replyToId: parentId,
      });

      // Надійний фолбек: якщо IMAGE контейнер дав збій на стороні Meta — публікуємо як TEXT
      if (!res.id && item.imageUrl) {
        res = await createAndPublishSingle({
          userId,
          token,
          text: item.text,
          replyToId: parentId,
        });
      }

      if (!res.id) {
        if (idx === 0) {
          return {
            sent: false,
            reason: res.error || 'Не вдалося опублікувати кореневий пост у Threads',
          };
        }
        // Якщо кореневий пост пішов, але один із reply спіткнувся — повертаємо частковий успіх
        break;
      }

      publishedIds.push(res.id);
      parentId = res.id;
    }

    return {
      sent: publishedIds.length > 0,
      postId: publishedIds[0],
      replyId: publishedIds[1],
      postIds: publishedIds,
    };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : 'Помилка запиту до Threads API',
    };
  }
}

/**
 * Зворотна сумісність для двокрокового поста (основний пост + reply із посиланням).
 */
export async function publishThreadsPostWithReply(params: {
  mainText: string;
  replyText?: string;
  imageUrl?: string;
}): Promise<ThreadsPublishResult> {
  const chain: ThreadsChainItem[] = [{ text: params.mainText, imageUrl: params.imageUrl }];
  if (params.replyText?.trim()) {
    chain.push({ text: params.replyText });
  }
  return publishThreadsConversation(chain);
}

/**
 * Форматує живий ранковий або вечірній пост-обговорення курсу валют для Threads.
 */
export function formatDigestThreadsConversation(params: {
  slot: 'morning' | 'evening';
  nbuUsd?: number | null;
  nbuEur?: number | null;
  kyivBuy?: number | null;
  kyivSell?: number | null;
  morningKyivSell?: number | null;
  topCities: Array<{ nameUk: string; bestUsdBuy: number | null; bestUsdSell: number | null }>;
}): ThreadsChainItem[] {
  const isEvening = params.slot === 'evening';
  const spreadKop =
    params.kyivBuy && params.kyivSell
      ? Math.round((params.kyivSell - params.kyivBuy) * 100)
      : null;

  const deltaKop =
    isEvening && params.kyivSell && params.morningKyivSell
      ? Math.round((params.kyivSell - params.morningKyivSell) * 100)
      : null;

  const lines: string[] = [
    isEvening
      ? '🌙 З чим готівковий валютний ринок закриває день:'
      : '☀️ Ранковий зріз по готівковому долару в Україні:',
  ];

  if (params.nbuUsd) {
    lines.push(
      `НБУ: USD ${formatRate(params.nbuUsd)} ₴${params.nbuEur ? ` • EUR ${formatRate(params.nbuEur)} ₴` : ''}`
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

  if (isEvening) {
    if (deltaKop !== null && deltaKop !== 0) {
      const dir = deltaKop > 0 ? `+${deltaKop} коп. з ранку` : `${deltaKop} коп. з ранку`;
      lines.push(
        '',
        `За день продаж у Києві змінився на ${dir}. Як прогнозуєте ранок завтра — спокійно чи буде рух? 👇`
      );
    } else if (spreadKop !== null && spreadKop > 0 && spreadKop <= 70) {
      lines.push(
        '',
        `Вечірній спред у Києві тримається біля ~${spreadKop} коп. Хто сьогодні міняв — за яким курсом реально взяли? 👇`
      );
    } else {
      lines.push('', 'А з яким курсом обмінники закривають день у вашому місті? Пишіть у коментарях 👇');
    }
  } else {
    if (spreadKop !== null && spreadKop > 0 && spreadKop <= 70) {
      lines.push(
        '',
        `Ранковий спред у Києві зараз ~${spreadKop} коп. Як думаєте — до вечора курс втримається чи піде вгору? 👇`
      );
    } else {
      lines.push('', 'А який курс сьогодні зранку у вашому місті? Діліться в коментарях 👇');
    }
  }

  const replyText = [
    'Жива карта легальних обмінників (роздріб + опт) по 30 містах України:',
    'https://kursradar.com.ua',
    '',
    'Оперативні зведення в Telegram: @kursradar_ua',
  ].join('\n');

  return [{ text: lines.join('\n') }, { text: replyText }];
}

export function formatMorningThreadsPost(params: {
  nbuUsd?: number | null;
  nbuEur?: number | null;
  kyivBuy?: number | null;
  kyivSell?: number | null;
  topCities: Array<{ nameUk: string; bestUsdBuy: number | null; bestUsdSell: number | null }>;
}): { mainText: string; replyText: string } {
  const [first, second] = formatDigestThreadsConversation({
    slot: 'morning',
    ...params,
  });
  return { mainText: first.text, replyText: second?.text ?? '' };
}

function extractInsightsFromArticleContent(content?: string): string[] {
  if (!content) return [];
  const blocks = content
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const bulletBlock = blocks.find((b) => b.startsWith('- '));
  if (bulletBlock) {
    const items = bulletBlock
      .split('\n')
      .map((l) => l.replace(/^-\s+/, '').trim())
      .filter((l) => l.length >= 20 && l.length <= 150);
    if (items.length >= 2) return items.slice(0, 2);
  }

  const proseBlocks = blocks.filter(
    (b) => !b.startsWith('## ') && !b.startsWith('- ') && !b.startsWith('За матеріалами')
  );
  const sentences: string[] = [];
  for (const b of proseBlocks) {
    const s = b.split(/(?<=[.!?])\s+/)[0]?.trim();
    if (s && s.length >= 30 && s.length <= 185) {
      sentences.push(s);
    }
    if (sentences.length >= 2) break;
  }
  return sentences;
}

/**
 * Формує нативну гілку-розмову (3 пости в ланцюжку) для статті у Threads:
 * 1) Кореневий пост: живий розмовний хук + головна картинка статті (без зовнішнього лінка!)
 * 2) Другий пост у гілці: головні висновки для гаманця / готівкового курсу + питання до читачів
 * 3) Третій пост у гілці: посилання на повний розбір на сайті та Telegram-канал
 */
export function formatArticleThreadsConversation(article: {
  title: string;
  excerpt: string;
  content?: string;
  slug: string;
  imageUrl?: string | null;
  hookPost?: string | null;
  insightReply?: string | null;
  marketLine?: string | null;
}): ThreadsChainItem[] {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(
    /\/$/,
    ''
  );
  const coverImageUrl = article.imageUrl?.trim() || undefined;

  // Пост 1: Живий розмовний початок треду + головна обкладинка
  const post1Text = article.hookPost?.trim()
    ? article.hookPost.trim()
    : [
        `💬 ${article.title}`,
        '',
        article.excerpt,
        '',
        'Коротко розклали в гілці, що це реально означає для курсу гривні та готівки 👇🧵',
      ].join('\n');

  // Пост 2: Аналітична суть + цифри ринку + відкрите питання для дискусії
  let post2Text = article.insightReply?.trim() || '';
  if (!post2Text) {
    const extracted = extractInsightsFromArticleContent(article.content);
    const parts: string[] = ['Що варто врахувати просто зараз:'];
    if (extracted.length > 0) {
      parts.push(...extracted.map((it) => `• ${it}`));
    }
    if (article.marketLine) {
      parts.push('', `📊 ${article.marketLine}`);
    }
    parts.push('', 'А ви зараз тримаєте заощадження у гривні чи докуповуєте валюту? Поділіться думкою 👇');
    post2Text = parts.join('\n');
  }

  // Пост 3: Джерело з повним розбором (зовнішній лінк лише в кінці гілки!)
  const post3Text = [
    'Повний текст статті з цифрами та картою курсів по містах:',
    `${siteUrl}/news/${article.slug}`,
    '',
    'Більше оперативної аналітики у Telegram: @kursradar_ua',
  ].join('\n');

  return [
    { text: post1Text, imageUrl: coverImageUrl },
    { text: post2Text },
    { text: post3Text },
  ];
}

export function formatArticleThreadsPost(article: {
  title: string;
  excerpt: string;
  slug: string;
}): { mainText: string; replyText: string } {
  const chain = formatArticleThreadsConversation(article);
  return {
    mainText: chain[0].text,
    replyText: chain[chain.length - 1].text,
  };
}
