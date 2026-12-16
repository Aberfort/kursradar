import { and, desc, eq, gte, isNotNull } from 'drizzle-orm';
import { getDb } from '@/db';
import { articles } from '@/db/schema';
import { createArticle, type ArticleCategory } from '@/lib/data/articles';
import { getBenchmarks, getBranchesForCity } from '@/lib/data/repository';
import { sendChannelPost } from '@/lib/telegram';
import { formatRate } from '@/lib/utils';

interface RssFeedSource {
  name: string;
  url: string;
}

interface ParsedRssItem {
  sourceName: string;
  title: string;
  link: string;
  description: string;
  pubDate: Date;
}

const RSS_SOURCES: RssFeedSource[] = [
  { name: 'Finance.ua', url: 'https://news.finance.ua/ua/rss' },
  { name: 'Економічна правда', url: 'https://www.epravda.com.ua/rss/news/' },
];

const FX_KEYWORDS = [
  'долар',
  'євро',
  'курс',
  'нбу',
  'валют',
  'гривн',
  'обмін',
  'міжбанк',
  'інфляц',
  'обліков',
  'резерв',
  'готівк',
  'приватбанк',
  'monobank',
  'нацбанк',
];

const MAX_AUTO_PER_24H = 2;
const MIN_COOLDOWN_HOURS = 8;

function decodeEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? decodeEntities(m[1]) : '';
}

function parseRssXml(xml: string, sourceName: string): ParsedRssItem[] {
  const items: ParsedRssItem[] = [];
  const itemMatches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);
  for (const m of itemMatches) {
    const block = m[1];
    const title = extractTag(block, 'title');
    const link = extractTag(block, 'link');
    const description = extractTag(block, 'description');
    const pubRaw = extractTag(block, 'pubDate');
    if (!title || !link) continue;

    const pubDate = pubRaw ? new Date(pubRaw) : new Date();
    items.push({
      sourceName,
      title,
      link,
      description,
      pubDate: Number.isNaN(pubDate.getTime()) ? new Date() : pubDate,
    });
  }
  return items;
}

const TITLE_FX_KEYWORDS = [
  'курс',
  'долар',
  'євро',
  'нбу',
  'нацбанк',
  'валют',
  'гривн',
  'обмін',
  'міжбанк',
  'інфляц',
  'обліков',
  'готівк',
  'приватбанк',
  'monobank',
  'резерв',
];

function isRelevantFxNews(item: ParsedRssItem): boolean {
  const titleLower = item.title.toLowerCase();
  return TITLE_FX_KEYWORDS.some((kw) => titleLower.includes(kw));
}

function detectCategory(item: ParsedRssItem): ArticleCategory {
  const text = `${item.title} ${item.description}`.toLowerCase();
  if (text.includes('нбу') || text.includes('нацбанк') || text.includes('обліков')) {
    return 'nbu';
  }
  if (text.includes('порад') || text.includes('як ') || text.includes('обмін')) {
    return 'tips';
  }
  return 'market';
}

async function getLiveMarketSnapshot() {
  const [benchmarks, kyivBranches] = await Promise.all([
    getBenchmarks().catch(() => []),
    getBranchesForCity({ citySlug: 'kyiv' }).catch(() => []),
  ]);

  const nbuUsd = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'USD');
  const nbuEur = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'EUR');

  const usdRates = kyivBranches
    .map((b) => b.rates.find((r) => r.currencyCode === 'USD'))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));
  const eurRates = kyivBranches
    .map((b) => b.rates.find((r) => r.currencyCode === 'EUR'))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  return {
    nbuUsd: nbuUsd?.buyRate ?? null,
    nbuEur: nbuEur?.buyRate ?? null,
    cashUsdBuy: usdRates.length ? Math.max(...usdRates.map((r) => r.buyRate)) : null,
    cashUsdSell: usdRates.length ? Math.min(...usdRates.map((r) => r.sellRate)) : null,
    cashEurSell: eurRates.length ? Math.min(...eurRates.map((r) => r.sellRate)) : null,
  };
}

async function rewriteWithGemini(
  item: ParsedRssItem,
  marketContext: string
): Promise<{ title: string; excerpt: string; content: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const prompt = [
    'Ти — фінансовий редактор українського сервісу моніторингу обмінників КурсРадар (kursradar.com.ua).',
    'Зроби якісний, унікальний український рерайт фінансової новини на основі фактів нижче (без вигадування цифр і без копіювання речень дослівно).',
    'Поверни ТІЛЬКИ валідний JSON у форматі: {"title":"...","excerpt":"...","content":"..."}.',
    'Вимоги:',
    '- title: 50–110 символів, інформативний SEO-заголовок українською.',
    '- excerpt: 1–2 речення (120–240 символів) для анонсу.',
    '- content: 3–4 абзаци, розділені порожнім рядком, з 1–2 підзаголовками формату "## Підзаголовок", додай короткий контекст поточного готівкового ринку з наданих цифр, і в кінці рядок "За матеріалами ' +
      item.sourceName +
      '."',
    '',
    `Оригінальний заголовок: ${item.title}`,
    `Короткий опис джерела: ${item.description}`,
    `Актуальний ринковий контекст КурсРадар: ${marketContext}`,
  ].join('\n');

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.5 },
        }),
        signal: AbortSignal.timeout(15000),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    const parsed = JSON.parse(rawText) as {
      title?: string;
      excerpt?: string;
      content?: string;
    };
    if (!parsed.title || !parsed.excerpt || !parsed.content) return null;
    return {
      title: parsed.title.trim().slice(0, 155),
      excerpt: parsed.excerpt.trim().slice(0, 340),
      content: parsed.content.trim(),
    };
  } catch {
    return null;
  }
}

function buildEditorialDigest(
  item: ParsedRssItem,
  market: Awaited<ReturnType<typeof getLiveMarketSnapshot>>
): { title: string; excerpt: string; content: string } {
  const cleanSummary =
    item.description.length >= 40
      ? item.description
      : `Огляд події на валютному ринку України: ${item.title}.`;

  const marketLines: string[] = [];
  if (market.nbuUsd) {
    marketLines.push(`Офіційний курс НБУ сьогодні: USD — ${formatRate(market.nbuUsd)} ₴${market.nbuEur ? `, EUR — ${formatRate(market.nbuEur)} ₴` : ''}.`);
  }
  if (market.cashUsdBuy && market.cashUsdSell) {
    marketLines.push(
      `Найкращі пропозиції в готівкових обмінниках Києва на цей момент: купівля долара до ${formatRate(market.cashUsdBuy)} ₴, продаж — від ${formatRate(market.cashUsdSell)} ₴${market.cashEurSell ? ` (євро — від ${formatRate(market.cashEurSell)} ₴)` : ''}.`
    );
  }

  const contentParts = [
    cleanSummary,
    '## Контекст готівкового ринку України',
    marketLines.length > 0
      ? marketLines.join(' ')
      : 'Актуальні роздрібні та оптові курси в обмінниках 20 міст України оновлюються на КурсРадар кожні 30 хвилин.',
    '## На що звернути увагу при обміні',
    '- Порівнюйте роздрібний та оптовий курс (від $500–$1000 спред зазвичай на 5–15 коп. вигідніший).\n- Перевіряйте час останньої перевірки курсу каси перед візитом.\n- Перед поїздкою надішліть запит на підтвердження курсу та наявності готівки на сторінці обраного відділення (остаточний курс на касі може відрізнятися до моменту підтвердження).',
    `За матеріалами ${item.sourceName}.`,
  ];

  return {
    title: item.title.slice(0, 155),
    excerpt: cleanSummary.slice(0, 320),
    content: contentParts.join('\n\n'),
  };
}

export interface AutoNewsSyncResult {
  published: boolean;
  reason: string;
  article?: { id: number; slug: string; title: string; rewrittenWithAi: boolean };
}

export async function runAutoNewsPublish(options?: {
  force?: boolean;
}): Promise<AutoNewsSyncResult> {
  const db = getDb();
  if (!db) {
    return { published: false, reason: 'База даних недоступна' };
  }

  // 1. Антиспам-перевірка частоти публікацій (якщо не примусовий запуск з адмінки)
  if (!options?.force) {
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
    const recentAuto = await db
      .select({ id: articles.id, createdAt: articles.createdAt })
      .from(articles)
      .where(and(isNotNull(articles.sourceUrl), gte(articles.createdAt, dayAgo)))
      .orderBy(desc(articles.createdAt));

    if (recentAuto.length >= MAX_AUTO_PER_24H) {
      return {
        published: false,
        reason: `Досягнуто денний ліміт автопублікацій (${MAX_AUTO_PER_24H}/добу)`,
      };
    }

    if (recentAuto.length > 0) {
      const hoursSinceLast =
        (Date.now() - recentAuto[0].createdAt.getTime()) / (3600 * 1000);
      if (hoursSinceLast < MIN_COOLDOWN_HOURS) {
        return {
          published: false,
          reason: `Інтервал між автопублікаціями — щонайменше ${MIN_COOLDOWN_HOURS} год (минуло ${hoursSinceLast.toFixed(1)} год)`,
        };
      }
    }
  }

  // 2. Збираємо RSS-стрічки паралельно
  const settled = await Promise.allSettled(
    RSS_SOURCES.map(async (src) => {
      const res = await fetch(src.url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; KursRadarBot/1.0)' },
        signal: AbortSignal.timeout(10000),
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`${src.name} HTTP ${res.status}`);
      const xml = await res.text();
      return parseRssXml(xml, src.name);
    })
  );

  const candidates = settled
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .filter(isRelevantFxNews)
    .sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());

  if (candidates.length === 0) {
    return { published: false, reason: 'Не знайдено свіжих валютних новин у RSS' };
  }

  // 3. Відсіюємо вже опубліковані за sourceUrl
  const existingUrls = new Set(
    (
      await db
        .select({ sourceUrl: articles.sourceUrl })
        .from(articles)
        .where(isNotNull(articles.sourceUrl))
    )
      .map((r) => r.sourceUrl)
      .filter((u): u is string => Boolean(u))
  );

  const fresh = candidates.find((c) => !existingUrls.has(c.link));
  if (!fresh) {
    return { published: false, reason: 'Усі релевантні новини з RSS вже опубліковано' };
  }

  // 4. Формуємо текст (AI-рерайт через Gemini, якщо задано GEMINI_API_KEY, інакше редакційний дайджест із живими курсами)
  const market = await getLiveMarketSnapshot();
  const marketContext = `НБУ USD: ${market.nbuUsd ? formatRate(market.nbuUsd) : '—'} ₴, готівка Київ USD: ${market.cashUsdBuy ? formatRate(market.cashUsdBuy) : '—'}/${market.cashUsdSell ? formatRate(market.cashUsdSell) : '—'} ₴`;

  const aiDraft = await rewriteWithGemini(fresh, marketContext);
  const draft = aiDraft ?? buildEditorialDigest(fresh, market);

  const created = await createArticle({
    title: draft.title,
    excerpt: draft.excerpt,
    content: draft.content,
    category: detectCategory(fresh),
    citySlug: null,
    authorType: 'admin',
    authorName: 'Редакція КурсРадар',
    status: 'published',
    sourceUrl: fresh.link,
    sourceName: fresh.sourceName,
  });

  // Авторепост нової статті у Telegram-канал (якщо задано TELEGRAM_CHANNEL_ID)
  await sendChannelPost(
    [
      `📰 ${created.title}`,
      '',
      created.excerpt,
      '',
      `👉 Читати повністю: https://kursradar.com.ua/news/${created.slug}`,
    ].join('\n')
  ).catch(() => null);

  return {
    published: true,
    reason: aiDraft
      ? 'Опубліковано з AI-рерайтом (Gemini)'
      : 'Опубліковано редакційний дайджест із живим курсом',
    article: {
      id: created.id,
      slug: created.slug,
      title: created.title,
      rewrittenWithAi: Boolean(aiDraft),
    },
  };
}
