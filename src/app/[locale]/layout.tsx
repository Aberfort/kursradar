import type { Metadata } from 'next';
import Script from 'next/script';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { getCities } from '@/lib/data/repository';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import '../globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'КурсРадар — Найближчі обмінники та актуальний курс валют в Україні',
    template: '%s | КурсРадар',
  },
  description:
    'Порівнюйте реальний готівковий курс валют (USD, EUR, PLN, GBP, CHF) у легальних обмінниках Києва, Львова та Полтави. Карта поруч із вами, оптові курси та індекс довіри.',
  alternates: {
    canonical: '/',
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

  const [messages, cities] = await Promise.all([getMessages(), getCities()]);
  const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim();

  return (
    <html lang={locale}>
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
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
          <SiteHeader cities={cities} />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
            {children}
          </main>
          <SiteFooter cities={cities} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
