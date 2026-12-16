import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { jetbrainsMono, manrope } from '@/lib/fonts';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { getBenchmarks, getCities } from '@/lib/data/repository';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { PwaRegistrar } from '@/components/pwa/PwaRegistrar';
import '../globals.css';

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
).replace(/\/$/, '');

export const viewport: Viewport = {
  themeColor: '#0E1A16',
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'КурсРадар — Найближчі обмінники та актуальний курс валют в Україні',
    template: '%s | КурсРадар',
  },
  description:
    'Порівнюйте реальний готівковий курс валют (USD, EUR, PLN, GBP, CHF) у ліцензованих обмінниках 20 міст України. Карта поруч із вами, оптові курси, запит на підтвердження курсу та індекс актуальності.',
  keywords: [
    'курс валют Україна',
    'обмінники поруч',
    'курс долара сьогодні',
    'курс євро обмінники',
    'оптовий курс валют',
    'КурсРадар',
  ],
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'uk_UA',
    url: siteUrl,
    siteName: 'КурсРадар',
    title: 'КурсРадар — Найближчі обмінники та актуальний курс валют в Україні',
    description:
      'Порівнюйте роздрібні й оптові курси в легальних обмінниках 20 міст України на інтерактивній карті.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'КурсРадар — Найближчі обмінники та актуальний курс валют в Україні',
    description:
      'Порівнюйте роздрібні й оптові курси в легальних обмінниках 20 міст України на інтерактивній карті.',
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
    <html lang={locale} className={`${manrope.variable} ${jetbrainsMono.variable}`}>
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body className="flex min-h-screen flex-col bg-[#F6F5F0] font-sans text-[#0E1A16]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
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
        {gaId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');`}
            </Script>
          </>
        )}
        <NextIntlClientProvider messages={messages}>
          <SiteHeader cities={cities} benchmarks={benchmarks} />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
            {children}
          </main>
          <SiteFooter cities={cities} />
          <PwaRegistrar />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
