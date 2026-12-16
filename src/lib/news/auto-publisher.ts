import { and, desc, eq, gte, isNotNull } from 'drizzle-orm';
import { getDb } from '@/db';
import { articles } from '@/db/schema';
import { createArticle, type ArticleCategory } from '@/lib/data/articles';
import { getBenchmarks, getBranchesForCity } from '@/lib/data/repository';
import { sendAdminAlert, sendChannelPost } from '@/lib/telegram';
import { formatArticleThreadsPost, publishThreadsPostWithReply } from '@/lib/threads';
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

const STRONG_TITLE_FX_KEYWORDS = [
  'курс',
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
  'мвф',
  'макрофін',
];

const CURRENCY_MENTION_KEYWORDS = ['долар', 'євро', 'злотий'];

const MARKET_CONTEXT_KEYWORDS = [
  'україн',
  'курс',
  'нбу',
  'гривн',
  'обмін',
  'банк',
  'транш',
  'бюджет',
  'міжбанк',
  'готівк',
  'резерв',
  'інфляц',
];

const OFFTOPIC_TITLE_PATTERNS = [
  'оштрафувал',
  'штраф',
  'футбол',
  'трансфер',
  'meta',
  'netflix',
  'google оштраф',
  'apple оштраф',
];

function isRelevantFxNews(item: ParsedRssItem): boolean {
  const titleLower = item.title.toLowerCase();
  const fullLower = `${item.title} ${item.description}`.toLowerCase();

  if (OFFTOPIC_TITLE_PATTERNS.some((kw) => titleLower.includes(kw))) {
    return false;
  }

  if (STRONG_TITLE_FX_KEYWORDS.some((kw) => titleLower.includes(kw))) {
    return true;
  }

  if (CURRENCY_MENTION_KEYWORDS.some((kw) => titleLower.includes(kw))) {
    return MARKET_CONTEXT_KEYWORDS.some((kw) => fullLower.includes(kw));
  }

  return false;
}

function cleanHeadline(rawTitle: string): string {
  return rawTitle
    .replace(/\s*[—–\-|:]\s*(деталі|подробиці|змі|відео|фото|інфографіка)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function significantWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-zа-яіїєґ0-9\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

function hasHighOverlap(a: string, b: string): boolean {
  const wa = significantWords(a);
  const wb = significantWords(b);
  if (wa.length === 0 || wb.length === 0) return false;

  // Перевірка спільного початку (перші 5 значущих слів)
  const headA = new Set(wa.slice(0, 5));
  const headB = wb.slice(0, 6);
  const headMatches = headB.filter((w) => headA.has(w)).length;
  if (headMatches >= Math.min(3, headA.size)) return true;

  // Загальний Jaccard / перекриття коротшого тексту
  const setA = new Set(wa);
  const setB = new Set(wb);
  let common = 0;
  for (const w of setA) {
    if (setB.has(w)) common++;
  }
  const minLen = Math.min(setA.size, setB.size);
  return minLen > 0 && common / minLen >= 0.55;
}

function buildNonRedundantExcerpt(
  title: string,
  description: string,
  market: Awaited<ReturnType<typeof getLiveMarketSnapshot>>
): string {
  const cleanDesc = description.replace(/\s+/g, ' ').trim();

  // Якщо опис не повторює заголовок — використовуємо його
  if (cleanDesc.length >= 45 && !hasHighOverlap(title, cleanDesc)) {
    return cleanDesc.slice(0, 300);
  }

  // Якщо в описі кілька речень — беремо ті, що не дублюють заголовок
  const sentences = cleanDesc
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25);

  const nonOverlapping = sentences.filter((s) => !hasHighOverlap(title, s));
  if (nonOverlapping.length > 0) {
    return nonOverlapping.join(' ').slice(0, 300);
  }

  // Фолбек: генеруємо окремий лід під кутом валютного ринку без тавтології
  const rateHint =
    market.cashUsdBuy && market.cashUsdSell
      ? `Станом на зараз у Києві готівковий долар торгується по ${formatRate(market.cashUsdBuy)}/${formatRate(market.cashUsdSell)} ₴${market.nbuEur ? `, офіційний курс євро НБУ — ${formatRate(market.nbuEur)} ₴` : ''}.`
      : 'Розбираємо вплив події на готівковий ринок валют та актуальні котирування в обмінниках України.';

  return `Що ця новина означає для валютного ринку та курсу гривні. ${rateHint}`.slice(0, 300);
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
    '- title: 45–100 символів, інформативний SEO-заголовок українською без клікбейт-хвостів на кшталт "— деталі".',
    '- excerpt: 1–2 речення (120–240 символів) для анонсу. ЗАБОРОНЕНО починати excerpt тими самими словами, що й title, або повторювати заголовок — подай інший кут (наслідок, деталі або вплив на курс гривні).',
    '- content: 3–4 абзаци, розділені порожнім рядком, з 1–2 підзаголовками формату "## Підзаголовок". ЗАБОРОНЕНО дублювати excerpt у першому абзаці content. Додай короткий контекст поточного готівкового ринку з наданих цифр, і в кінці рядок "За матеріалами ' +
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
  const title = cleanHeadline(item.title).slice(0, 155);
  const cleanSummary =
    item.description.length >= 40
      ? item.description.replace(/\s+/g, ' ').trim()
      : '';
  const excerpt = buildNonRedundantExcerpt(title, item.description, market);

  const marketLines: string[] = [];
  if (market.nbuUsd) {
    marketLines.push(
      `Офіційний курс НБУ сьогодні: USD — ${formatRate(market.nbuUsd)} ₴${market.nbuEur ? `, EUR — ${formatRate(market.nbuEur)} ₴` : ''}.`
    );
  }
  if (market.cashUsdBuy && market.cashUsdSell) {
    marketLines.push(
      `Найкращі пропозиції в готівкових обмінниках Києва на цей момент: купівля долара до ${formatRate(market.cashUsdBuy)} ₴, продаж — від ${formatRate(market.cashUsdSell)} ₴${market.cashEurSell ? ` (євро — від ${formatRate(market.cashEurSell)} ₴)` : ''}.`
    );
  }

  const contentParts: string[] = [];

  // Додаємо детальний опис першоджерела в тіло статті, лише якщо він не дублює excerpt
  if (cleanSummary && cleanSummary.toLowerCase() !== excerpt.toLowerCase()) {
    contentParts.push('## Суть події', cleanSummary);
  }

  contentParts.push(
    '## Контекст готівкового ринку України',
    marketLines.length > 0
      ? marketLines.join(' ')
      : 'Актуальні роздрібні та оптові курси в обмінниках 20 міст України оновлюються на КурсРадар кожні 30 хвилин.',
    '## На що звернути увагу при обміні',
    '- Порівнюйте роздрібний та оптовий курс (від $500–$1000 спред зазвичай на 5–15 коп. вигідніший).\n- Перевіряйте час останньої перевірки курсу каси перед візитом.\n- Перед поїздкою надішліть запит на підтвердження курсу та наявності готівки на сторінці обраного відділення (остаточний курс на касі може відрізнятися до моменту підтвердження).',
    `За матеріалами ${item.sourceName}.`
  );

  return {
    title,
    excerpt,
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
  autoPublish?: boolean;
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

  const shouldPublishImmediately = Boolean(options?.autoPublish);

  const created = await createArticle({
    title: draft.title,
    excerpt: draft.excerpt,
    content: draft.content,
    category: detectCategory(fresh),
    citySlug: null,
    authorType: 'admin',
    authorName: 'Редакція КурсРадар',
    status: shouldPublishImmediately ? 'published' : 'pending_review',
    sourceUrl: fresh.link,
    sourceName: fresh.sourceName,
  });

  if (shouldPublishImmediately) {
    // Авторепост нової статті у Telegram-канал та Threads (якщо налаштовано)
    await Promise.allSettled([
      sendChannelPost(
        [
          `📰 ${created.title}`,
          '',
          created.excerpt,
          '',
          `👉 Читати повністю: https://kursradar.com.ua/news/${created.slug}`,
        ].join('\n')
      ),
      publishThreadsPostWithReply(formatArticleThreadsPost(created)),
    ]);
  } else {
    // Надсилаємо сповіщення адміну для перевірки перед публікацією
    await sendAdminAlert(
      [
        '📰 Нова RSS-новина на модерацію',
        `Заголовок: ${created.title}`,
        `Джерело: ${fresh.sourceName} (${fresh.link})`,
        'Перевірити та опублікувати: https://kursradar.com.ua/admin',
      ].join('\n')
    ).catch(() => null);
  }

  return {
    published: shouldPublishImmediately,
    reason: shouldPublishImmediately
      ? aiDraft
        ? 'Опубліковано з AI-рерайтом (Gemini)'
        : 'Опубліковано редакційний дайджест із живим курсом'
      : 'Додано на модерацію в адмінку (потрібне підтвердження перед публікацією)',
    article: {
      id: created.id,
      slug: created.slug,
      title: created.title,
      rewrittenWithAi: Boolean(aiDraft),
    },
  };
}
