import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { golosText, jetbrainsMono } from '@/lib/fonts';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { getBenchmarks, getCities } from '@/lib/data/repository';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { PwaRegistrar } from '@/components/pwa/PwaRegistrar';
import { GoogleAnalyticsConsent } from '@/components/analytics/GoogleAnalyticsConsent';
import { DEFAULT_OG_IMAGE, safeJsonLd } from '@/lib/seo';
import '../globals.css';

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
).replace(/\/$/, '');

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F6F8F7' },
    { media: '(prefers-color-scheme: dark)', color: '#0B0F0E' },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default:
      'Курс валют в обмінниках України сьогодні — долар, євро, злотий на карті | КурсРадар',
    template: '%s | КурсРадар',
  },
  description:
    'Готівковий курс валют (USD, EUR, PLN, GBP, CHF) у ліцензованих обмінниках 30 міст України. Карта поруч, оптові курси та індекс актуальності.',
  openGraph: {
    type: 'website',
    locale: 'uk_UA',
    url: siteUrl,
    siteName: 'КурсРадар',
    title: 'Курс валют в обмінниках України сьогодні — долар, євро, злотий на карті | КурсРадар',
    description:
      'Порівнюйте роздрібні й оптові курси в легальних обмінниках 30 міст України на інтерактивній карті.',
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Курс валют в обмінниках України сьогодні — долар, євро, злотий на карті | КурсРадар',
    description:
      'Порівнюйте роздрібні й оптові курси в легальних обмінниках 30 міст України на інтерактивній карті.',
    images: [DEFAULT_OG_IMAGE.url],
  },
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const [messages, cities, benchmarks] = await Promise.all([
    getMessages(),
    getCities(),
    getBenchmarks(),
  ]);
  const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim();

  return (
    <html
      lang={locale}
      data-theme="light"
      suppressHydrationWarning
      className={`${golosText.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('kursradar_theme_v1');if(t==='dark'){document.documentElement.dataset.theme='dark';}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="flex min-h-screen flex-col bg-kr-bg font-sans text-kr-text antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-kr-accent focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-kr-accent-ink"
        >
          Перейти до основного вмісту
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: safeJsonLd({
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'Organization',
                  '@id': `${siteUrl}/#organization`,
                  name: 'КурсРадар',
                  url: siteUrl,
                  logo: `${siteUrl}/icon-512.png`,
                  email: 'kursradar.ua@gmail.com',
                  sameAs: [
                    'https://t.me/kursradar_ua',
                    'https://t.me/kursradar_ua_bot',
                    'https://www.threads.net/@kursradar_ua',
                  ],
                },
                {
                  '@type': 'WebSite',
                  '@id': `${siteUrl}/#website`,
                  url: siteUrl,
                  name: 'КурсРадар',
                  inLanguage: 'uk-UA',
                  publisher: { '@id': `${siteUrl}/#organization` },
                },
              ],
            }),
          }}
        />
        <NextIntlClientProvider messages={messages}>
          <SiteHeader cities={cities} benchmarks={benchmarks} />
          <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:py-10">
            {children}
          </main>
          <SiteFooter cities={cities} />
          <PwaRegistrar />
          <GoogleAnalyticsConsent gaId={gaId} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
