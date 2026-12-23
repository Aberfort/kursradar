import type { MetadataRoute } from 'next';
import { getPublishedArticles } from '@/lib/data/articles';
import { CONVERTER_PAIRS } from '@/lib/data/converter-data';
import { getAllNetworksWithStats } from '@/lib/data/networks';
import {
  getAllActiveBranchesWithRates,
  getCities,
  getCurrencies,
  getDistrictsByCity,
} from '@/lib/data/repository';

export const revalidate = 3600;

function latestDate(dates: Array<string | Date | null | undefined>): Date | undefined {
  let max = 0;
  for (const d of dates) {
    if (!d) continue;
    const t = typeof d === 'string' ? Date.parse(d) : d.getTime();
    if (Number.isFinite(t) && t > max) max = t;
  }
  return max > 0 ? new Date(max) : undefined;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
  ).replace(/\/$/, '');

  const [cities, currencies, publishedArticles, networkList, allBranches] = await Promise.all([
    getCities().catch(() => []),
    getCurrencies().catch(() => []),
    getPublishedArticles().catch(() => []),
    getAllNetworksWithStats().catch(() => []),
    getAllActiveBranchesWithRates().catch(() => []),
  ]);

  const latestArticleDate = latestDate(
    publishedArticles.map((a) => a.updatedAt ?? a.publishedAt ?? a.createdAt)
  );

  const branchesByCity = new Map<string, typeof allBranches>();
  for (const b of allBranches) {
    const arr = branchesByCity.get(b.citySlug) ?? [];
    arr.push(b);
    branchesByCity.set(b.citySlug, arr);
  }

  const cityData = await Promise.all(
    cities.map(async (city) => {
      const districts = await getDistrictsByCity(city.slug).catch(() => []);
      const branches = branchesByCity.get(city.slug) ?? [];
      return { city, districts, branches };
    })
  );

  // Google рекомендує вказувати lastmod лише коли дата відображає реальну зміну контенту.
  // Для новин беремо фактичний updatedAt/publishedAt; для динамічних сторінок курсів lastmod не підставляємо,
  // щоб уникнути однакових часових міток після кожного 30-хвилинного циклу крона.
  const entries: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/` },
    { url: `${siteUrl}/banks` },
    { url: `${siteUrl}/cities` },
    { url: `${siteUrl}/converter` },
    { url: `${siteUrl}/cross-rates` },
    { url: `${siteUrl}/old-dollars` },
    { url: `${siteUrl}/border-exchange` },
    ...CONVERTER_PAIRS.map((pair) => ({
      url: `${siteUrl}/converter/${pair.slug}`,
    })),
    {
      url: `${siteUrl}/news`,
      ...(latestArticleDate ? { lastModified: latestArticleDate } : {}),
    },
    ...publishedArticles.map((art) => ({
      url: `${siteUrl}/news/${art.slug}`,
      lastModified: new Date(art.updatedAt ?? art.publishedAt ?? art.createdAt),
    })),
    ...networkList.map((net) => ({
      url: `${siteUrl}/network/${net.slug}`,
    })),
    { url: `${siteUrl}/informer` },
    { url: `${siteUrl}/for-exchanges` },
    { url: `${siteUrl}/about` },
    { url: `${siteUrl}/terms` },
    { url: `${siteUrl}/privacy` },
  ];

  for (const { city, districts, branches } of cityData) {
    for (const currency of currencies) {
      entries.push({
        url: `${siteUrl}/${city.slug}/${currency.code.toLowerCase()}`,
      });

      // Індексуємо район лише якщо в ньому є >= 3 активні відділення з курсом цієї валюти
      // (відповідає логіці noindex для тонких районів у [district]/page.tsx)
      for (const d of districts) {
        const districtRates = branches
          .filter((b) => b.districtSlug === d.slug)
          .map((b) => b.rates.find((r) => r.currencyCode === currency.code))
          .filter((r): r is NonNullable<typeof r> => Boolean(r));

        if (districtRates.length >= 3) {
          entries.push({
            url: `${siteUrl}/${city.slug}/${currency.code.toLowerCase()}/${d.slug}`,
          });
        }
      }
    }

    for (const b of branches) {
      entries.push({
        url: `${siteUrl}/${city.slug}/branch/${b.slug}`,
      });
    }
  }

  return entries;
}
