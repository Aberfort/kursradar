import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';

function loadEnvLocal(filePath) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function parseServiceAccount(raw) {
  if (!raw) return null;
  const jsonStr = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  const parsed = JSON.parse(jsonStr);
  return {
    client_email: parsed.client_email,
    private_key: parsed.private_key.replace(/\\n/g, '\n'),
    token_uri: parsed.token_uri || 'https://oauth2.googleapis.com/token',
  };
}

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getAccessToken(sa, scopes) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: scopes.join(' '),
      aud: sa.token_uri,
      iat: now,
      exp: now + 3600,
    })
  );
  const signingInput = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const assertion = `${signingInput}.${base64Url(signer.sign(sa.private_key))}`;
  const res = await fetch(sa.token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`OAuth failed (${res.status}): ${await res.text()}`);
  return (await res.json()).access_token;
}

async function apiFetch(token, url, method = 'GET', body = undefined) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  if (!res.ok) return { error: true, status: res.status, message: text.slice(0, 400) };
  return JSON.parse(text);
}

function isoDateDaysAgo(daysAgo) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

async function main() {
  const env = loadEnvLocal(path.resolve(process.cwd(), '.env.local'));
  const sa = parseServiceAccount(env.GSC_SERVICE_ACCOUNT_JSON);
  if (!sa) {
    console.error('Missing GSC_SERVICE_ACCOUNT_JSON in .env.local');
    process.exit(1);
  }
  const siteUrl = env.GSC_SITE_URL || 'https://kursradar.com.ua/';
  const encodedSite = encodeURIComponent(siteUrl);
  const propertyId = env.GA4_PROPERTY_ID?.replace(/^properties\//, '') || '570917802';

  const token = await getAccessToken(sa, [
    'https://www.googleapis.com/auth/webmasters.readonly',
    'https://www.googleapis.com/auth/analytics.readonly',
  ]);

  const endDate = isoDateDaysAgo(0);
  const startDate28 = isoDateDaysAgo(28);

  const gscQuery = (body) =>
    apiFetch(
      token,
      `https://www.googleapis.com/webmasters/v3/sites/${encodedSite}/searchAnalytics/query`,
      'POST',
      body
    );
  const ga4Query = (body) =>
    apiFetch(
      token,
      `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
      'POST',
      body
    );

  const [
    sitemaps,
    gscDaily,
    gscTotals28,
    gscQueries,
    gscPages,
    gscDevices,
    gaTotals28,
    gaTotals7,
    gaDaily,
    gaChannels,
    gaDevices,
    gaPages,
    gaEvents,
    gaCities,
    gaRealtime,
  ] = await Promise.all([
    apiFetch(token, `https://www.googleapis.com/webmasters/v3/sites/${encodedSite}/sitemaps`),
    gscQuery({ startDate: startDate28, endDate, dimensions: ['date'], rowLimit: 35 }),
    gscQuery({ startDate: startDate28, endDate, rowLimit: 1 }),
    gscQuery({ startDate: startDate28, endDate, dimensions: ['query'], rowLimit: 2000 }),
    gscQuery({ startDate: startDate28, endDate, dimensions: ['page'], rowLimit: 2000 }),
    gscQuery({ startDate: startDate28, endDate, dimensions: ['device'], rowLimit: 10 }),
    ga4Query({
      dateRanges: [{ startDate: '28daysAgo', endDate: 'today' }],
      metrics: [
        { name: 'activeUsers' },
        { name: 'newUsers' },
        { name: 'sessions' },
        { name: 'engagedSessions' },
        { name: 'screenPageViews' },
        { name: 'engagementRate' },
        { name: 'eventCount' },
      ],
    }),
    ga4Query({
      dateRanges: [{ startDate: '7daysAgo', endDate: 'today' }],
      metrics: [
        { name: 'activeUsers' },
        { name: 'newUsers' },
        { name: 'sessions' },
        { name: 'engagedSessions' },
        { name: 'screenPageViews' },
        { name: 'engagementRate' },
        { name: 'eventCount' },
      ],
    }),
    ga4Query({
      dateRanges: [{ startDate: '14daysAgo', endDate: 'today' }],
      dimensions: [{ name: 'date' }],
      metrics: [
        { name: 'activeUsers' },
        { name: 'sessions' },
        { name: 'screenPageViews' },
        { name: 'engagedSessions' },
      ],
      orderBys: [{ dimension: { dimensionName: 'date' }, desc: false }],
    }),
    ga4Query({
      dateRanges: [{ startDate: '28daysAgo', endDate: 'today' }],
      dimensions: [{ name: 'sessionDefaultChannelGroup' }],
      metrics: [{ name: 'sessions' }, { name: 'activeUsers' }, { name: 'screenPageViews' }],
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
    }),
    ga4Query({
      dateRanges: [{ startDate: '28daysAgo', endDate: 'today' }],
      dimensions: [{ name: 'deviceCategory' }],
      metrics: [{ name: 'activeUsers' }, { name: 'sessions' }],
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
    }),
    ga4Query({
      dateRanges: [{ startDate: '28daysAgo', endDate: 'today' }],
      dimensions: [{ name: 'pagePath' }],
      metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }],
      orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
      limit: 15,
    }),
    ga4Query({
      dateRanges: [{ startDate: '28daysAgo', endDate: 'today' }],
      dimensions: [{ name: 'eventName' }],
      metrics: [{ name: 'eventCount' }, { name: 'totalUsers' }],
      orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
      limit: 15,
    }),
    ga4Query({
      dateRanges: [{ startDate: '28daysAgo', endDate: 'today' }],
      dimensions: [{ name: 'city' }],
      metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 10,
    }),
    apiFetch(
      token,
      `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runRealtimeReport`,
      'POST',
      { metrics: [{ name: 'activeUsers' }] }
    ),
  ]);

  const qRows = gscQueries.rows || [];
  const pRows = gscPages.rows || [];

  const inspectUrls = [
    'https://kursradar.com.ua/',
    'https://kursradar.com.ua/converter/eur-to-uah',
    'https://kursradar.com.ua/converter/gbp-to-uah',
    'https://kursradar.com.ua/ivano-frankivsk/usd',
  ];
  const inspections = await Promise.all(
    inspectUrls.map(async (u) => {
      const res = await apiFetch(
        token,
        'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',
        'POST',
        { inspectionUrl: u, siteUrl }
      );
      const idx = res?.inspectionResult?.indexStatusResult;
      return {
        url: u.replace('https://kursradar.com.ua', '') || '/',
        verdict: idx?.verdict ?? 'ERROR',
        coverageState: idx?.coverageState ?? res?.message ?? 'unknown',
      };
    })
  );

  const fmtGa = (r) =>
    r.error
      ? r
      : (r.rows || []).map((x) => ({
          d: (x.dimensionValues || []).map((v) => v.value),
          v: (x.metricValues || []).map((m) => m.value),
        }));

  let db = { configured: false };
  if (env.DATABASE_URL) {
    const dbUrl = env.DATABASE_URL.trim();
    const isOldNeon = dbUrl.includes('neon.tech');
    if (isOldNeon) {
      db = { configured: false, warning: 'Local .env.local DATABASE_URL still points to neon.tech' };
    } else {
      const match = dbUrl.match(/^postgres(?:ql)?:\/\/([^:]+):(.+)@([^:/?]+)(?::(\d+))?\/([^?]+)/);
      const pool = match
        ? new pg.Pool({
            host: match[3],
            port: match[4] ? Number(match[4]) : 5432,
            database: decodeURIComponent(match[5]) || 'postgres',
            user: decodeURIComponent(match[1]),
            password: match[2],
            ssl: { rejectUnauthorized: false },
            connectionTimeoutMillis: 8_000,
          })
        : new pg.Pool({ connectionString: dbUrl, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 8_000 });
      try {
        const stats = await pool.query(`
          SELECT
            (SELECT COUNT(*)::int FROM cities) AS cities,
            (SELECT COUNT(*)::int FROM branches) AS branches,
            (SELECT COUNT(*)::int FROM current_rates) AS current_rates,
            (SELECT MAX(updated_at) FROM current_rates) AS last_rate_update,
            (SELECT COUNT(*)::int FROM articles WHERE status = 'published') AS published_articles,
            (SELECT COUNT(*)::int FROM bookings) AS bookings,
            (SELECT COUNT(*)::int FROM rate_alerts) AS rate_alerts,
            (SELECT COUNT(*)::int FROM analytics_events) AS analytics_events,
            (SELECT MAX(created_at) FROM analytics_events) AS last_event_at
        `);
        const syncs = await pool.query(`
          SELECT status, COUNT(*)::int AS cnt, MAX(executed_at) AS last_run
          FROM sync_logs
          WHERE executed_at >= NOW() - INTERVAL '24 hours'
          GROUP BY status
          ORDER BY cnt DESC
        `);
        db = { configured: true, stats: stats.rows[0], syncLogs24h: syncs.rows };
      } catch (err) {
        db = { configured: true, error: err instanceof Error ? err.message : String(err) };
      } finally {
        await pool.end().catch(() => {});
      }
    }
  }

  console.log(
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        gsc: {
          siteUrl,
          window: { startDate28, endDate },
          totals28: gscTotals28.rows?.[0] || gscTotals28,
          uniqueQueries: qRows.length,
          uniquePages: pRows.length,
          daily: gscDaily.rows || [],
          devices: gscDevices.rows || [],
          sitemap: sitemaps.sitemap?.[0] || sitemaps,
          clickedQueries: qRows.filter((r) => r.clicks > 0).sort((a, b) => b.clicks - a.clicks),
          topQueriesByImpressions: [...qRows]
            .sort((a, b) => b.impressions - a.impressions)
            .slice(0, 15),
          clickedPages: pRows.filter((r) => r.clicks > 0).sort((a, b) => b.clicks - a.clicks),
          topPagesByImpressions: [...pRows]
            .sort((a, b) => b.impressions - a.impressions)
            .slice(0, 15),
          inspections,
        },
        ga4: {
          propertyId,
          totals28: fmtGa(gaTotals28),
          totals7: fmtGa(gaTotals7),
          realtime: fmtGa(gaRealtime),
          daily14: fmtGa(gaDaily),
          channels: fmtGa(gaChannels),
          devices: fmtGa(gaDevices),
          topPages: fmtGa(gaPages),
          events: fmtGa(gaEvents),
          cities: fmtGa(gaCities),
        },
        db,
      },
      null,
      2
    )
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
