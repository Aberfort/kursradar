import type { Metadata } from 'next';
import { golosText, jetbrainsMono } from '@/lib/fonts';
import '../globals.css';

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
).replace(/\/$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  robots: { index: false, follow: false },
};

export default function EmbedLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk" className={`${golosText.variable} ${jetbrainsMono.variable}`}>
      <body className="m-0 bg-transparent p-0 font-sans antialiased">{children}</body>
    </html>
  );
}
