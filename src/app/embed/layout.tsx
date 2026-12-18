import { golosText, jetbrainsMono } from '@/lib/fonts';
import '../globals.css';

export default function EmbedLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk" className={`${golosText.variable} ${jetbrainsMono.variable}`}>
      <body className="m-0 bg-transparent p-0 font-sans antialiased">{children}</body>
    </html>
  );
}
