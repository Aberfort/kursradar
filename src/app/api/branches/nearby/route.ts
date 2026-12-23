import { NextResponse } from 'next/server';
import { getBranchesForCity } from '@/lib/data/repository';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const citySlug = searchParams.get('city') || 'kyiv';
  const districtSlug = searchParams.get('district') || undefined;
  const latRaw = searchParams.get('lat');
  const lngRaw = searchParams.get('lng');
  const radiusRaw = searchParams.get('radius');

  const userLat = latRaw ? Number(latRaw) : null;
  const userLng = lngRaw ? Number(lngRaw) : null;
  const maxRadiusMeters = radiusRaw ? Number(radiusRaw) : null;

  if (
    (userLat !== null && !Number.isFinite(userLat)) ||
    (userLng !== null && !Number.isFinite(userLng))
  ) {
    return NextResponse.json({ error: 'Некоректні координати' }, { status: 400 });
  }

  const clampedRadius =
    maxRadiusMeters && Number.isFinite(maxRadiusMeters) && maxRadiusMeters > 0
      ? Math.min(Math.max(maxRadiusMeters, 100), 50_000)
      : null;

  const branches = await getBranchesForCity({
    citySlug,
    districtSlug,
    userLat,
    userLng,
    maxRadiusMeters: clampedRadius,
  });

  return NextResponse.json(
    { branches },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
      },
    }
  );
}
