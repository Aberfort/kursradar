import { and, eq, gte, like } from 'drizzle-orm';
import { getDb } from '@/db';
import { syncLogs } from '@/db/schema';
import { getCityMarketSummaries } from '@/lib/data/city-summaries';
import { getBenchmarks, recordSyncLog } from '@/lib/data/repository';
import { getKyivClock } from '@/lib/digest';
import { escapeTelegramHtml, sendChannelPhoto, sendChannelPost } from '@/lib/telegram';
import { formatRate } from '@/lib/utils';

const SOURCE_CHANNEL_USERNAME = 'mpg_finance';
const SOURCE_CHANNEL_URL = `https://t.me/s/${SOURCE_CHANNEL_USERNAME}`;
const ADAPTER_KEY = 'tg_mpg_news';

const MAX_POSTS_PER_24H = 12;
const MAX_POST_AGE_HOURS = 8;
const MAX_POSTS_PER_RUN = 2;

export interface ParsedTelegramChannelPost {
  postId: string; // e.g. "mpg_finance/13846"
  publishedAt: Date;
  rawText: string;
  cleanText: string;
  hasPhoto: boolean;
  photoUrl: string | null;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const SIGNATURE_AND_PROMO_LINE_PATTERNS = [
  /^MPG\s*\|.*$/i,
  /^Медіа про гроші.*$/i,
  /^Підпис(уйся|уйтесь|атися).*$/i,
  /^Купую криптовалюту на біржі.*$/i,
  /^Зареєструватися.*$/i,
  /^Переходь за посиланням.*$/i,
  /^Реклама.*$/i,
  /^#реклама.*$/i,
  /^#промо.*$/i,
];

function stripChannelSignatures(text: string): string {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => !SIGNATURE_AND_PROMO_LINE_PATTERNS.some((re) => re.test(l)));

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

const AD_OR_PROMO_PATTERNS = [
  /#реклама/i,
  /#промо/i,
  /партнерськ(ий|а)\s+(матеріал|публікація|новина)/i,
  /промокод/i,
  /реєстру(йся|йтесь|йтеся)/i,
  /перша інвестиція\s*[—–-]/i,
  /reit/i,
  /знизила поріг входу/i,
  /кешбек\s+\d+%/i,
  /розіграш/i,
  /конкурс/i,
  /купуй(те)?\s+зі\s+знижк/i,
  /посилання\s+в\s+(описі|коментар)/i,
];

function isEligibleChannelPost(post: ParsedTelegramChannelPost): boolean {
  const full = `${post.rawText}\n${post.cleanText}`;
  if (post.cleanText.length < 55) return false;
  // Відсіюємо скорочені reply-прев’ю, які обриваються трикрапкою (як-от дублі-відповіді в каналі)
  if (post.cleanText.trimEnd().endsWith('…') && post.cleanText.length < 320) return false;
  if (AD_OR_PROMO_PATTERNS.some((re) => re.test(full))) return false;
  return true;
}

function getContentFingerprint(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-zа-яіїєґ0-9]+/gi, ' ')
    .trim()
    .slice(0, 56);
}

function extractTelegramPostPhotoUrl(block: string): string | null {
  const classPatterns = [
    /class="[^"]*tgme_widget_message_photo_wrap[^"]*"[^>]*style="[^"]*background-image:\s*url\((['"]?)(https?:\/\/[^)'"]+)\1\)/i,
    /style="[^"]*background-image:\s*url\((['"]?)(https?:\/\/[^)'"]+)\1\)[^"]*"[^>]*class="[^"]*tgme_widget_message_photo_wrap[^"]*"/i,
    /class="[^"]*link_preview_image[^"]*"[^>]*style="[^"]*background-image:\s*url\((['"]?)(https?:\/\/[^)'"]+)\1\)/i,
    /class="[^"]*tgme_widget_message_video_thumb[^"]*"[^>]*style="[^"]*background-image:\s*url\((['"]?)(https?:\/\/[^)'"]+)\1\)/i,
  ];

  for (const re of classPatterns) {
    const m = block.match(re);
    if (m?.[2]) {
      return m[2].replace(/&amp;/g, '&').trim();
    }
  }
  return null;
}

/**
 * Парсить останні публічні пости каналу @mpg_finance через https://t.me/s/mpg_finance.
 */
export async function fetchMpgFinancePosts(): Promise<ParsedTelegramChannelPost[]> {
  const res = await fetch(SOURCE_CHANNEL_URL, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      'Accept-Language': 'uk-UA,uk;q=0.9',
    },
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`t.me/s/${SOURCE_CHANNEL_USERNAME} HTTP ${res.status}`);
  }

  const html = await res.text();
  const blocks = html.split('<div class="tgme_widget_message_wrap').slice(1);
  const posts: ParsedTelegramChannelPost[] = [];

  for (const block of blocks) {
    const postId = block.match(/data-post="([^"]+)"/)?.[1];
    if (!postId) continue;

    const dtRaw = block.match(/datetime="([^"]+)"/)?.[1];
    const publishedAt = dtRaw ? new Date(dtRaw) : new Date();

    const textMatch = block.match(
      /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/
    );
    if (!textMatch) continue;

    const rawText = decodeHtmlEntities(textMatch[1]);
    const cleanText = stripChannelSignatures(rawText);
    const photoUrl = extractTelegramPostPhotoUrl(block);
    const hasPhoto = Boolean(photoUrl) || block.includes('tgme_widget_message_photo_wrap');

    posts.push({
      postId,
      publishedAt: Number.isNaN(publishedAt.getTime()) ? new Date() : publishedAt,
      rawText,
      cleanText,
      hasPhoto,
      photoUrl,
    });
  }

  // Найсвіжіші зверху
  return posts.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
}

interface CtaDestination {
  url: string;
  anchorText: string;
  buttonText: string;
  topicEmoji: string;
}

function pickTopicCta(text: string): CtaDestination {
  const lower = text.toLowerCase();
  if (lower.includes('євро') || lower.includes('eur') || lower.includes('єс')) {
    return {
      url: 'https://kursradar.com.ua/kyiv/eur',
      anchorText: 'Порівняти живий курс євро в обмінниках України →',
      buttonText: '💶 Актуальний курс EUR поруч',
      topicEmoji: '💶',
    };
  }
  if (lower.includes('долар') || lower.includes('usd') || lower.includes('курс') || lower.includes('нбу')) {
    return {
      url: 'https://kursradar.com.ua/kyiv/usd',
      anchorText: 'Перевірити реальний готівковий курс долара на карті →',
      buttonText: '💵 Живий курс USD в обмінниках',
      topicEmoji: '💵',
    };
  }
  if (lower.includes('конверт') || lower.includes('гривн') || lower.includes('фоп') || lower.includes('податк')) {
    return {
      url: 'https://kursradar.com.ua/converter',
      anchorText: 'Порахувати суму в конвертері за реальним курсом обмінників →',
      buttonText: '🧮 Конвертер валют КурсРадар',
      topicEmoji: '📊',
    };
  }
  return {
    url: 'https://kursradar.com.ua',
    anchorText: 'Актуальні курси валют та карта обмінників у 30 містах України →',
    buttonText: '🗺 Відкрити карту курсів',
    topicEmoji: '📌',
  };
}

interface LiveRateContext {
  nbuUsd: number | null;
  nbuEur: number | null;
  kyivUsdBuy: number | null;
  kyivUsdSell: number | null;
  kyivEurBuy: number | null;
  kyivEurSell: number | null;
}

async function getLiveRatesForTakeaway(): Promise<LiveRateContext> {
  const [benchmarks, summaries] = await Promise.all([
    getBenchmarks().catch(() => []),
    getCityMarketSummaries().catch(() => ({ summaries: [] })),
  ]);

  const nbuUsd = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'USD');
  const nbuEur = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'EUR');
  const kyiv = summaries.summaries.find((s) => s.city.slug === 'kyiv');

  return {
    nbuUsd: nbuUsd?.buyRate ?? null,
    nbuEur: nbuEur?.buyRate ?? null,
    kyivUsdBuy: kyiv?.bestUsdBuy ?? null,
    kyivUsdSell: kyiv?.bestUsdSell ?? null,
    kyivEurBuy: kyiv?.bestEurBuy ?? null,
    kyivEurSell: kyiv?.bestEurSell ?? null,
  };
}

interface RewrittenTelegramPost {
  headline: string;
  lead: string;
  bullets: string[];
  takeaway: string;
  closingQuestion: string;
  aiProvider: string | null;
}

function parseRewrittenJson(raw: string, provider: string): RewrittenTelegramPost | null {
  try {
    const cleaned = raw
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as Partial<RewrittenTelegramPost>;
    if (!parsed.headline || !parsed.lead) return null;
    return {
      headline: String(parsed.headline).trim().slice(0, 140),
      lead: String(parsed.lead).trim().slice(0, 420),
      bullets: Array.isArray(parsed.bullets)
        ? parsed.bullets
            .map((b) => String(b).trim())
            .filter((b) => b.length >= 12)
            .slice(0, 4)
        : [],
      takeaway: String(parsed.takeaway ?? '').trim().slice(0, 260),
      closingQuestion: String(parsed.closingQuestion ?? '').trim().slice(0, 150),
      aiProvider: provider,
    };
  } catch {
    return null;
  }
}

async function rewritePostWithAi(
  post: ParsedTelegramChannelPost,
  rates: LiveRateContext,
  oidcToken?: string | null
): Promise<RewrittenTelegramPost | null> {
  const rateHint = [
    rates.nbuUsd ? `НБУ USD: ${formatRate(rates.nbuUsd)} грн` : null,
    rates.nbuEur ? `НБУ EUR: ${formatRate(rates.nbuEur)} грн` : null,
    rates.kyivUsdBuy && rates.kyivUsdSell
      ? `Готівка Київ USD: ${formatRate(rates.kyivUsdBuy)}/${formatRate(rates.kyivUsdSell)} грн`
      : null,
    rates.kyivEurBuy && rates.kyivEurSell
      ? `Готівка Київ EUR: ${formatRate(rates.kyivEurBuy)}/${formatRate(rates.kyivEurSell)} грн`
      : null,
  ]
    .filter(Boolean)
    .join(', ');

  const prompt = [
    'Ти — головний редактор топового українського фінансового Telegram-каналу «КурсРадар» (@kursradar_ua).',
    'Зроби глибокий, живий, унікальний РЕРАЙТ фінансової новини для Telegram за найкращими стандартами платформи (висока залученість, легка читабельність, жодного копіпасту речень дослівно і жодної згадки першоджерельного Telegram-каналу).',
    'Поверни ТІЛЬКИ валідний JSON у форматі:',
    '{"headline":"...","lead":"...","bullets":["...","..."],"takeaway":"...","closingQuestion":"..."}',
    '',
    'Вимоги:',
    '- headline (45–110 символів): сильний, чіпляючий заголовок з головною цифрою або інтригою (без емодзі на початку — емодзі додасть шаблон, без клікбейту «ШОК»).',
    '- lead (140–340 символів): 1–2 динамічні речення, що одразу розкривають суть новини своїми словами. Збережи всі реальні цифри і факти, не вигадуй нічого зайвого.',
    '- bullets: 2–3 короткі, конкретні пункти-деталі або цифри (по 35–130 символів). Якщо фактів мало, поверни 1–2 найважливіші пункти.',
    '- takeaway (90–220 символів): практичний висновок для гаманця українця — як це впливає на заощадження, ціни чи курс валют. Якщо тема стосується курсу/економіки, органічно згадай поточний орієнтир ринку з наданих цифр.',
    '- closingQuestion (40–120 символів): коротке живе запитання до підписників для реакцій та коментарів.',
    '- Пиши без HTML-тегів і без Markdown-зірочок (чистий текст у кожному полі).',
    '',
    `Оригінальна новина:\n${post.cleanText}`,
    rateHint ? `\nАктуальні курси КурсРадар: ${rateHint}` : '',
  ].join('\n');

  const gatewayToken =
    process.env.AI_GATEWAY_API_KEY?.trim() ||
    oidcToken?.trim() ||
    process.env.VERCEL_OIDC_TOKEN?.trim();

  if (gatewayToken) {
    try {
      const model = process.env.AI_GATEWAY_MODEL?.trim() || 'google/gemini-2.5-flash';
      const res = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${gatewayToken}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.55,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
        signal: AbortSignal.timeout(18_000),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = json.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = parseRewrittenJson(raw, `Vercel AI Gateway (${model})`);
          if (parsed) return parsed;
        }
      }
    } catch {
      // fallback
    }
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.55 },
          }),
          signal: AbortSignal.timeout(18_000),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = parseRewrittenJson(raw, 'Gemini 2.5 Flash');
          if (parsed) return parsed;
        }
      }
    } catch {
      // fallback
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.55,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
        signal: AbortSignal.timeout(18_000),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = json.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = parseRewrittenJson(raw, 'OpenAI gpt-4o-mini');
          if (parsed) return parsed;
        }
      }
    } catch {
      // fallback
    }
  }

  return null;
}

function buildStructuredFallbackPost(
  post: ParsedTelegramChannelPost,
  rates: LiveRateContext
): RewrittenTelegramPost {
  const paragraphs = post.cleanText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const firstBlock = paragraphs[0] ?? post.cleanText;
  const firstLines = firstBlock.split('\n').map((l) => l.trim()).filter(Boolean);
  const headline = (firstLines[0] ?? firstBlock).slice(0, 120);

  const restLines = [
    ...firstLines.slice(1),
    ...paragraphs.slice(1),
  ]
    .join('\n')
    .split('\n')
    .map((l) => l.replace(/^[•\-–—]\s*/, '').trim())
    .filter((l) => l.length >= 15);

  const lead = restLines[0] ?? firstBlock;
  const bullets = restLines.slice(1, 4);

  const takeaway =
    rates.kyivUsdBuy && rates.kyivUsdSell
      ? `Слідкуємо за реакцією готівкового ринку: у Києві долар зараз тримається в межах ${formatRate(rates.kyivUsdBuy)} / ${formatRate(rates.kyivUsdSell)} грн${rates.nbuUsd ? ` (НБУ — ${formatRate(rates.nbuUsd)} грн)` : ''}.`
      : 'Такі новини поступово відображаються на настроях готівкового ринку — варто звіряти курси перед великим обміном.';

  return {
    headline,
    lead,
    bullets,
    takeaway,
    closingQuestion: 'Як вважаєте, як це відіб’ється на курсі гривні найближчим часом?',
    aiProvider: null,
  };
}

/**
 * Оформлює пост за найкращими стандартами Telegram (HTML):
 * - сильний заголовок з емодзі
 * - короткий динамічний лід
 * - структуровані буліти ▸
 * - нативний <blockquote> із висновком для гаманця / курсу
 * - заклик до реакцій/коментарів + нативне посилання на КурсРадар
 */
export function formatTelegramStyledPost(
  rewritten: RewrittenTelegramPost,
  cta: CtaDestination
): string {
  const parts: string[] = [
    `${cta.topicEmoji} <b>${escapeTelegramHtml(rewritten.headline)}</b>`,
    '',
    escapeTelegramHtml(rewritten.lead),
  ];

  if (rewritten.bullets.length > 0) {
    parts.push(
      '',
      ...rewritten.bullets.map((b) => `▸ ${escapeTelegramHtml(b)}`)
    );
  }

  if (rewritten.takeaway) {
    parts.push(
      '',
      `<blockquote>💡 <b>Що це означає на практиці:</b>\n${escapeTelegramHtml(rewritten.takeaway)}</blockquote>`
    );
  }

  if (rewritten.closingQuestion) {
    parts.push('', `💬 <i>${escapeTelegramHtml(rewritten.closingQuestion)}</i>`);
  }

  parts.push(
    '',
    `📍 <a href="${cta.url}">${escapeTelegramHtml(cta.anchorText)}</a>`
  );

  return parts.join('\n');
}

async function wasPostAlreadyPublished(
  postId: string,
  fingerprint: string
): Promise<boolean> {
  const db = getDb();
  if (!db) return false;

  const byId = await db
    .select({ id: syncLogs.id })
    .from(syncLogs)
    .where(
      and(
        eq(syncLogs.adapterKey, ADAPTER_KEY),
        like(syncLogs.message, `[${postId}]%`)
      )
    )
    .limit(1);

  if (byId.length > 0) return true;

  if (fingerprint.length >= 24) {
    const byFp = await db
      .select({ id: syncLogs.id })
      .from(syncLogs)
      .where(
        and(
          eq(syncLogs.adapterKey, ADAPTER_KEY),
          like(syncLogs.message, `%fp:${fingerprint.slice(0, 40)}%`)
        )
      )
      .limit(1);
    if (byFp.length > 0) return true;
  }

  return false;
}

function getVisibleTelegramHtmlLength(html: string): number {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:amp|lt|gt|quot);/g, 'x').length;
}

/**
 * Повертає підпис до фото, який гарантовано вкладається в ліміт Telegram sendPhoto (≤ 1024 символи).
 */
function buildPhotoCaptionWithinLimit(
  rewritten: RewrittenTelegramPost,
  cta: CtaDestination
): string {
  const full = formatTelegramStyledPost(rewritten, cta);
  if (getVisibleTelegramHtmlLength(full) <= 1000) return full;

  // Спроба 1: обмежуємо до 2 булітів і трохи коротшого takeaway
  const compact1 = formatTelegramStyledPost(
    {
      ...rewritten,
      bullets: rewritten.bullets.slice(0, 2),
      takeaway: rewritten.takeaway.slice(0, 180),
    },
    cta
  );
  if (getVisibleTelegramHtmlLength(compact1) <= 1000) return compact1;

  // Спроба 2: без булітів, лише заголовок + лід + takeaway + CTA
  const compact2 = formatTelegramStyledPost(
    {
      ...rewritten,
      lead: rewritten.lead.slice(0, 320),
      bullets: [],
      takeaway: rewritten.takeaway.slice(0, 160),
      closingQuestion: '',
    },
    cta
  );
  if (getVisibleTelegramHtmlLength(compact2) <= 1000) return compact2;

  // Фінальний компактний підпис
  return [
    `${cta.topicEmoji} <b>${escapeTelegramHtml(rewritten.headline.slice(0, 140))}</b>`,
    '',
    escapeTelegramHtml(rewritten.lead.slice(0, 420)),
    '',
    `📍 <a href="${cta.url}">${escapeTelegramHtml(cta.anchorText)}</a>`,
  ].join('\n');
}

export interface TelegramNewsSyncResult {
  ok: boolean;
  published: boolean;
  publishedCount?: number;
  withPhoto?: boolean;
  skipped?: boolean;
  reason: string;
  sourcePostId?: string;
  headline?: string;
  aiProvider?: string | null;
}

export async function runTelegramMpgNewsPublish(options?: {
  force?: boolean;
  oidcToken?: string | null;
}): Promise<TelegramNewsSyncResult> {
  const clock = getKyivClock();

  // Нічний запобіжник (автопостинг у Telegram активний з 08:00 до 22:30 за Києвом)
  if (!options?.force && (clock.totalMinutes < 8 * 60 || clock.totalMinutes > 22 * 60 + 30)) {
    return {
      ok: true,
      published: false,
      skipped: true,
      reason: `Нічне вікно тиші (${clock.timeLabel} за Києвом; автопостинг новин у TG активний 08:00–22:30)`,
    };
  }

  const db = getDb();
  let remainingQuota = MAX_POSTS_PER_RUN;
  if (db && !options?.force) {
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
    const recent = await db
      .select({ id: syncLogs.id })
      .from(syncLogs)
      .where(
        and(
          eq(syncLogs.adapterKey, ADAPTER_KEY),
          eq(syncLogs.status, 'success'),
          gte(syncLogs.executedAt, dayAgo)
        )
      );

    if (recent.length >= MAX_POSTS_PER_24H) {
      return {
        ok: true,
        published: false,
        skipped: true,
        reason: `Досягнуто денний ліміт новин у Telegram (${MAX_POSTS_PER_24H}/добу)`,
      };
    }

    remainingQuota = Math.min(MAX_POSTS_PER_RUN, MAX_POSTS_PER_24H - recent.length);
  } else if (options?.force) {
    remainingQuota = 1;
  }

  let posts: ParsedTelegramChannelPost[];
  try {
    posts = await fetchMpgFinancePosts();
  } catch (err) {
    return {
      ok: false,
      published: false,
      reason: `Не вдалося прочитати @${SOURCE_CHANNEL_USERNAME}: ${err instanceof Error ? err.message : 'помилка мережі'}`,
    };
  }

  const maxAgeCutoff = Date.now() - MAX_POST_AGE_HOURS * 3600 * 1000;
  const eligible = posts.filter((p) => {
    if (!isEligibleChannelPost(p)) return false;
    if (!options?.force && p.publishedAt.getTime() < maxAgeCutoff) return false;
    return true;
  });

  if (eligible.length === 0) {
    return {
      ok: true,
      published: false,
      reason: `Серед останніх постів @${SOURCE_CHANNEL_USERNAME} немає нових нерекламних новин`,
    };
  }

  // Дедуплікуємо в межах самої вибірки (щоб відсіяти дублі на кшталт 13847/13848) та по БД
  const seenLocalFingerprints = new Set<string>();
  const toPublish: Array<{ post: ParsedTelegramChannelPost; fp: string }> = [];

  for (const post of eligible) {
    const fp = getContentFingerprint(post.cleanText);
    if (seenLocalFingerprints.has(fp)) continue;
    seenLocalFingerprints.add(fp);

    const alreadySent = await wasPostAlreadyPublished(post.postId, fp).catch(() => false);
    if (alreadySent) continue;

    toPublish.push({ post, fp });
    if (toPublish.length >= remainingQuota) break;
  }

  if (toPublish.length === 0) {
    return {
      ok: true,
      published: false,
      skipped: true,
      reason: `Усі свіжі новини з @${SOURCE_CHANNEL_USERNAME} вже опубліковані`,
    };
  }

  const rates = await getLiveRatesForTakeaway();
  let lastHeadline: string | undefined;
  let lastPostId: string | undefined;
  let lastAiProvider: string | null = null;
  let lastWithPhoto = false;
  let publishedCount = 0;

  for (const { post, fp } of toPublish) {
    const aiRewritten = await rewritePostWithAi(post, rates, options?.oidcToken);
    const rewritten = aiRewritten ?? buildStructuredFallbackPost(post, rates);
    const cta = pickTopicCta(`${rewritten.headline} ${rewritten.lead}`);
    const htmlMessage = formatTelegramStyledPost(rewritten, cta);

    let sentWithPhoto = false;
    let sendResult: { sent: boolean; reason?: string } = { sent: false };

    if (post.photoUrl) {
      const caption = buildPhotoCaptionWithinLimit(rewritten, cta);
      const photoRes = await sendChannelPhoto(post.photoUrl, caption, {
        parseMode: 'HTML',
        button: { text: cta.buttonText, url: cta.url },
      });
      if (photoRes.sent) {
        sendResult = photoRes;
        sentWithPhoto = true;
      }
    }

    if (!sendResult.sent) {
      sendResult = await sendChannelPost(htmlMessage, {
        parseMode: 'HTML',
        disableWebPagePreview: true,
        button: { text: cta.buttonText, url: cta.url },
      });
    }

    if (!sendResult.sent) {
      if (publishedCount === 0) {
        return {
          ok: false,
          published: false,
          sourcePostId: post.postId,
          headline: rewritten.headline,
          reason: sendResult.reason || 'Не вдалося відправити пост у Telegram-канал',
        };
      }
      break;
    }

    await recordSyncLog({
      adapterKey: ADAPTER_KEY,
      status: 'success',
      updatedCount: 1,
      quarantinedCount: 0,
      message: `[${post.postId}] fp:${fp.slice(0, 40)} | ${sentWithPhoto ? '[photo] ' : ''}${rewritten.headline.slice(0, 80)} (${rewritten.aiProvider ?? 'структурний рерайт'})`,
    }).catch(() => null);

    publishedCount++;
    lastHeadline = rewritten.headline;
    lastPostId = post.postId;
    lastAiProvider = rewritten.aiProvider;
    lastWithPhoto = sentWithPhoto;
  }

  return {
    ok: true,
    published: publishedCount > 0,
    publishedCount,
    withPhoto: lastWithPhoto,
    sourcePostId: lastPostId,
    headline: lastHeadline,
    aiProvider: lastAiProvider,
    reason: lastAiProvider
      ? `Опубліковано ${publishedCount} пост(ів) у Telegram-канал${lastWithPhoto ? ' із фото першоджерела' : ''} з AI-рерайтом (${lastAiProvider})`
      : `Опубліковано ${publishedCount} пост(ів) у Telegram-канал${lastWithPhoto ? ' із фото першоджерела' : ''}`,
  };
}

/**
 * Самовідновлюваний catch-up із 30-хвилинного крона sync-rates (у денний час 08:00–22:30 за Києвом).
 */
export async function runTelegramMpgNewsCatchUp(
  oidcToken?: string | null
): Promise<TelegramNewsSyncResult | null> {
  const clock = getKyivClock();
  if (clock.totalMinutes < 8 * 60 || clock.totalMinutes > 22 * 60 + 30) {
    return null;
  }
  return runTelegramMpgNewsPublish({ force: false, oidcToken });
}
