import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { getBenchmarks, getCities } from '@/lib/data/repository';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { PwaRegistrar } from '@/components/pwa/PwaRegistrar';
import '../globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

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
    'Порівнюйте реальний готівковий курс валют (USD, EUR, PLN, GBP, CHF) у легальних обмінниках Києва, Львова, Одеси, Дніпра, Харкова, Полтави та Вінниці. Карта поруч із вами, оптові курси та індекс довіри.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'uk_UA',
    siteName: 'КурсРадар',
    title: 'КурсРадар — Найближчі обмінники та актуальний курс валют в Україні',
    description:
      'Порівнюйте роздрібні й оптові курси в легальних обмінниках 7 міст України на інтерактивній карті.',
  },
};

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

  const [messages, cities, benchmarks] = await Promise.all([
    getMessages(),
    getCities(),
    getBenchmarks(),
  ]);
  const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim();

  return (
    <html lang={locale}>
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body className="flex min-h-screen flex-col bg-[#F6F5F0] font-sans text-[#0E1A16]">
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
