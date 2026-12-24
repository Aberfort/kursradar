import type { Metadata, Viewport } from 'next';
import { golosText, jetbrainsMono } from '@/lib/fonts';
import '../globals.css';

export const viewport: Viewport = {
  themeColor: '#0D100F',
};

export const metadata: Metadata = {
  title: 'Адмін-панель | КурсРадар',
  robots: { index: false, follow: false },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="uk" className={`${golosText.variable} ${jetbrainsMono.variable}`}>
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
      </head>
      <body className="min-h-screen bg-kr-bg font-sans text-kr-text antialiased">
        {children}
      </body>
    </html>
  );
}
