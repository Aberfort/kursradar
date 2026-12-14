import { sql } from 'drizzle-orm';
import { getDb } from './index';
import {
  benchmarkRates,
  branches,
  cities,
  currencies,
  currentRates,
  districts,
  networks,
} from './schema';
import {
  SEED_BENCHMARKS,
  SEED_BRANCHES,
  SEED_CITIES,
  SEED_CURRENCIES,
  SEED_DISTRICTS,
  SEED_NETWORKS,
} from './seed-data';

async function main() {
  const db = getDb();
  if (!db) {
    console.error('DATABASE_URL не задано. Додайте URL бази Neon/Supabase у .env.local.');
    process.exit(1);
  }

  console.log('1/6 Увімкнення розширення PostGIS (якщо ще не активне)...');
  await db.execute(sql`CREATE EXTENSION IF NOT EXISTS postgis;`);

  console.log('2/6 Заповнення валют...');
  for (const currency of SEED_CURRENCIES) {
    await db
      .insert(currencies)
      .values(currency)
      .onConflictDoUpdate({
        target: currencies.code,
        set: {
          nameUk: currency.nameUk,
          nameGenitiveUk: currency.nameGenitiveUk,
          symbol: currency.symbol,
          sortOrder: currency.sortOrder,
        },
      });
  }

  console.log('3/6 Заповнення пілотних міст (Київ, Львів, Полтава)...');
  const cityIdMap = new Map<string, number>();
  for (const city of SEED_CITIES) {
    const [row] = await db
      .insert(cities)
      .values({
        slug: city.slug,
        nameUk: city.nameUk,
        nameLocativeUk: city.nameLocativeUk,
        centerLat: city.centerLat,
        centerLng: city.centerLng,
        defaultZoom: city.defaultZoom,
        population: city.population,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: cities.slug,
        set: {
          nameUk: city.nameUk,
          nameLocativeUk: city.nameLocativeUk,
          centerLat: city.centerLat,
          centerLng: city.centerLng,
        },
      })
      .returning({ id: cities.id, slug: cities.slug });
    cityIdMap.set(row.slug, row.id);
  }

  console.log('4/6 Заповнення районів та станцій метро...');
  const districtIdMap = new Map<string, number>();
  for (const d of SEED_DISTRICTS) {
    const cityId = cityIdMap.get(d.citySlug)!;
    const [row] = await db
      .insert(districts)
      .values({
        cityId,
        slug: d.slug,
        nameUk: d.nameUk,
        type: d.type,
        lat: d.lat,
        lng: d.lng,
        location: { x: d.lng, y: d.lat },
      })
      .onConflictDoUpdate({
        target: [districts.cityId, districts.slug],
        set: {
          nameUk: d.nameUk,
          lat: d.lat,
          lng: d.lng,
          location: { x: d.lng, y: d.lat },
        },
      })
      .returning({ id: districts.id });
    districtIdMap.set(`${d.citySlug}:${d.slug}`, row.id);
  }

  console.log('5/6 Заповнення мереж, відділень та актуальних курсів...');
  const networkIdMap = new Map<number, number>();
  for (const net of SEED_NETWORKS) {
    const [row] = await db
      .insert(networks)
      .values({
        slug: net.slug,
        name: net.name,
        legalEntity: net.legalEntity,
        nbuLicense: net.nbuLicense,
        website: net.website,
        scraperKey: net.scraperKey,
        dataSourceType: net.dataSourceType,
        isPartner: net.isPartner,
      })
      .onConflictDoUpdate({
        target: networks.slug,
        set: {
          name: net.name,
          nbuLicense: net.nbuLicense,
        },
      })
      .returning({ id: networks.id });
    networkIdMap.set(net.id, row.id);
  }

  const now = Date.now();
  for (const b of SEED_BRANCHES) {
    const cityId = cityIdMap.get(b.citySlug)!;
    const districtId = districtIdMap.get(`${b.citySlug}:${b.districtSlug}`) ?? null;
    const networkId = networkIdMap.get(b.networkId)!;

    const [branchRow] = await db
      .insert(branches)
      .values({
        networkId,
        cityId,
        districtId,
        slug: b.slug,
        addressUk: b.addressUk,
        landmarkUk: b.landmarkUk,
        externalDeskId: b.externalDeskId ?? null,
        lat: b.lat,
        lng: b.lng,
        location: { x: b.lng, y: b.lat },
        phone: b.phone,
        workingHours: b.workingHours,
        features: b.features,
        trustScore: b.trustScore,
        isVerified: b.isVerified,
        isPinned: b.isPinned,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: branches.slug,
        set: {
          addressUk: b.addressUk,
          landmarkUk: b.landmarkUk,
          externalDeskId: b.externalDeskId ?? null,
          lat: b.lat,
          lng: b.lng,
          location: { x: b.lng, y: b.lat },
          workingHours: b.workingHours,
          features: b.features,
        },
      })
      .returning({ id: branches.id });

    for (const rate of b.rates) {
      const updatedAt = new Date(now - rate.minutesAgo * 60_000);
      await db
        .insert(currentRates)
        .values({
          branchId: branchRow.id,
          currencyCode: rate.currencyCode,
          buyRate: rate.buyRate.toFixed(4),
          sellRate: rate.sellRate.toFixed(4),
          wholesaleBuyRate: rate.wholesaleBuyRate?.toFixed(4) ?? null,
          wholesaleSellRate: rate.wholesaleSellRate?.toFixed(4) ?? null,
          wholesaleMinAmount: rate.wholesaleMinAmount ?? 1000,
          source: rate.source,
          updatedAt,
        })
        .onConflictDoUpdate({
          target: [currentRates.branchId, currentRates.currencyCode],
          set: {
            buyRate: rate.buyRate.toFixed(4),
            sellRate: rate.sellRate.toFixed(4),
            wholesaleBuyRate: rate.wholesaleBuyRate?.toFixed(4) ?? null,
            wholesaleSellRate: rate.wholesaleSellRate?.toFixed(4) ?? null,
            wholesaleMinAmount: rate.wholesaleMinAmount ?? 1000,
            updatedAt,
          },
        });
    }
  }

  console.log('6/6 Заповнення бенчмарків (НБУ, банки)...');
  for (const bm of SEED_BENCHMARKS) {
    await db
      .insert(benchmarkRates)
      .values({
        providerKey: bm.providerKey,
        providerName: bm.providerName,
        currencyCode: bm.currencyCode,
        buyRate: bm.buyRate.toFixed(4),
        sellRate: bm.sellRate.toFixed(4),
      })
      .onConflictDoUpdate({
        target: [benchmarkRates.providerKey, benchmarkRates.currencyCode],
        set: {
          buyRate: bm.buyRate.toFixed(4),
          sellRate: bm.sellRate.toFixed(4),
          updatedAt: new Date(),
        },
      });
  }

  console.log('Seed успішно завершено!');
}

main().catch((err) => {
  console.error('Помилка seed:', err);
  process.exit(1);
});
