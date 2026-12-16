import { notFound, permanentRedirect } from 'next/navigation';
import { getCityBySlug } from '@/lib/data/repository';

export default async function CityRedirectPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city: citySlug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) notFound();

  permanentRedirect(`/${city.slug}/usd`);
}
