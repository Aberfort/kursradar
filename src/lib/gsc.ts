import crypto from 'node:crypto';

export interface GscServiceAccount {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

export interface GscSearchRow {
  keys: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscSitemapInfo {
  path: string;
  lastSubmitted?: string;
  lastDownloaded?: string;
  warnings?: string;
  errors?: string;
  contents?: Array<{
    type?: string;
    submitted?: string;
    indexed?: string;
  }>;
}

export interface GscFullReport {
  siteUrl: string;
  configured: boolean;
  periodDays: number;
  totals: {
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
  };
  prevTotals: {
    clicks: number;
    impressions: number;
  };
  topQueries: GscSearchRow[];
  topPages: GscSearchRow[];
  sitemaps: GscSitemapInfo[];
}

const GSC_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const DEFAULT_SITE_URL = process.env.GSC_SITE_URL?.trim() || 'sc-domain:kursradar.com.ua';

function parseServiceAccount(): GscServiceAccount | null {
  const raw = process.env.GSC_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;

  try {
    // Підтримка як сирого JSON, так і base64-кодованого JSON
    const jsonStr = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    const parsed = JSON.parse(jsonStr) as Partial<GscServiceAccount>;
    if (!parsed.client_email || !parsed.private_key) return null;
    return {
      client_email: parsed.client_email,
      private_key: parsed.private_key.replace(/\\n/g, '\n'),
      token_uri: parsed.token_uri || 'https://oauth2.googleapis.com/token',
    };
  } catch {
    return null;
  }
}

export function isGscConfigured(): boolean {
  return parseServiceAccount() !== null;
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getAccessToken(sa: GscServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: GSC_SCOPE,
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );

  const signingInput = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64Url(signer.sign(sa.private_key));
  const assertion = `${signingInput}.${signature}`;

  const res = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Google OAuth error (${res.status}): ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error('Google OAuth response missing access_token');
  }
  return data.access_token;
}

function isoDateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

async function querySearchAnalytics(
  token: string,
  siteUrl: string,
  body: Record<string, unknown>
): Promise<GscSearchRow[]> {
  const encodedSite = encodeURIComponent(siteUrl);
  const res = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodedSite}/searchAnalytics/query`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GSC query failed (${res.status}): ${text.slice(0, 240)}`);
  }

  const json = (await res.json()) as { rows?: GscSearchRow[] };
  return json.rows ?? [];
}

async function fetchSitemaps(token: string, siteUrl: string): Promise<GscSitemapInfo[]> {
  const encodedSite = encodeURIComponent(siteUrl);
  const res = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodedSite}/sitemaps`,
    {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    }
  );

  if (!res.ok) return [];
  const json = (await res.json()) as { sitemap?: GscSitemapInfo[] };
  return json.sitemap ?? [];
}

/**
 * Отримує повний read-only звіт Google Search Console за останні N днів
 * (враховуючи стандартну 2-денну затримку даних GSC).
 */
export async function fetchGscReport(days = 7): Promise<GscFullReport> {
  const sa = parseServiceAccount();
  if (!sa) {
    return {
      siteUrl: DEFAULT_SITE_URL,
      configured: false,
      periodDays: days,
      totals: { clicks: 0, impressions: 0, ctr: 0, position: 0 },
      prevTotals: { clicks: 0, impressions: 0 },
      topQueries: [],
      topPages: [],
      sitemaps: [],
    };
  }

  const token = await getAccessToken(sa);
  const endDate = isoDateDaysAgo(2);
  const startDate = isoDateDaysAgo(2 + days - 1);
  const prevEndDate = isoDateDaysAgo(2 + days);
  const prevStartDate = isoDateDaysAgo(2 + days * 2 - 1);

  const [currRows, prevRows, topQueries, topPages, sitemaps] = await Promise.all([
    querySearchAnalytics(token, DEFAULT_SITE_URL, {
      startDate,
      endDate,
      rowLimit: 1,
    }),
    querySearchAnalytics(token, DEFAULT_SITE_URL, {
      startDate: prevStartDate,
      endDate: prevEndDate,
      rowLimit: 1,
    }),
    querySearchAnalytics(token, DEFAULT_SITE_URL, {
      startDate,
      endDate,
      dimensions: ['query'],
      rowLimit: 10,
    }),
    querySearchAnalytics(token, DEFAULT_SITE_URL, {
      startDate,
      endDate,
      dimensions: ['page'],
      rowLimit: 10,
    }),
    fetchSitemaps(token, DEFAULT_SITE_URL),
  ]);

  const curr = currRows[0] ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 };
  const prev = prevRows[0] ?? { clicks: 0, impressions: 0 };

  return {
    siteUrl: DEFAULT_SITE_URL,
    configured: true,
    periodDays: days,
    totals: {
      clicks: curr.clicks,
      impressions: curr.impressions,
      ctr: curr.ctr,
      position: curr.position,
    },
    prevTotals: {
      clicks: prev.clicks,
      impressions: prev.impressions,
    },
    topQueries,
    topPages,
    sitemaps,
  };
}

export function formatGscTelegramReport(report: GscFullReport): string {
  const delta = (curr: number, prev: number) => {
    if (prev <= 0) return curr > 0 ? ' (нове)' : '';
    const pct = Math.round(((curr - prev) / prev) * 100);
    return pct >= 0 ? ` (+${pct}%)` : ` (${pct}%)`;
  };

  const lines: string[] = [
    `📊 <b>Google Search Console — звіт за ${report.periodDays} дн.</b>`,
    `Домен: <code>kursradar.com.ua</code>`,
    '',
    `• Кліки: <b>${report.totals.clicks}</b>${delta(report.totals.clicks, report.prevTotals.clicks)}`,
    `• Покази: <b>${report.totals.impressions}</b>${delta(report.totals.impressions, report.prevTotals.impressions)}`,
    `• CTR: <b>${(report.totals.ctr * 100).toFixed(1)}%</b>`,
    `• Сер. позиція: <b>${report.totals.position ? report.totals.position.toFixed(1) : '—'}</b>`,
  ];

  if (report.sitemaps.length > 0) {
    const sm = report.sitemaps[0];
    const submitted = sm.contents?.[0]?.submitted ?? '?';
    const indexed = sm.contents?.[0]?.indexed ?? '?';
    lines.push('', `🗺 <b>Sitemap:</b> подано ${submitted} • проіндексовано ${indexed}`);
  }

  if (report.topQueries.length > 0) {
    lines.push('', '🔎 <b>Топ запитів:</b>');
    for (const q of report.topQueries.slice(0, 5)) {
      lines.push(
        `• ${q.keys[0]} — ${q.clicks} клік / ${q.impressions} пок. (поз. ${q.position.toFixed(1)})`
      );
    }
  }

  if (report.topPages.length > 0) {
    lines.push('', '📄 <b>Топ сторінок:</b>');
    for (const p of report.topPages.slice(0, 5)) {
      const shortPath = p.keys[0].replace(/^https?:\/\/[^/]+/, '') || '/';
      lines.push(
        `• <code>${shortPath}</code> — ${p.clicks} клік / ${p.impressions} пок.`
      );
    }
  }

  return lines.join('\n');
}
