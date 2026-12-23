import { getDb } from '../src/db';
import { bankBranches, cities } from '../src/db/schema';
import { sql } from 'drizzle-orm';

interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const BANK_MATCHERS: Array<{
  bankKey: 'privatbank' | 'pumb' | 'raiffeisen' | 'otpbank';
  bankName: string;
  regex: RegExp;
}> = [
  { bankKey: 'privatbank', bankName: 'ПриватБанк', regex: /приват|privat/i },
  { bankKey: 'pumb', bankName: 'ПУМБ', regex: /пумб|pumb|перший український/i },
  { bankKey: 'raiffeisen', bankName: 'Райффайзен Банк', regex: /райффайзен|raiffeisen|аваль|aval/i },
  { bankKey: 'otpbank', bankName: 'ОТП Банк', regex: /\bотп\b|\botp\b/i },
];

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function matchBank(tags?: Record<string, string>) {
  if (!tags) return null;
  const hay = [tags.name, tags['name:uk'], tags.brand, tags['brand:uk'], tags.operator]
    .filter(Boolean)
    .join(' ');
  if (!hay) return null;
  for (const m of BANK_MATCHERS) {
    if (m.regex.test(hay)) return m;
  }
  return null;
}

function buildAddress(tags?: Record<string, string>, fallbackName?: string): string {
  if (!tags) return fallbackName || 'Відділення банку';
  const street = tags['addr:street'] || tags['addr:place'] || '';
  const num = tags['addr:housenumber'] || '';
  if (street && num) return `${street}, ${num}`;
  if (street) return street;
  if (tags['addr:full']) return tags['addr:full'];
  const name = tags['name:uk'] || tags.name || fallbackName || 'Відділення банку';
  return name;
}

async function queryOverpass(query: string): Promise<OsmElement[]> {
  const endpoints = [
    'https://overpass.openstreetmap.fr/api/interpreter',
    'https://overpass-api.de/api/interpreter',
  ];
  for (const url of endpoints) {
    try {
      const res = await fetch(`${url}?data=${encodeURIComponent(query)}`, {
        method: 'GET',
        headers: {
          'User-Agent': 'KursRadarBot/1.0 (+https://kursradar.com.ua)',
        },
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) {
        console.warn(`Overpass ${url} HTTP ${res.status}`);
        continue;
      }
      const txt = await res.text();
      if (!txt.trim().startsWith('{')) {
        console.warn(`Overpass ${url} non-JSON response`);
        continue;
      }
      const json = JSON.parse(txt) as { elements?: OsmElement[] };
      return json.elements ?? [];
    } catch (e) {
      console.warn(`Overpass ${url} failed:`, e instanceof Error ? e.message : e);
    }
  }
  return [];
}

async function main() {
  const db = getDb();
  if (!db) throw new Error('DATABASE_URL not configured');

  // 1. Гарантуємо наявність таблиці bank_branches у Neon
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS bank_branches (
      id SERIAL PRIMARY KEY,
      bank_key TEXT NOT NULL,
      bank_name TEXT NOT NULL,
      city_id INTEGER NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
      osm_id TEXT NOT NULL UNIQUE,
      address_uk TEXT NOT NULL,
      lat DOUBLE PRECISION NOT NULL,
      lng DOUBLE PRECISION NOT NULL,
      working_hours TEXT,
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS bank_branches_city_idx ON bank_branches(city_id)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS bank_branches_bank_key_idx ON bank_branches(bank_key)`);

  const allCities = await db.select().from(cities);

  // 2. Швидкі батч-запити по радіусах наших 30 міст (по 6 міст на запит)
  const BIG_CITIES = new Set(['kyiv', 'kharkiv', 'odesa', 'dnipro', 'lviv', 'zaporizhzhia', 'kryvyi-rih']);
  const elements: OsmElement[] = [];

  for (let i = 0; i < allCities.length; i += 3) {
    const batch = allCities.slice(i, i + 3);
    const clauses = batch
      .map((c) => {
        const radius = BIG_CITIES.has(c.slug) ? 14000 : 8000;
        return `node["amenity"="bank"](around:${radius},${c.centerLat},${c.centerLng});way["amenity"="bank"](around:${radius},${c.centerLat},${c.centerLng});`;
      })
      .join('');
    const query = `[out:json][timeout:25];(${clauses});out center tags;`;
    console.log(`Querying Overpass batch ${i / 3 + 1}/${Math.ceil(allCities.length / 3)} (${batch.map((b) => b.slug).join(', ')})...`);
    const part = await queryOverpass(query);
    elements.push(...part);
    if (i + 3 < allCities.length) await new Promise((r) => setTimeout(r, 800));
  }
  console.log(`Received ${elements.length} total OSM bank elements across 30 cities`);

  // 3. Прив'язуємо кожне відділення до найближчого з наших 30 міст
  const toInsert: Array<typeof bankBranches.$inferInsert> = [];
  const seenCoords = new Set<string>();

  for (const el of elements) {
    const bank = matchBank(el.tags);
    if (!bank) continue;
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (typeof lat !== 'number' || typeof lng !== 'number') continue;

    // Потрібна реальна вулична адреса, щоб не додавати порожні точки без адреси
    const hasStreet = Boolean(el.tags?.['addr:street'] || el.tags?.['addr:full']);
    if (!hasStreet) continue;

    let bestCity: (typeof allCities)[number] | null = null;
    let bestDist = Infinity;
    for (const c of allCities) {
      const d = haversineKm(lat, lng, c.centerLat, c.centerLng);
      const maxR = BIG_CITIES.has(c.slug) ? 18 : 10;
      if (d <= maxR && d < bestDist) {
        bestDist = d;
        bestCity = c;
      }
    }
    if (!bestCity) continue;

    // Дедуплікація точок ближче ~60м того самого банку
    const coordKey = `${bank.bankKey}:${bestCity.id}:${lat.toFixed(3)}:${lng.toFixed(3)}`;
    if (seenCoords.has(coordKey)) continue;
    seenCoords.add(coordKey);

    toInsert.push({
      bankKey: bank.bankKey,
      bankName: bank.bankName,
      cityId: bestCity.id,
      osmId: `${el.type}/${el.id}`,
      addressUk: buildAddress(el.tags, bank.bankName),
      lat,
      lng,
      workingHours: el.tags?.opening_hours?.slice(0, 80) || null,
      isActive: true,
    });
  }

  console.log(`Matched ${toInsert.length} real bank branches with street addresses in our 30 cities`);

  // Батч-вставка по 100 записів
  let inserted = 0;
  for (let i = 0; i < toInsert.length; i += 100) {
    const chunk = toInsert.slice(i, i + 100);
    await db
      .insert(bankBranches)
      .values(chunk)
      .onConflictDoNothing({ target: bankBranches.osmId });
    inserted += chunk.length;
  }

  const byBank = await db.execute(sql`
    SELECT bank_key, bank_name, COUNT(*)::int AS cnt
    FROM bank_branches
    WHERE is_active = true
    GROUP BY bank_key, bank_name
    ORDER BY cnt DESC
  `);
  console.log('\n=== BANK BRANCHES BY BANK ===');
  for (const r of byBank.rows as any[]) {
    console.log(r.bank_key.padEnd(14), String(r.cnt).padStart(4), r.bank_name);
  }

  const byCity = await db.execute(sql`
    SELECT c.slug, c.name_uk, COUNT(b.id)::int AS cnt
    FROM cities c
    LEFT JOIN bank_branches b ON b.city_id = c.id AND b.is_active = true
    GROUP BY c.id, c.slug, c.name_uk
    ORDER BY cnt DESC, c.slug
    LIMIT 15
  `);
  console.log('\n=== TOP 15 CITIES BY BANK BRANCHES ===');
  for (const r of byCity.rows as any[]) {
    console.log(r.slug.padEnd(18), String(r.cnt).padStart(4), r.name_uk);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
