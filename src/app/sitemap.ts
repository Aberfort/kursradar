import type { MetadataRoute } from 'next';
import { getPublishedArticles } from '@/lib/data/articles';
import { CONVERTER_PAIRS } from '@/lib/data/converter-data';
import {
  getBranchesForCity,
  getCities,
  getCurrencies,
  getDistrictsByCity,
} from '@/lib/data/repository';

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

  const [cities, currencies, publishedArticles] = await Promise.all([
    getCities(),
    getCurrencies(),
    getPublishedArticles().catch(() => []),
  ]);

  const latestArticleDate = latestDate(
    publishedArticles.map((a) => a.publishedAt ?? a.createdAt)
  );

  const cityData = await Promise.all(
    cities.map(async (city) => {
      const [districts, branches] = await Promise.all([
        getDistrictsByCity(city.slug),
        getBranchesForCity({ citySlug: city.slug }),
      ]);
      return { city, districts, branches };
    })
  );

  const globalLatestRate = latestDate(
    cityData.flatMap((cd) => cd.branches.flatMap((b) => b.rates.map((r) => r.updatedAt)))
  );

  const entries: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, ...(globalLatestRate ? { lastModified: globalLatestRate } : {}) },
    { url: `${siteUrl}/cities`, ...(globalLatestRate ? { lastModified: globalLatestRate } : {}) },
    {
      url: `${siteUrl}/converter`,
      ...(globalLatestRate ? { lastModified: globalLatestRate } : {}),
    },
    ...CONVERTER_PAIRS.map((pair) => ({
      url: `${siteUrl}/converter/${pair.slug}`,
      ...(globalLatestRate ? { lastModified: globalLatestRate } : {}),
    })),
    {
      url: `${siteUrl}/news`,
      ...(latestArticleDate ? { lastModified: latestArticleDate } : {}),
    },
    ...publishedArticles.map((art) => ({
      url: `${siteUrl}/news/${art.slug}`,
      lastModified: new Date(art.publishedAt ?? art.createdAt),
    })),
    // Статичні сторінки без штучного lastmod
    { url: `${siteUrl}/informer` },
    { url: `${siteUrl}/about` },
    { url: `${siteUrl}/terms` },
    { url: `${siteUrl}/privacy` },
  ];

  for (const { city, districts, branches } of cityData) {
    for (const currency of currencies) {
      const cityCurrencyRates = branches
        .map((b) => b.rates.find((r) => r.currencyCode === currency.code))
        .filter((r): r is NonNullable<typeof r> => Boolean(r));
      const cityCurrencyLastMod = latestDate(cityCurrencyRates.map((r) => r.updatedAt));

      entries.push({
        url: `${siteUrl}/${city.slug}/${currency.code.toLowerCase()}`,
        ...(cityCurrencyLastMod ? { lastModified: cityCurrencyLastMod } : {}),
      });

      // Індексуємо район лише якщо в ньому є >= 3 активні відділення з курсом цієї валюти
      for (const d of districts) {
        const districtRates = branches
          .filter((b) => b.districtSlug === d.slug)
          .map((b) => b.rates.find((r) => r.currencyCode === currency.code))
          .filter((r): r is NonNullable<typeof r> => Boolean(r));

        if (districtRates.length >= 3) {
          const distLastMod = latestDate(districtRates.map((r) => r.updatedAt));
          entries.push({
            url: `${siteUrl}/${city.slug}/${currency.code.toLowerCase()}/${d.slug}`,
            ...(distLastMod ? { lastModified: distLastMod } : {}),
          });
        }
      }
    }

    for (const b of branches) {
      const branchLastMod = latestDate(b.rates.map((r) => r.updatedAt));
      entries.push({
        url: `${siteUrl}/${city.slug}/branch/${b.slug}`,
        ...(branchLastMod ? { lastModified: branchLastMod } : {}),
      });
    }
  }

  return entries;
}
