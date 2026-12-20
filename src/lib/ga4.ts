import crypto from 'node:crypto';

interface ServiceAccount {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

export interface Ga4Row {
  dimension: string;
  views: number;
  users: number;
}

export interface Ga4FullReport {
  propertyId: string;
  configured: boolean;
  periodDays: number;
  totals: {
    activeUsers: number;
    sessions: number;
    pageViews: number;
    engagementRate: number;
  };
  topPages: Ga4Row[];
  topSources: Ga4Row[];
  topCities: Ga4Row[];
}

const GA4_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';

function parseServiceAccount(): ServiceAccount | null {
  const raw = process.env.GSC_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;
  try {
    const jsonStr = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    const parsed = JSON.parse(jsonStr) as Partial<ServiceAccount>;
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

export function getGa4PropertyId(): string | null {
  const id = process.env.GA4_PROPERTY_ID?.trim().replace(/^properties\//, '');
  return id && /^\d+$/.test(id) ? id : null;
}

export function isGa4ApiConfigured(): boolean {
  return parseServiceAccount() !== null && getGa4PropertyId() !== null;
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: GA4_SCOPE,
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );

  const signingInput = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const assertion = `${signingInput}.${base64Url(signer.sign(sa.private_key))}`;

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
    throw new Error(`GA4 OAuth error (${res.status}): ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) throw new Error('GA4 OAuth missing access_token');
  return data.access_token;
}

interface Ga4ApiResponse {
  rows?: Array<{
    dimensionValues?: Array<{ value?: string }>;
    metricValues?: Array<{ value?: string }>;
  }>;
}

async function runGa4Query(
  token: string,
  propertyId: string,
  body: Record<string, unknown>
): Promise<Ga4ApiResponse> {
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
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
    throw new Error(`GA4 Data API failed (${res.status}): ${text.slice(0, 260)}`);
  }

  return (await res.json()) as Ga4ApiResponse;
}

export async function fetchGa4Report(days = 7): Promise<Ga4FullReport> {
  const sa = parseServiceAccount();
  const propertyId = getGa4PropertyId();
  if (!sa || !propertyId) {
    return {
      propertyId: propertyId ?? '',
      configured: false,
      periodDays: days,
      totals: { activeUsers: 0, sessions: 0, pageViews: 0, engagementRate: 0 },
      topPages: [],
      topSources: [],
      topCities: [],
    };
  }

  const token = await getAccessToken(sa);
  const dateRanges = [{ startDate: `${days}daysAgo`, endDate: 'today' }];

  const [totalsRes, pagesRes, sourcesRes, citiesRes] = await Promise.all([
    runGa4Query(token, propertyId, {
      dateRanges,
      metrics: [
        { name: 'activeUsers' },
        { name: 'sessions' },
        { name: 'screenPageViews' },
        { name: 'engagementRate' },
      ],
    }),
    runGa4Query(token, propertyId, {
      dateRanges,
      dimensions: [{ name: 'pagePath' }],
      metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
      limit: 10,
    }),
    runGa4Query(token, propertyId, {
      dateRanges,
      dimensions: [{ name: 'sessionSourceMedium' }],
      metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
      limit: 8,
    }),
    runGa4Query(token, propertyId, {
      dateRanges,
      dimensions: [{ name: 'city' }],
      metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 8,
    }),
  ]);

  const mv = totalsRes.rows?.[0]?.metricValues ?? [];
  const toRows = (r: Ga4ApiResponse): Ga4Row[] =>
    (r.rows ?? []).map((row) => ({
      dimension: row.dimensionValues?.[0]?.value || '(невідомо)',
      views: Number(row.metricValues?.[0]?.value ?? 0),
      users: Number(row.metricValues?.[1]?.value ?? 0),
    }));

  return {
    propertyId,
    configured: true,
    periodDays: days,
    totals: {
      activeUsers: Number(mv[0]?.value ?? 0),
      sessions: Number(mv[1]?.value ?? 0),
      pageViews: Number(mv[2]?.value ?? 0),
      engagementRate: Number(mv[3]?.value ?? 0),
    },
    topPages: toRows(pagesRes),
    topSources: toRows(sourcesRes),
    topCities: toRows(citiesRes),
  };
}

export function formatGa4TelegramSection(report: Ga4FullReport): string {
  const lines: string[] = [
    '',
    `📈 <b>Google Analytics 4 — за ${report.periodDays} дн.</b>`,
    `• Користувачі: <b>${report.totals.activeUsers}</b> • Сесії: <b>${report.totals.sessions}</b>`,
    `• Перегляди: <b>${report.totals.pageViews}</b> • Залученість: <b>${(report.totals.engagementRate * 100).toFixed(0)}%</b>`,
  ];

  if (report.topSources.length > 0) {
    lines.push('🌐 <b>Джерела трафіку:</b>');
    for (const s of report.topSources.slice(0, 4)) {
      lines.push(`• ${s.dimension} — ${s.views} сесій`);
    }
  }

  if (report.topPages.length > 0) {
    lines.push('🔥 <b>Топ сторінок (GA4):</b>');
    for (const p of report.topPages.slice(0, 4)) {
      lines.push(`• <code>${p.dimension}</code> — ${p.views} перегл.`);
    }
  }

  return lines.join('\n');
}
