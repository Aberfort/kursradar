import type { MetadataRoute } from 'next';
import { CONVERTER_PAIRS } from '@/lib/data/converter-data';
import {
  getBranchesForCity,
  getCities,
  getCurrencies,
  getDistrictsByCity,
} from '@/lib/data/repository';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(
    /\/$/,
    ''
  );
  const now = new Date();

  const [cities, currencies] = await Promise.all([getCities(), getCurrencies()]);
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 1.0,
    },
    {
      url: `${siteUrl}/cities`,
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 0.9,
    },
    {
      url: `${siteUrl}/converter`,
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 0.85,
    },
    ...CONVERTER_PAIRS.map((pair) => ({
      url: `${siteUrl}/converter/${pair.slug}`,
      lastModified: now,
      changeFrequency: 'hourly' as const,
      priority: 0.85,
    })),
    {
      url: `${siteUrl}/informer`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.65,
    },
    {
      url: `${siteUrl}/about`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${siteUrl}/privacy`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
  ];

  for (const city of cities) {
    entries.push({
      url: `${siteUrl}/${city.slug}`,
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 0.9,
    });

    const [districts, branches] = await Promise.all([
      getDistrictsByCity(city.slug),
      getBranchesForCity({ citySlug: city.slug }),
    ]);

    for (const currency of currencies) {
      entries.push({
        url: `${siteUrl}/${city.slug}/${currency.code.toLowerCase()}`,
        lastModified: now,
        changeFrequency: 'hourly',
        priority: 0.9,
      });

      for (const d of districts) {
        entries.push({
          url: `${siteUrl}/${city.slug}/${currency.code.toLowerCase()}/${d.slug}`,
          lastModified: now,
          changeFrequency: 'hourly',
          priority: 0.75,
        });
      }
    }

    for (const b of branches) {
      entries.push({
        url: `${siteUrl}/${city.slug}/branch/${b.slug}`,
        lastModified: now,
        changeFrequency: 'daily',
        priority: 0.7,
      });
    }
  }

  return entries;
}
