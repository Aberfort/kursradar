import { NextResponse } from 'next/server';
import { getCities } from '@/lib/data/repository';
import { calculateDistanceMeters } from '@/lib/geo';

export const dynamic = 'force-dynamic';

/**
 * Визначає найближче місто з каталогу (30 міст) за заголовками геолокації Vercel
 * без збереження IP-адреси та без ламання ISR на публічних сторінках.
 */
export async function GET(request: Request) {
  try {
    const latRaw = request.headers.get('x-vercel-ip-latitude');
    const lngRaw = request.headers.get('x-vercel-ip-longitude');
    const country = (request.headers.get('x-vercel-ip-country') || '').toUpperCase();
    const ipCity = decodeURIComponent(request.headers.get('x-vercel-ip-city') || '').toLowerCase();

    const cities = await getCities();
    if (cities.length === 0) {
      return NextResponse.json({ city: null });
    }

    const lat = latRaw ? Number(latRaw) : NaN;
    const lng = lngRaw ? Number(lngRaw) : NaN;

    // 1. Якщо є точні координати від Vercel Edge — шукаємо найближче місто в межах 120 км (або будь-яке найближче по UA)
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      let nearest = cities[0];
      let minMeters = Number.POSITIVE_INFINITY;

      for (const c of cities) {
        const d = calculateDistanceMeters(lat, lng, c.centerLat, c.centerLng);
        if (d < minMeters) {
          minMeters = d;
          nearest = c;
        }
      }

      if (minMeters <= 120_000 || country === 'UA') {
        return NextResponse.json(
          {
            city: {
              slug: nearest.slug,
              nameUk: nearest.nameUk,
              nameLocativeUk: nearest.nameLocativeUk,
            },
            distanceKm: Math.round(minMeters / 1000),
          },
          { headers: { 'Cache-Control': 'private, no-store' } }
        );
      }
    }

    // 2. Фолбек по назві міста в заголовку x-vercel-ip-city
    if (ipCity) {
      const bySlug = cities.find(
        (c) => ipCity.includes(c.slug.replace('-', ' ')) || ipCity.includes(c.slug)
      );
      if (bySlug) {
        return NextResponse.json(
          {
            city: {
              slug: bySlug.slug,
              nameUk: bySlug.nameUk,
              nameLocativeUk: bySlug.nameLocativeUk,
            },
          },
          { headers: { 'Cache-Control': 'private, no-store' } }
        );
      }
    }

    return NextResponse.json({ city: null }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ city: null }, { status: 200 });
  }
}
