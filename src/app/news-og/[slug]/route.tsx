import { ImageResponse } from 'next/og';
import {
  ARTICLE_CATEGORIES,
  getPublishedArticleBySlug,
  type ArticleCategory,
} from '@/lib/data/articles';
import { getBenchmarks, getBranchesForCity } from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';

export const revalidate = 1800;

const THEME_BY_CATEGORY: Record<
  ArticleCategory,
  { accent: string; badgeBg: string; badgeBorder: string; glow: string; tag: string }
> = {
  market: {
    accent: '#C8F169',
    badgeBg: 'rgba(200, 241, 105, 0.14)',
    badgeBorder: 'rgba(200, 241, 105, 0.36)',
    glow: 'rgba(200, 241, 105, 0.18)',
    tag: 'ГОТІВКОВИЙ РИНОК • ВАЛЮТНА АНАЛІТИКА',
  },
  nbu: {
    accent: '#FBBF24',
    badgeBg: 'rgba(251, 191, 36, 0.15)',
    badgeBorder: 'rgba(251, 191, 36, 0.38)',
    glow: 'rgba(251, 191, 36, 0.18)',
    tag: 'НАЦІОНАЛЬНИЙ БАНК УКРАЇНИ • РЕГУЛЯТОР',
  },
  tips: {
    accent: '#5EEAD4',
    badgeBg: 'rgba(94, 234, 212, 0.14)',
    badgeBorder: 'rgba(94, 234, 212, 0.36)',
    glow: 'rgba(94, 234, 212, 0.16)',
    tag: 'ПРАКТИКА ОБМІНУ • ЗАХИСТ ЗАОЩАДЖЕНЬ',
  },
  partners: {
    accent: '#C8F169',
    badgeBg: 'rgba(200, 241, 105, 0.14)',
    badgeBorder: 'rgba(200, 241, 105, 0.36)',
    glow: 'rgba(200, 241, 105, 0.18)',
    tag: 'ОГЛЯД МЕРЕЖ ОБМІННИКІВ • ПАРТНЕРИ',
  },
};

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const url = new URL(request.url);
  const isCoverVariant = url.searchParams.get('variant') === 'cover';

  const [article, benchmarks, kyivBranches] = await Promise.all([
    getPublishedArticleBySlug(slug).catch(() => null),
    getBenchmarks().catch(() => []),
    getBranchesForCity({ citySlug: 'kyiv' }).catch(() => []),
  ]);

  const category: ArticleCategory = article?.category ?? 'market';
  const theme = THEME_BY_CATEGORY[category] ?? THEME_BY_CATEGORY.market;
  const categoryLabel = ARTICLE_CATEGORIES[category];

  const rawTitle =
    article?.title ?? 'Новини та аналітика валютного ринку України — КурсРадар';
  const title = rawTitle.length > 108 ? `${rawTitle.slice(0, 105)}…` : rawTitle;
  const author = article?.authorName ?? 'Редакція КурсРадар';
  const pubDate = article
    ? new Date(article.publishedAt ?? article.createdAt).toLocaleDateString('uk-UA', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : '';

  const nbuUsd = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'USD');
  const nbuEur = benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === 'EUR');

  const usdRates = kyivBranches
    .map((b) => b.rates.find((r) => r.currencyCode === 'USD'))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));
  const eurRates = kyivBranches
    .map((b) => b.rates.find((r) => r.currencyCode === 'EUR'))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  const cashUsdBuy = usdRates.length ? Math.max(...usdRates.map((r) => r.buyRate)) : null;
  const cashUsdSell = usdRates.length ? Math.min(...usdRates.map((r) => r.sellRate)) : null;
  const cashEurBuy = eurRates.length ? Math.max(...eurRates.map((r) => r.buyRate)) : null;
  const cashEurSell = eurRates.length ? Math.min(...eurRates.map((r) => r.sellRate)) : null;

  // Детермінований набір висот декоративного графіка на основі slug
  const seedHash = slug.split('').reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 3), 17);
  const bars = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(
    (idx) => 38 + ((seedHash * (idx + 5) * 13) % 62)
  );

  // Варіант ?variant=cover — візуальна інфографічна обкладинка для шапки статті та карток (без дублювання заголовка)
  if (isCoverVariant) {
    return new ImageResponse(
      (
        <div
          style={{
            height: '100%',
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            backgroundColor: '#0E1A16',
            backgroundImage: `radial-gradient(circle at 86% 18%, ${theme.glow}, transparent 52%), radial-gradient(circle at 12% 88%, rgba(15, 76, 58, 0.55), transparent 55%)`,
            padding: '54px 68px',
            color: '#F6F5F0',
            fontFamily: 'sans-serif',
          }}
        >
          {/* Top Brand + Category */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: 15,
                  backgroundColor: '#13241E',
                  border: `1.5px solid ${theme.badgeBorder}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg width="42" height="42" viewBox="0 0 40 40" fill="none">
                  <circle cx="20" cy="20" r="14" stroke={theme.accent} strokeOpacity="0.32" strokeWidth="1.8" />
                  <circle cx="20" cy="20" r="8.5" stroke={theme.accent} strokeOpacity="0.6" strokeWidth="1.8" />
                  <path d="M20 6V11.5M20 28.5V34M6 20H11.5M28.5 20H34" stroke={theme.accent} strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
                  <path d="M20 20L29.5 10.5" stroke={theme.accent} strokeWidth="2.4" strokeLinecap="round" />
                  <circle cx="20" cy="20" r="3.2" fill={theme.accent} />
                  <circle cx="29.5" cy="10.5" r="2.4" fill="#FFFFFF" />
                </svg>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: 25, fontWeight: 800 }}>КурсРадар Аналітика</span>
                <span style={{ fontSize: 14, color: '#9BA8A2', letterSpacing: '0.06em' }}>
                  {theme.tag}
                </span>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                padding: '10px 22px',
                borderRadius: 999,
                backgroundColor: theme.badgeBg,
                border: `1px solid ${theme.badgeBorder}`,
                color: theme.accent,
                fontSize: 18,
                fontWeight: 800,
              }}
            >
              {categoryLabel}
            </div>
          </div>

          {/* Center Market Visual Dashboard */}
          <div style={{ display: 'flex', gap: 24, alignItems: 'stretch' }}>
            {/* USD Live Card */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '28px 30px',
                borderRadius: 26,
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 20, color: '#9BA8A2', fontWeight: 700 }}>USD / UAH • ГОТІВКА</span>
                <span
                  style={{
                    fontSize: 22,
                    fontWeight: 900,
                    color: theme.accent,
                    padding: '4px 12px',
                    borderRadius: 10,
                    backgroundColor: 'rgba(255,255,255,0.06)',
                  }}
                >
                  $
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 14 }}>
                <span style={{ fontSize: 48, fontWeight: 900, color: '#FFFFFF' }}>
                  {cashUsdBuy && cashUsdSell
                    ? `${formatRate(cashUsdBuy)} / ${formatRate(cashUsdSell)}`
                    : nbuUsd
                      ? formatRate(nbuUsd.buyRate)
                      : '41.50 / 41.85'}
                </span>
                <span style={{ fontSize: 22, color: theme.accent, fontWeight: 800 }}>грн</span>
              </div>
              <span style={{ fontSize: 16, color: '#9BA8A2', marginTop: 10 }}>
                {nbuUsd ? `Офіційний курс НБУ: ${formatRate(nbuUsd.buyRate)} грн` : 'Ліцензовані обмінники України'}
              </span>
            </div>

            {/* EUR Live Card */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '28px 30px',
                borderRadius: 26,
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 20, color: '#9BA8A2', fontWeight: 700 }}>EUR / UAH • ГОТІВКА</span>
                <span
                  style={{
                    fontSize: 22,
                    fontWeight: 900,
                    color: '#FFFFFF',
                    padding: '4px 12px',
                    borderRadius: 10,
                    backgroundColor: 'rgba(255,255,255,0.06)',
                  }}
                >
                  €
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 14 }}>
                <span style={{ fontSize: 48, fontWeight: 900, color: '#FFFFFF' }}>
                  {cashEurBuy && cashEurSell
                    ? `${formatRate(cashEurBuy)} / ${formatRate(cashEurSell)}`
                    : nbuEur
                      ? formatRate(nbuEur.buyRate)
                      : '45.10 / 45.55'}
                </span>
                <span style={{ fontSize: 22, color: theme.accent, fontWeight: 800 }}>грн</span>
              </div>
              <span style={{ fontSize: 16, color: '#9BA8A2', marginTop: 10 }}>
                {nbuEur ? `Офіційний курс НБУ: ${formatRate(nbuEur.buyRate)} грн` : 'Роздрібні та оптові котирування'}
              </span>
            </div>

            {/* Mini Trend Visual */}
            <div
              style={{
                width: 220,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '26px 24px',
                borderRadius: 26,
                backgroundColor: 'rgba(200, 241, 105, 0.06)',
                border: `1px solid ${theme.badgeBorder}`,
              }}
            >
              <span style={{ fontSize: 15, fontWeight: 700, color: theme.accent }}>
                ПУЛЬС РИНКУ
              </span>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'space-between',
                  height: 96,
                  gap: 7,
                }}
              >
                {bars.map((h, i) => (
                  <div
                    key={i}
                    style={{
                      flex: 1,
                      height: `${h}%`,
                      borderRadius: 6,
                      backgroundColor: i >= 6 ? theme.accent : 'rgba(255,255,255,0.22)',
                    }}
                  />
                ))}
              </div>
              <span style={{ fontSize: 14, color: '#9BA8A2' }}>20 міст України</span>
            </div>
          </div>

          {/* Footer Meta */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: '1px solid rgba(255,255,255,0.12)',
              paddingTop: 20,
              fontSize: 17,
              color: '#9BA8A2',
            }}
          >
            <span>
              {author}
              {article?.sourceName ? ` • Джерело фактажу: ${article.sourceName}` : ''}
            </span>
            <span style={{ color: '#FFFFFF', fontWeight: 700 }}>
              {pubDate || 'kursradar.com.ua'}
            </span>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        headers: {
          'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=86400',
        },
      }
    );
  }

  // Основна картка (1200×630) для Telegram sendPhoto, Threads, og:image та Google Discover
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0E1A16',
          backgroundImage: `radial-gradient(circle at 88% 15%, ${theme.glow}, transparent 48%), radial-gradient(circle at 10% 90%, rgba(15, 76, 58, 0.5), transparent 50%)`,
          padding: '56px 68px',
          color: '#F6F5F0',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 15,
                backgroundColor: '#13241E',
                border: `1.5px solid ${theme.badgeBorder}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="44" height="44" viewBox="0 0 40 40" fill="none">
                <circle cx="20" cy="20" r="14" stroke={theme.accent} strokeOpacity="0.32" strokeWidth="1.8" />
                <circle cx="20" cy="20" r="8.5" stroke={theme.accent} strokeOpacity="0.6" strokeWidth="1.8" />
                <path d="M20 6V11.5M20 28.5V34M6 20H11.5M28.5 20H34" stroke={theme.accent} strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M20 20L29.5 10.5" stroke={theme.accent} strokeWidth="2.4" strokeLinecap="round" />
                <circle cx="20" cy="20" r="3.2" fill={theme.accent} />
                <circle cx="29.5" cy="10.5" r="2.4" fill="#FFFFFF" />
              </svg>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 27, fontWeight: 800, letterSpacing: '-0.02em' }}>
                КурсРадар
              </span>
              <span style={{ fontSize: 15, color: '#9BA8A2' }}>kursradar.com.ua • новини та курси</span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              padding: '10px 22px',
              borderRadius: 999,
              backgroundColor: theme.badgeBg,
              border: `1px solid ${theme.badgeBorder}`,
              color: theme.accent,
              fontSize: 18,
              fontWeight: 800,
            }}
          >
            {categoryLabel}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            fontSize: title.length > 78 ? 44 : 52,
            fontWeight: 800,
            lineHeight: 1.13,
            letterSpacing: '-0.025em',
            color: '#FFFFFF',
            maxWidth: 1060,
          }}
        >
          {title}
        </div>

        {/* Live Market Strip on Social Image */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '18px 24px',
            borderRadius: 20,
            backgroundColor: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.13)',
            fontSize: 19,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 26 }}>
            {cashUsdBuy && cashUsdSell && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: '#9BA8A2', fontWeight: 600 }}>Готівка USD:</span>
                <span style={{ color: theme.accent, fontWeight: 800 }}>
                  {formatRate(cashUsdBuy)} / {formatRate(cashUsdSell)} грн
                </span>
              </div>
            )}
            {nbuUsd && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: '#9BA8A2', fontWeight: 600 }}>НБУ:</span>
                <span style={{ color: '#FFFFFF', fontWeight: 700 }}>
                  ${formatRate(nbuUsd.buyRate)}
                  {nbuEur ? ` • €${formatRate(nbuEur.buyRate)}` : ''}
                </span>
              </div>
            )}
          </div>

          <span style={{ color: '#9BA8A2', fontSize: 17, fontWeight: 600 }}>
            {pubDate || author}
          </span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=86400',
      },
    }
  );
}
