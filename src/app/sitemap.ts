import type { MetadataRoute } from 'next';
import { getPublishedArticles } from '@/lib/data/articles';
import { CONVERTER_PAIRS } from '@/lib/data/converter-data';
import {
  getBranchesForCity,
  getCities,
  getCurrencies,
  getDistrictsByCity,
} from '@/lib/data/repository';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
  ).replace(/\/$/, '');
  const now = new Date();

  const [cities, currencies, publishedArticles] = await Promise.all([
    getCities(),
    getCurrencies(),
    getPublishedArticles().catch(() => []),
  ]);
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
      url: `${siteUrl}/news`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.85,
    },
    ...publishedArticles.map((art) => ({
      url: `${siteUrl}/news/${art.slug}`,
      lastModified: new Date(art.publishedAt ?? art.createdAt),
      changeFrequency: 'weekly' as const,
      priority: 0.75,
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
    const [districts, branches] = await Promise.all([
      getDistrictsByCity(city.slug),
      getBranchesForCity({ citySlug: city.slug }),
    ]);

    // Рахуємо кількість відділень у кожному районі — індексуємо район лише при >= 3 точках
    const branchCountByDistrict = new Map<string, number>();
    for (const b of branches) {
      if (b.districtSlug) {
        branchCountByDistrict.set(
          b.districtSlug,
          (branchCountByDistrict.get(b.districtSlug) ?? 0) + 1
        );
      }
    }
    const richDistricts = districts.filter(
      (d) => (branchCountByDistrict.get(d.slug) ?? 0) >= 3
    );

    for (const currency of currencies) {
      entries.push({
        url: `${siteUrl}/${city.slug}/${currency.code.toLowerCase()}`,
        lastModified: now,
        changeFrequency: 'hourly',
        priority: 0.9,
      });

      for (const d of richDistricts) {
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
