import type { Metadata } from 'next';

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
).replace(/\/$/, '');

export const DEFAULT_OG_IMAGE = {
  url: `${SITE_URL}/opengraph-image`,
  width: 1200,
  height: 630,
  alt: 'КурсРадар — Найближчі обмінники та актуальний курс валют в Україні',
};

export const DEFAULT_ROBOTS: Metadata['robots'] = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    'max-snippet': -1,
    'max-image-preview': 'large',
    'max-video-preview': -1,
  },
};

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}${item.path === '/' ? '/' : item.path}`,
    })),
  };
}

export function truncateAtWord(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[\s,.;:\-–—]+$/, '')}…`;
}

export function buildPageMetadata(params: {
  title: string;
  description: string;
  path: string;
  canonicalPath?: string;
  type?: 'website' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
  image?: string;
  imageAlt?: string;
  robots?: Metadata['robots'];
}): Metadata {
  const cleanPath = params.path.startsWith('/') ? params.path : `/${params.path}`;
  const canonical = params.canonicalPath ?? cleanPath;
  const fullUrl = `${SITE_URL}${canonical === '/' ? '' : canonical}`;
  const ogImage = params.image
    ? {
        url: params.image.startsWith('http') ? params.image : `${SITE_URL}${params.image}`,
        width: 1200,
        height: 630,
        alt: params.imageAlt ?? params.title,
      }
    : {
        ...DEFAULT_OG_IMAGE,
        alt: params.imageAlt ?? params.title,
      };

  return {
    title: params.title,
    description: params.description,
    robots: params.robots ?? DEFAULT_ROBOTS,
    alternates: {
      canonical,
    },
    openGraph: {
      type: params.type ?? 'website',
      locale: 'uk_UA',
      siteName: 'КурсРадар',
      url: fullUrl,
      title: params.title,
      description: params.description,
      images: [ogImage],
      ...(params.publishedTime ? { publishedTime: params.publishedTime } : {}),
      ...(params.modifiedTime ? { modifiedTime: params.modifiedTime } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: params.title,
      description: params.description,
      images: [ogImage.url],
    },
  };
}
