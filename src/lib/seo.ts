import type { Metadata } from 'next';

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
).replace(/\/$/, '');

export function buildPageMetadata(params: {
  title: string;
  description: string;
  path: string;
  canonicalPath?: string;
  type?: 'website' | 'article';
  publishedTime?: string;
  robots?: Metadata['robots'];
}): Metadata {
  const cleanPath = params.path.startsWith('/') ? params.path : `/${params.path}`;
  const canonical = params.canonicalPath ?? cleanPath;
  const fullUrl = `${SITE_URL}${canonical === '/' ? '' : canonical}`;

  return {
    title: params.title,
    description: params.description,
    ...(params.robots ? { robots: params.robots } : {}),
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
      ...(params.publishedTime ? { publishedTime: params.publishedTime } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: params.title,
      description: params.description,
    },
  };
}
