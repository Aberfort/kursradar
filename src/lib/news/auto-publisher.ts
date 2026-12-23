import { and, desc, eq, gte, isNotNull } from 'drizzle-orm';
import { getDb } from '@/db';
import { articles } from '@/db/schema';
import { getAdminUrl } from '@/lib/auth';
import { createArticle, type ArticleCategory } from '@/lib/data/articles';
import { getCityMarketSummaries } from '@/lib/data/city-summaries';
import { getBenchmarks, recordSyncLog } from '@/lib/data/repository';
import { getKyivClock } from '@/lib/digest';
import { sendAdminAlert } from '@/lib/telegram';
import {
  formatArticleThreadsConversation,
  publishThreadsConversation,
  type ThreadsPublishResult,
} from '@/lib/threads';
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
  fullTextSnippet?: string;
  imageUrl?: string | null;
  pubDate: Date;
}

const RSS_SOURCES: RssFeedSource[] = [
  { name: 'Finance.ua', url: 'https://news.finance.ua/ua/rss' },
  { name: 'Економічна правда', url: 'https://www.epravda.com.ua/rss/news/' },
];

const MAX_AUTO_PER_24H = 2;
const MIN_COOLDOWN_HOURS = 7;

function decodeEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#039;/g, "'")
    .replace(/&#8217;/g, '’')
    .replace(/&#8211;/g, '–')
    .replace(/&#8212;/g, '—')
    .replace(/&#171;/g, '«')
    .replace(/&#187;/g, '»')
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
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}

function extractTag(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? decodeEntities(m[1]) : '';
}

const INVALID_IMAGE_URL_PATTERNS = [
  /favicon/i,
  /sprite/i,
  /1x1/i,
  /pixel\.(gif|png)/i,
  /spacer\.(gif|png)/i,
  /blank\.(gif|png)/i,
  /\.svg(\?|$)/i,
  /\.ico(\?|$)/i,
];

export function normalizeSourceImageUrl(
  rawUrl: string | undefined | null,
  baseUrl?: string
): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const cleaned = rawUrl
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .trim()
    .replace(/^['"]|['"]$/g, '');

  if (!cleaned || cleaned.startsWith('data:') || cleaned.startsWith('blob:')) {
    return null;
  }

  try {
    const resolved = baseUrl ? new URL(cleaned, baseUrl) : new URL(cleaned);
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') {
      return null;
    }
    if (resolved.protocol === 'http:') {
      resolved.protocol = 'https:';
    }
    const finalUrl = resolved.toString();
    if (INVALID_IMAGE_URL_PATTERNS.some((re) => re.test(finalUrl))) {
      return null;
    }
    return finalUrl;
  } catch {
    return null;
  }
}

function extractRssItemImage(block: string, link: string): string | null {
  const patterns = [
    /<enclosure\b[^>]*\burl=["']([^"']+)["'][^>]*\btype=["']image\/[^"']+["'][^>]*>/i,
    /<enclosure\b[^>]*\btype=["']image\/[^"']+["'][^>]*\burl=["']([^"']+)["'][^>]*>/i,
    /<media:content\b[^>]*\burl=["']([^"']+)["'][^>]*>/i,
    /<media:thumbnail\b[^>]*\burl=["']([^"']+)["'][^>]*>/i,
    /<enclosure\b[^>]*\burl=["']([^"']+\.(?:jpe?g|png|webp)(?:\?[^"']*)?)["'][^>]*>/i,
    /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/i,
  ];
  for (const re of patterns) {
    const match = block.match(re);
    const normalized = normalizeSourceImageUrl(match?.[1], link);
    if (normalized) return normalized;
  }
  return null;
}

function parseRssXml(xml: string, sourceName: string): ParsedRssItem[] {
  const items: ParsedRssItem[] = [];
  const itemMatches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);
  for (const m of itemMatches) {
    const block = m[1];
    const title = extractTag(block, 'title');
    const link = extractTag(block, 'link');
    const description = extractTag(block, 'description');
    const contentEncoded = extractTag(block, 'content:encoded') || extractTag(block, 'fulltext');
    const pubRaw = extractTag(block, 'pubDate');
    if (!title || !link) continue;

    const pubDate = pubRaw ? new Date(pubRaw) : new Date();
    items.push({
      sourceName,
      title,
      link,
      description,
      fullTextSnippet: contentEncoded.length > description.length ? contentEncoded : undefined,
      imageUrl: extractRssItemImage(block, link),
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

const CURRENCY_MENTION_KEYWORDS = ['долар', 'євро', 'злотий', 'франк', 'фунт'];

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
  'кримінал',
  'хабар',
  'дтп',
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

const BOILERPLATE_PATTERNS = [
  /читайте також/i,
  /підписуйтесь на/i,
  /підпишіться на/i,
  /слідкуйте за нами/i,
  /усі права захищен/i,
  /використання матеріалів/i,
  /реклама на сайті/i,
  /cookie/i,
  /telegram-канал/i,
  /наш телеграм/i,
  /^нагадаємо[,:]?\s*$/i,
  /^партнерська\s/i,
];

function isCleanProseParagraph(text: string): boolean {
  if (text.length < 45 || text.length > 1400) return false;
  if (BOILERPLATE_PATTERNS.some((re) => re.test(text))) return false;
  // Відсіюємо заголовки-посилання із сайдбарів, які не закінчуються крапкою/розділовим знаком речення
  if (!/[.!?»"')]$/.test(text) && text.length < 110) return false;
  return true;
}

/**
 * 1) Витягує чистий текст статті з EditorJS JSON у __NEXT_DATA__ (Finance.ua тощо).
 */
function extractFromNextData(html: string): string[] {
  const match = html.match(/<script\s+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match) return [];

  try {
    const data = JSON.parse(match[1]) as {
      props?: {
        pageProps?: {
          content?: { Body?: string; body?: string };
          dehydratedState?: {
            queries?: Array<{
              state?: { data?: { pages?: Array<{ data?: { Body?: string } }> } };
            }>;
          };
        };
      };
    };

    const rawBody =
      data.props?.pageProps?.content?.Body ||
      data.props?.pageProps?.content?.body ||
      data.props?.pageProps?.dehydratedState?.queries?.[0]?.state?.data?.pages?.[0]?.data?.Body;

    if (!rawBody || typeof rawBody !== 'string') return [];

    const editorObj = JSON.parse(rawBody) as {
      blocks?: Array<{
        type?: string;
        data?: { text?: string; items?: Array<string | { content?: string }> };
      }>;
    };

    if (!Array.isArray(editorObj.blocks)) return [];

    const paragraphs: string[] = [];
    for (const block of editorObj.blocks) {
      if (block.type === 'paragraph' || block.type === 'quote') {
        const clean = decodeEntities(block.data?.text ?? '');
        if (clean.length >= 30 && !BOILERPLATE_PATTERNS.some((re) => re.test(clean))) {
          paragraphs.push(clean);
        }
      } else if (block.type === 'list' && Array.isArray(block.data?.items)) {
        const items = block.data.items
          .map((it) => decodeEntities(typeof it === 'string' ? it : (it?.content ?? '')))
          .filter((t) => t.length >= 15);
        if (items.length > 0) {
          paragraphs.push(items.map((it) => `- ${it}`).join('\n'));
        }
      }
    }
    return paragraphs.slice(0, 14);
  } catch {
    return [];
  }
}

/**
 * 2) Витягує articleBody із JSON-LD NewsArticle / Article, якщо джерело його надає.
 */
function extractFromJsonLd(html: string): string[] {
  const matches = html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  for (const m of matches) {
    try {
      const obj = JSON.parse(m[1]) as { articleBody?: string };
      if (typeof obj.articleBody === 'string' && obj.articleBody.length >= 120) {
        const parts = obj.articleBody
          .split(/\n+/)
          .map((s) => decodeEntities(s))
          .filter(isCleanProseParagraph);
        if (parts.length > 0) return parts.slice(0, 14);
      }
    } catch {
      // ignore invalid JSON-LD
    }
  }
  return [];
}

/**
 * 3) Витягує абзаци з конкретного контейнера тіла новини (Економічна правда `post_news_text` тощо),
 * відрізаючи сусідні блоки «Читайте також» / теги / інші новини.
 */
function extractFromArticleContainer(html: string): string[] {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<(nav|footer|header|aside|form)\b[\s\S]*?<\/\1>/gi, ' ');

  // Пріоритет: відомі контейнери тексту новини (Epravda: post_news_text)
  let scope = '';
  const containerStart = stripped.search(
    /class=["'][^"']*\b(post_news_text|post__text|post_text|article__text|article__body|article-content|news-content|entry-content)\b[^"']*["']/i
  );
  if (containerStart !== -1) {
    const afterStart = stripped.slice(containerStart);
    const stopIdx = afterStart.search(
      /class=["'][^"']*\b(post_news_tags|section_other_news|post_news_service|related|comments|share)\b[^"']*["']/i
    );
    scope = stopIdx > 100 ? afterStart.slice(0, stopIdx) : afterStart.slice(0, 18_000);
  } else {
    const articleMatch = stripped.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
    scope = articleMatch ? articleMatch[1] : stripped;
  }

  // Видаляємо картки-посилання <a ...><p>...</p></a>, щоб заголовки сусідніх новин ніколи не потрапляли в текст
  const withoutLinkCards = scope.replace(/<a\b[^>]*>\s*<p\b[\s\S]*?<\/p>\s*<\/a>/gi, ' ');

  const paragraphs: string[] = [];
  const seen = new Set<string>();
  for (const pm of withoutLinkCards.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const clean = decodeEntities(pm[1]);
    if (!isCleanProseParagraph(clean)) continue;
    const key = clean.slice(0, 60).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    paragraphs.push(clean);
    if (paragraphs.length >= 14) break;
  }

  return paragraphs;
}

function extractImageFromJsonLdNode(node: unknown, pageUrl: string): string | null {
  if (!node || typeof node !== 'object') return null;
  const obj = node as Record<string, unknown>;

  if (Array.isArray(obj['@graph'])) {
    for (const item of obj['@graph']) {
      const found = extractImageFromJsonLdNode(item, pageUrl);
      if (found) return found;
    }
  }

  const img = obj.image ?? obj.thumbnailUrl;
  if (typeof img === 'string') {
    return normalizeSourceImageUrl(img, pageUrl);
  }
  if (Array.isArray(img)) {
    for (const entry of img) {
      if (typeof entry === 'string') {
        const u = normalizeSourceImageUrl(entry, pageUrl);
        if (u) return u;
      } else if (entry && typeof entry === 'object' && typeof (entry as { url?: unknown }).url === 'string') {
        const u = normalizeSourceImageUrl((entry as { url: string }).url, pageUrl);
        if (u) return u;
      }
    }
  } else if (img && typeof img === 'object' && typeof (img as { url?: unknown }).url === 'string') {
    return normalizeSourceImageUrl((img as { url: string }).url, pageUrl);
  }
  return null;
}

function extractImageFromNextData(html: string, pageUrl: string): string | null {
  const match = html.match(/<script\s+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match) return null;
  try {
    const data = JSON.parse(match[1]) as {
      props?: {
        pageProps?: {
          content?: Record<string, unknown>;
          dehydratedState?: {
            queries?: Array<{
              state?: { data?: { pages?: Array<{ data?: Record<string, unknown> }> } };
            }>;
          };
        };
      };
    };

    const content =
      data.props?.pageProps?.content ??
      data.props?.pageProps?.dehydratedState?.queries?.[0]?.state?.data?.pages?.[0]?.data;

    if (!content) return null;

    const directCandidates = [
      content.Image,
      content.image,
      content.Cover,
      content.cover,
      content.MainImage,
      content.mainImage,
      content.PreviewImage,
      content.previewImage,
      content.Thumbnail,
      content.thumbnail,
    ];
    for (const cand of directCandidates) {
      if (typeof cand === 'string') {
        const u = normalizeSourceImageUrl(cand, pageUrl);
        if (u) return u;
      } else if (cand && typeof cand === 'object' && typeof (cand as { url?: unknown }).url === 'string') {
        const u = normalizeSourceImageUrl((cand as { url: string }).url, pageUrl);
        if (u) return u;
      }
    }

    const rawBody = content.Body ?? content.body;
    if (typeof rawBody === 'string') {
      const editorObj = JSON.parse(rawBody) as {
        blocks?: Array<{ type?: string; data?: { file?: { url?: string }; url?: string } }>;
      };
      if (Array.isArray(editorObj.blocks)) {
        for (const block of editorObj.blocks) {
          if (block.type === 'image') {
            const u = normalizeSourceImageUrl(block.data?.file?.url ?? block.data?.url, pageUrl);
            if (u) return u;
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Витягує головне зображення статті зі сторінки першоджерела:
 * og:image -> twitter:image -> JSON-LD image -> __NEXT_DATA__ -> link[rel=image_src].
 */
export function extractImageFromHtml(html: string, pageUrl: string): string | null {
  const metaKeys = ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src'];

  for (const key of metaKeys) {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const metaMatch =
      html.match(
        new RegExp(
          `<meta\\b[^>]*(?:property|name)=["']${escapedKey}["'][^>]*content=["']([^"']+)["'][^>]*>`,
          'i'
        )
      ) ??
      html.match(
        new RegExp(
          `<meta\\b[^>]*content=["']([^"']+)["'][^>]*(?:property|name)=["']${escapedKey}["'][^>]*>`,
          'i'
        )
      );
    const normalized = normalizeSourceImageUrl(metaMatch?.[1], pageUrl);
    if (normalized) return normalized;
  }

  const ldMatches = html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  for (const m of ldMatches) {
    try {
      const parsed = JSON.parse(m[1]);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        const u = extractImageFromJsonLdNode(item, pageUrl);
        if (u) return u;
      }
    } catch {
      // ignore invalid JSON-LD
    }
  }

  const fromNext = extractImageFromNextData(html, pageUrl);
  if (fromNext) return fromNext;

  const linkMatch =
    html.match(/<link\b[^>]*rel=["']image_src["'][^>]*href=["']([^"']+)["'][^>]*>/i) ??
    html.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']image_src["'][^>]*>/i);
  return normalizeSourceImageUrl(linkMatch?.[1], pageUrl);
}

/**
 * Завантажує повний текст та головне зображення першоджерела за один HTTP-запит.
 */
export async function fetchSourceArticleData(url: string): Promise<{
  paragraphs: string[];
  imageUrl: string | null;
}> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(8500),
      cache: 'no-store',
    });
    if (!res.ok) return { paragraphs: [], imageUrl: null };
    const html = await res.text();
    const imageUrl = extractImageFromHtml(html, url);

    const fromNext = extractFromNextData(html);
    if (fromNext.length > 0) return { paragraphs: fromNext, imageUrl };

    const fromLd = extractFromJsonLd(html);
    if (fromLd.length > 0) return { paragraphs: fromLd, imageUrl };

    return { paragraphs: extractFromArticleContainer(html), imageUrl };
  } catch {
    return { paragraphs: [], imageUrl: null };
  }
}

/**
 * Завантажує повний текст першоджерела (спочатку зі структурованих даних __NEXT_DATA__ / JSON-LD,
 * потім із контейнера тіла статті), щоб формувати повноцінний матеріал без сміття із сайдбарів.
 */
export async function fetchSourceArticleParagraphs(url: string): Promise<string[]> {
  const { paragraphs } = await fetchSourceArticleData(url);
  return paragraphs;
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

  const headA = new Set(wa.slice(0, 5));
  const headB = wb.slice(0, 6);
  const headMatches = headB.filter((w) => headA.has(w)).length;
  if (headMatches >= Math.min(3, headA.size)) return true;

  const setA = new Set(wa);
  const setB = new Set(wb);
  let common = 0;
  for (const w of setA) {
    if (setB.has(w)) common++;
  }
  const minLen = Math.min(setA.size, setB.size);
  return minLen > 0 && common / minLen >= 0.55;
}

function detectCategory(item: ParsedRssItem, bodyText: string): ArticleCategory {
  const text = `${item.title} ${item.description} ${bodyText.slice(0, 400)}`.toLowerCase();
  if (text.includes('нбу') || text.includes('нацбанк') || text.includes('обліков')) {
    return 'nbu';
  }
  if (text.includes('порад') || text.includes('як ') || text.includes('обмінник')) {
    return 'tips';
  }
  return 'market';
}

interface LiveMarketSnapshot {
  nbuUsd: number | null;
  nbuEur: number | null;
  privatUsdBuy: number | null;
  privatUsdSell: number | null;
  monoUsdBuy: number | null;
  monoUsdSell: number | null;
  cashUsdBuy: number | null;
  cashUsdSell: number | null;
  cashEurBuy: number | null;
  cashEurSell: number | null;
  topCities: Array<{
    nameUk: string;
    slug: string;
    usdBuy: number | null;
    usdSell: number | null;
    eurSell: number | null;
  }>;
  marketLine: string;
}

async function getLiveMarketSnapshot(): Promise<LiveMarketSnapshot> {
  const [benchmarks, citySummaries] = await Promise.all([
    getBenchmarks().catch(() => []),
    getCityMarketSummaries().catch(() => ({ cities: [], summaries: [], branchesByCity: {} })),
  ]);

  const nbuUsd = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'USD');
  const nbuEur = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'EUR');
  const privatUsd = benchmarks.find(
    (b) => b.providerKey === 'privatbank' && b.currencyCode === 'USD'
  );
  const monoUsd = benchmarks.find(
    (b) => b.providerKey === 'monobank' && b.currencyCode === 'USD'
  );

  const kyiv = citySummaries.summaries.find((s) => s.city.slug === 'kyiv');
  const topCities = citySummaries.summaries.slice(0, 5).map((s) => ({
    nameUk: s.city.nameUk,
    slug: s.city.slug,
    usdBuy: s.bestUsdBuy,
    usdSell: s.bestUsdSell,
    eurSell: s.bestEurSell,
  }));

  const cashUsdBuy = kyiv?.bestUsdBuy ?? null;
  const cashUsdSell = kyiv?.bestUsdSell ?? null;
  const cashEurBuy = kyiv?.bestEurBuy ?? null;
  const cashEurSell = kyiv?.bestEurSell ?? null;

  const marketLineParts: string[] = [];
  if (nbuUsd) {
    marketLineParts.push(
      `НБУ: USD ${formatRate(nbuUsd.buyRate)} ₴${nbuEur ? ` • EUR ${formatRate(nbuEur.buyRate)} ₴` : ''}`
    );
  }
  if (cashUsdBuy && cashUsdSell) {
    marketLineParts.push(
      `Готівка Київ: USD ${formatRate(cashUsdBuy)}/${formatRate(cashUsdSell)} ₴`
    );
  }

  return {
    nbuUsd: nbuUsd?.buyRate ?? null,
    nbuEur: nbuEur?.buyRate ?? null,
    privatUsdBuy: privatUsd?.buyRate ?? null,
    privatUsdSell: privatUsd?.sellRate ?? null,
    monoUsdBuy: monoUsd?.buyRate ?? null,
    monoUsdSell: monoUsd?.sellRate ?? null,
    cashUsdBuy,
    cashUsdSell,
    cashEurBuy,
    cashEurSell,
    topCities,
    marketLine:
      marketLineParts.join(' | ') ||
      'Моніторинг готівкових курсів у 30 містах України — kursradar.com.ua',
  };
}

interface GeneratedEditorialPackage {
  title: string;
  excerpt: string;
  content: string;
  telegramHighlights: string[];
  threadsHook: string;
  threadsInsight: string;
  aiProvider: string | null;
}

function parseEditorialJson(rawText: string, providerLabel: string): GeneratedEditorialPackage | null {
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as {
      title?: string;
      excerpt?: string;
      content?: string;
      telegramHighlights?: string[];
      threadsHook?: string;
      threadsInsight?: string;
    };

    if (
      !parsed.title ||
      !parsed.excerpt ||
      !parsed.content ||
      parsed.content.trim().length < 700
    ) {
      return null;
    }

    return {
      title: parsed.title.trim().slice(0, 155),
      excerpt: parsed.excerpt.trim().slice(0, 330),
      content: parsed.content.trim(),
      telegramHighlights: Array.isArray(parsed.telegramHighlights)
        ? parsed.telegramHighlights
            .map((s) => String(s).trim())
            .filter((s) => s.length >= 20)
            .slice(0, 3)
        : [],
      threadsHook: (parsed.threadsHook ?? '').trim().slice(0, 480),
      threadsInsight: (parsed.threadsInsight ?? '').trim().slice(0, 480),
      aiProvider: providerLabel,
    };
  } catch {
    return null;
  }
}

function buildAiEditorialPrompt(
  item: ParsedRssItem,
  sourceParagraphs: string[],
  market: LiveMarketSnapshot
): string {
  const fullFacts =
    sourceParagraphs.length > 0
      ? sourceParagraphs.join('\n\n').slice(0, 4200)
      : [item.description, item.fullTextSnippet].filter(Boolean).join('\n\n').slice(0, 2500);

  const citySummary = market.topCities
    .filter((c) => c.usdBuy && c.usdSell)
    .map((c) => `${c.nameUk}: ${formatRate(c.usdBuy!)}/${formatRate(c.usdSell!)} ₴`)
    .join('; ');

  const marketFacts = [
    market.nbuUsd ? `Офіційний курс НБУ: USD ${formatRate(market.nbuUsd)} ₴` : null,
    market.nbuEur ? `EUR НБУ: ${formatRate(market.nbuEur)} ₴` : null,
    market.privatUsdBuy && market.privatUsdSell
      ? `ПриватБанк готівка USD: ${formatRate(market.privatUsdBuy)}/${formatRate(market.privatUsdSell)} ₴`
      : null,
    market.monoUsdBuy && market.monoUsdSell
      ? `Monobank картки USD: ${formatRate(market.monoUsdBuy)}/${formatRate(market.monoUsdSell)} ₴`
      : null,
    citySummary ? `Готівкові обмінники зараз (USD купівля/продаж): ${citySummary}` : null,
    market.cashEurBuy && market.cashEurSell
      ? `Готівковий EUR Київ: ${formatRate(market.cashEurBuy)}/${formatRate(market.cashEurSell)} ₴`
      : null,
  ]
    .filter(Boolean)
    .join('. ');

  return [
    'Ти — головний фінансовий аналітик та редактор українського медіа-сервісу КурсРадар (kursradar.com.ua).',
    'Напиши ПОВНОЦІННУ, глибоку, авторську аналітичну статтю українською мовою на основі фактів першоджерела та актуальних цифр валютного ринку.',
    'Поверни ТІЛЬКИ валідний JSON без markdown-обгорток у форматі:',
    '{"title":"...","excerpt":"...","content":"...","telegramHighlights":["...","..."],"threadsHook":"...","threadsInsight":"..."}',
    '',
    'Суворі вимоги до якості:',
    '1. title (55–105 символів): сильний журналістський SEO-заголовок українською без клікбейту ("— деталі", "ШОК"). Не вигадуй цифр, яких немає у фактах.',
    '2. excerpt (140–250 символів, 2 речення): самостійний лід-анонс. ЗАБОРОНЕНО починати тими ж словами, що й title, або переказувати заголовок — розкрий головний наслідок для гривні чи гаманця.',
    '3. content (мінімум 1800–3200 символів, 5–7 повноцінних абзаців, розділених подвійним переносом \\n\\n):',
    '   - Перший абзац одразу вводить у контекст події та ключові цифри (НЕ повторюючи дослівно excerpt).',
    '   - Далі 2–3 змістовні підзаголовки формату "## Підзаголовок" (наприклад, розбір причин і фактів із джерела, аналіз реакції готівкового ринку України з реальними цифрами НБУ й обмінників Києва/Львова/регіонів, та блок "## Що це означає для українців" зі списком із 3 практичних порад формату "- ...").',
    `   - Останній рядок статті: "За матеріалами ${item.sourceName}."`,
    '4. telegramHighlights: масив із 2–3 коротких конкретних тез (по 45–125 символів кожна) для посту в Telegram-каналі.',
    '5. threadsHook (220–420 символів): перший пост для розмови у Threads! Напиши живою, людяною мовою як фінансовий оглядач у Threads (гострий факт/цифра, не сухий пресреліз, БЕЗ жодних URL-посилань), заверши фразою-містком на кшталт "Розклали коротко в гілці, що це означає для курсу гривні 👇🧵".',
    '6. threadsInsight (220–430 символів): другий пост у гілці Threads (reply). Коротко 2 інсайти + поточний живий курс готівкового долара з контексту + відкрите дискусійне запитання до читачів у кінці (щоб люди відповідали в коментарях 👇). БЕЗ URL-посилань.',
    '',
    `Заголовок джерела (${item.sourceName}): ${item.title}`,
    `Опис RSS: ${item.description}`,
    `Повний фактаж зі сторінки джерела:\n${fullFacts}`,
    `Живі котирування КурсРадар просто зараз:\n${marketFacts}`,
  ].join('\n');
}

async function generateEditorialWithAi(
  item: ParsedRssItem,
  sourceParagraphs: string[],
  market: LiveMarketSnapshot,
  oidcToken?: string | null
): Promise<GeneratedEditorialPackage | null> {
  const prompt = buildAiEditorialPrompt(item, sourceParagraphs, market);

  // 1. Vercel AI Gateway (OIDC на проді Vercel або AI_GATEWAY_API_KEY)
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
          temperature: 0.45,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
        signal: AbortSignal.timeout(22_000),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = json.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = parseEditorialJson(raw, `Vercel AI Gateway (${model})`);
          if (parsed) return parsed;
        }
      }
    } catch {
      // Переходимо до наступного провайдера
    }
  }

  // 2. Прямий Google Gemini API (якщо задано GEMINI_API_KEY)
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
            generationConfig: { responseMimeType: 'application/json', temperature: 0.45 },
          }),
          signal: AbortSignal.timeout(22_000),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = parseEditorialJson(raw, 'Gemini 2.5 Flash');
          if (parsed) return parsed;
        }
      }
    } catch {
      // Переходимо до наступного провайдера
    }
  }

  // 3. OpenAI API (якщо задано OPENAI_API_KEY)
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
          temperature: 0.45,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
        signal: AbortSignal.timeout(22_000),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = json.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = parseEditorialJson(raw, 'OpenAI gpt-4o-mini');
          if (parsed) return parsed;
        }
      }
    } catch {
      // Фолбек на повноцінний редакційний конструктор
    }
  }

  return null;
}

function buildNonRedundantExcerpt(
  title: string,
  description: string,
  paragraphs: string[],
  market: LiveMarketSnapshot
): string {
  const cleanDesc = description.replace(/\s+/g, ' ').trim();
  if (cleanDesc.length >= 60 && !hasHighOverlap(title, cleanDesc)) {
    return cleanDesc.slice(0, 280);
  }

  const candidateParagraph = paragraphs.find(
    (p) => p.length >= 70 && !hasHighOverlap(title, p)
  );
  if (candidateParagraph) {
    const twoSentences = candidateParagraph
      .split(/(?<=[.!?])\s+/)
      .slice(0, 2)
      .join(' ')
      .trim();
    if (twoSentences.length >= 60) {
      return twoSentences.slice(0, 280);
    }
  }

  const rateHint =
    market.cashUsdBuy && market.cashUsdSell
      ? `На готівковому ринку Києва долар зараз котирується по ${formatRate(market.cashUsdBuy)}/${formatRate(market.cashUsdSell)} ₴${market.nbuUsd ? ` при офіційному курсі НБУ ${formatRate(market.nbuUsd)} ₴` : ''}.`
      : 'Аналізуємо ключові цифри події та поточну реакцію готівкових обмінників у регіонах України.';

  return `Розбираємо деталі події та її вплив на валютний ринок України. ${rateHint}`.slice(
    0,
    280
  );
}

/**
 * Повноцінний багатосекційний редакційний матеріал на основі витягнутих абзаців джерела
 * та живих котирувань НБУ, банків і обмінників 5 найбільших міст України.
 */
function buildFullStructuredArticle(
  item: ParsedRssItem,
  sourceParagraphs: string[],
  market: LiveMarketSnapshot,
  category: ArticleCategory
): GeneratedEditorialPackage {
  const title = cleanHeadline(item.title).slice(0, 155);
  const excerpt = buildNonRedundantExcerpt(title, item.description, sourceParagraphs, market);

  // Відбираємо змістовні абзаци з повного тексту джерела, які не дублюють лід
  const bodyParagraphs = sourceParagraphs.filter(
    (p) => !hasHighOverlap(excerpt, p) && !hasHighOverlap(title, p)
  );
  const cleanDesc = item.description.replace(/\s+/g, ' ').trim();
  if (
    bodyParagraphs.length === 0 &&
    cleanDesc.length >= 45 &&
    cleanDesc.toLowerCase() !== excerpt.toLowerCase()
  ) {
    bodyParagraphs.push(cleanDesc);
  }

  const spreadKop =
    market.cashUsdBuy && market.cashUsdSell
      ? Math.round((market.cashUsdSell - market.cashUsdBuy) * 100)
      : null;
  const nbuGapKop =
    market.nbuUsd && market.cashUsdSell
      ? Math.round((market.cashUsdSell - market.nbuUsd) * 100)
      : null;

  const sections: string[] = [];

  // Секція 1: Розгорнутий виклад фактів події (виводимо ВСІ витягнуті абзаци, не обрізаючи на 5)
  if (bodyParagraphs.length > 0) {
    sections.push(bodyParagraphs[0]);
    if (bodyParagraphs.length > 1) {
      sections.push('## Ключові деталі та контекст події');
      sections.push(...bodyParagraphs.slice(1, 12));
    }
  } else {
    sections.push(
      `Нові сигнали на фінансовому ринку України («${title}») формують очікування учасників готівкового та безготівкового сегментів. Для приватних клієнтів і бізнесу головним індикатором залишається співвідношення між офіційним курсом регулятора та реальними цінниками легальних обмінних пунктів.`
    );
  }

  // Секція 2: Глибокий зріз готівкового ринку України з реальними цифрами по містах
  sections.push('## Ситуація на готівковому валютному ринку України');

  const benchmarkSentences: string[] = [];
  if (market.nbuUsd) {
    benchmarkSentences.push(
      `За актуальними даними моніторингу КурсРадар, офіційний курс Національного банку України встановлено на рівні ${formatRate(market.nbuUsd)} ₴ за долар США${market.nbuEur ? ` та ${formatRate(market.nbuEur)} ₴ за євро` : ''}.`
    );
  }
  if (market.privatUsdBuy && market.privatUsdSell) {
    benchmarkSentences.push(
      `У банківському сегменті готівкові каси ПриватБанку працюють у діапазоні ${formatRate(market.privatUsdBuy)} / ${formatRate(market.privatUsdSell)} ₴ за USD${market.monoUsdBuy && market.monoUsdSell ? `, тоді як карткові операції Monobank проходять по ${formatRate(market.monoUsdBuy)} / ${formatRate(market.monoUsdSell)} ₴` : ''}.`
    );
  }
  if (market.cashUsdBuy && market.cashUsdSell) {
    benchmarkSentences.push(
      `У ліцензованих небанківських пунктах обміну столиці найкращий курс купівлі долара сягає ${formatRate(market.cashUsdBuy)} ₴, а мінімальний курс продажу стартує від ${formatRate(market.cashUsdSell)} ₴${spreadKop !== null && spreadKop > 0 ? ` (робочий спред становить близько ${spreadKop} коп.)` : ''}${nbuGapKop !== null ? `, що відрізняється від офіційного орієнтиру НБУ на ${nbuGapKop >= 0 ? `+${nbuGapKop}` : nbuGapKop} коп.` : ''}.`
    );
  }
  if (benchmarkSentences.length > 0) {
    sections.push(benchmarkSentences.join(' '));
  }

  const regionalBullets = market.topCities
    .filter((c) => c.usdBuy && c.usdSell)
    .map(
      (c) =>
        `- ${c.nameUk}: готівковий USD ${formatRate(c.usdBuy!)} / ${formatRate(c.usdSell!)} ₴${c.eurSell ? ` (продаж EUR — від ${formatRate(c.eurSell)} ₴)` : ''}`
    );
  if (regionalBullets.length >= 2) {
    sections.push(
      'Поточна картина котирувань у найбільших містах України за даними легальних мереж ПОВ:',
      regionalBullets.join('\n')
    );
  }

  // Секція 3: Практичні рекомендації залежно від рубрики
  sections.push('## Що це означає на практиці при обміні валюти');
  const practicalTips =
    category === 'nbu'
      ? [
          '- Рішення та інтервенції НБУ передусім відіграють на міжбанку, а готівкові обмінники реагують зі зміщенням у кілька годин — уникайте імпульсивних угод на піку інформаційного шуму.',
          '- Порівнюйте спред між купівлею та продажем: вузький спред (15–35 коп. на доларі) свідчить про спокійну ліквідність у місті, а різке розширення понад 60 коп. — про ситуативну волатильність.',
          '- Для сум від $500–$1000 перевіряйте оптові тарифи на карті КурсРадар та уточнюйте наявність потрібної суми за телефоном відділення перед візитом.',
        ]
      : [
          '- Зіставляйте готівковий курс не лише з касами великих банків, а й між кількома сусідніми мережами у вашому районі — різниця на $1000 часто становить 150–400 грн.',
          '- Звертайте увагу на індекс актуальності котирування та позначку перевірки в реєстрі ПОВ НБУ на сторінці відділення.',
          '- При обміні великих сум користуйтеся оптовим калькулятором і заздалегідь уточнюйте наявність потрібних купюр у касі за телефоном відділення.',
        ];
  sections.push(practicalTips.join('\n'));
  sections.push(`За матеріалами ${item.sourceName}.`);

  const highlights: string[] = [];
  if (bodyParagraphs[0]) {
    const firstSent = bodyParagraphs[0].split(/(?<=[.!?])\s+/)[0]?.trim();
    if (firstSent && firstSent.length >= 30) highlights.push(firstSent.slice(0, 140));
  }
  if (market.cashUsdBuy && market.cashUsdSell) {
    highlights.push(
      `Готівковий USD у Києві зараз: ${formatRate(market.cashUsdBuy)} / ${formatRate(market.cashUsdSell)} ₴${spreadKop ? ` (спред ~${spreadKop} коп.)` : ''}`
    );
  }
  if (market.nbuUsd) {
    highlights.push(
      `Офіційний курс НБУ: USD ${formatRate(market.nbuUsd)} ₴${market.nbuEur ? `, EUR ${formatRate(market.nbuEur)} ₴` : ''}`
    );
  }

  const threadsHook = [
    `💬 ${title}`,
    '',
    excerpt,
    '',
    'Зібрали ключові деталі та подивилися, як реагує готівковий курс в обмінниках 👇🧵',
  ].join('\n');

  const threadsInsight = [
    'Що зараз по цифрах на готівковому ринку:',
    ...(highlights.slice(0, 2).map((h) => `• ${h}`)),
    '',
    'Як думаєте, куди рушить готівкова гривня найближчими днями — триматиметься коридору чи буде рух? Діліться думками 👇',
  ].join('\n');

  return {
    title,
    excerpt,
    content: sections.join('\n\n'),
    telegramHighlights: highlights.slice(0, 3),
    threadsHook,
    threadsInsight,
    aiProvider: null,
  };
}

export interface AutoNewsSyncResult {
  published: boolean;
  skipped?: boolean;
  reason: string;
  telegram?: { sent: boolean; withPhoto?: boolean; reason?: string };
  threads?: ThreadsPublishResult;
  article?: {
    id: number;
    slug: string;
    title: string;
    rewrittenWithAi: boolean;
    aiProvider: string | null;
    contentLength: number;
  };
}

export async function runAutoNewsPublish(options?: {
  force?: boolean;
  autoPublish?: boolean;
  oidcToken?: string | null;
}): Promise<AutoNewsSyncResult> {
  const db = getDb();
  if (!db) {
    return { published: false, reason: 'База даних недоступна' };
  }

  const clock = getKyivClock();

  // Нічний запобіжник для автоматичних запусків: публікуємо статті лише в денний час (08:30 – 21:30 за Києвом)
  if (!options?.force && (clock.totalMinutes < 8 * 60 + 30 || clock.totalMinutes > 21 * 60 + 30)) {
    return {
      published: false,
      skipped: true,
      reason: `Нічне вікно тиші (${clock.timeLabel} за Києвом; автопублікація статей активна з 08:30 до 21:30)`,
    };
  }

  // 1. Антиспам-перевірка частоти публікацій (якщо не примусовий запуск з адмінки)
  if (!options?.force) {
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
    const recentAuto = await db
      .select({ id: articles.id, createdAt: articles.createdAt })
      .from(articles)
      .where(
        and(
          isNotNull(articles.sourceUrl),
          eq(articles.status, 'published'),
          gte(articles.createdAt, dayAgo)
        )
      )
      .orderBy(desc(articles.createdAt));

    if (recentAuto.length >= MAX_AUTO_PER_24H) {
      return {
        published: false,
        skipped: true,
        reason: `Досягнуто денний ліміт автопублікацій (${MAX_AUTO_PER_24H}/добу)`,
      };
    }

    if (recentAuto.length > 0) {
      const hoursSinceLast =
        (Date.now() - recentAuto[0].createdAt.getTime()) / (3600 * 1000);
      if (hoursSinceLast < MIN_COOLDOWN_HOURS) {
        return {
          published: false,
          skipped: true,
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
        signal: AbortSignal.timeout(10_000),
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

  // 3. Відсіюємо вже опрацьовані за sourceUrl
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

  // 4. Завантажуємо повні абзаци та картинку першоджерела + живий зріз ринку паралельно
  const [sourceData, market] = await Promise.all([
    fetchSourceArticleData(fresh.link),
    getLiveMarketSnapshot(),
  ]);
  const sourceParagraphs = sourceData.paragraphs;
  const sourceImageUrl = sourceData.imageUrl ?? fresh.imageUrl ?? null;

  const category = detectCategory(fresh, sourceParagraphs.join(' '));

  // 5. Авторська генерація повноцінної статті (Vercel AI Gateway / Gemini / OpenAI -> структурований аналітичний огляд)
  const aiPkg = await generateEditorialWithAi(
    fresh,
    sourceParagraphs,
    market,
    options?.oidcToken
  );
  const pkg = aiPkg ?? buildFullStructuredArticle(fresh, sourceParagraphs, market, category);

  // Автопостинг увімкнено за замовчуванням (вимкнути можна лише явно передавши autoPublish: false)
  const shouldPublishImmediately = options?.autoPublish !== false;

  const created = await createArticle({
    title: pkg.title,
    excerpt: pkg.excerpt,
    content: pkg.content,
    category,
    citySlug: null,
    authorType: 'admin',
    authorName: 'Редакція КурсРадар',
    status: shouldPublishImmediately ? 'published' : 'pending_review',
    sourceUrl: fresh.link,
    sourceName: fresh.sourceName,
    imageUrl: sourceImageUrl,
  });

  let threadsOutcome: ThreadsPublishResult | undefined;

  if (shouldPublishImmediately) {
    // Публікуємо статтю на сайт + у Threads (гілка-розмова з 3 постів).
    // Новини для Telegram-каналу тепер формуються окремо через @mpg_finance (/api/cron/telegram-news).
    threadsOutcome = await publishThreadsConversation(
      formatArticleThreadsConversation({
        title: created.title,
        excerpt: created.excerpt,
        content: created.content,
        slug: created.slug,
        imageUrl: created.imageUrl,
        hookPost: pkg.threadsHook,
        insightReply: pkg.threadsInsight,
        marketLine: market.marketLine,
      })
    ).catch(
      (err): ThreadsPublishResult => ({
        sent: false,
        reason: err instanceof Error ? err.message : 'Threads error',
      })
    );

    await recordSyncLog({
      adapterKey: 'auto_news',
      status: threadsOutcome.sent ? 'success' : 'partial',
      updatedCount: 1,
      quarantinedCount: 0,
      message: `Опубліковано «${created.title.slice(0, 70)}» (${pkg.aiProvider ?? 'редакційний огляд'}, ${created.content.length} симв. | Threads: ${threadsOutcome.sent ? `${threadsOutcome.postIds?.length ?? 1} постів` : 'fail'})`,
    }).catch(() => null);
  } else {
    await sendAdminAlert(
      [
        '📰 Нова стаття на модерацію',
        `Заголовок: ${created.title}`,
        `Джерело: ${fresh.sourceName} (${fresh.link})`,
        `Перевірити та опублікувати: ${getAdminUrl()}`,
      ].join('\n')
    ).catch(() => null);
  }

  return {
    published: shouldPublishImmediately,
    reason: shouldPublishImmediately
      ? pkg.aiProvider
        ? `Опубліковано повноцінну статтю (${pkg.aiProvider})`
        : 'Опубліковано розгорнутий аналітичний матеріал із живим курсом'
      : 'Додано на модерацію в адмінку',
    threads: threadsOutcome,
    article: {
      id: created.id,
      slug: created.slug,
      title: created.title,
      rewrittenWithAi: Boolean(pkg.aiProvider),
      aiProvider: pkg.aiProvider,
      contentLength: created.content.length,
    },
  };
}

/**
 * Страхувальний виклик із 30-хвилинного крона sync-rates у денний час (10:30–19:30 за Києвом):
 * якщо окремий тригер автостатей не спрацював, автоматично публікує свіжу статтю з урахуванням лімітів.
 */
export async function runAutoNewsCatchUpIfDue(oidcToken?: string | null): Promise<AutoNewsSyncResult | null> {
  const clock = getKyivClock();
  if (clock.totalMinutes < 10 * 60 + 30 || clock.totalMinutes > 19 * 60 + 30) {
    return null;
  }
  return runAutoNewsPublish({ force: false, autoPublish: true, oidcToken });
}
