import type { Metadata } from 'next';
import Link from 'next/link';
import { setRequestLocale } from 'next-intl/server';
import { ArrowRight, Building2, ChevronRight, MapPin, ShieldCheck } from 'lucide-react';
import { getAllNetworksWithStats } from '@/lib/data/networks';
import { buildBreadcrumbJsonLd, buildPageMetadata, safeJsonLd } from '@/lib/seo';

export const revalidate = 1800;

export function generateStaticParams() {
  return [{ locale: 'uk' }];
}

export const metadata: Metadata = buildPageMetadata({
  title: 'Мережі обмінників валют України — ліцензії НБУ, адреси та курси',
  description:
    'Каталог офіційних мереж пунктів обміну валют в Україні (КИТ Group, Garant Money, Money24, Namomente, Obmen24, Говерла та інші): кількість відділень, міста присутності, статус у реєстрі ПОВ НБУ та живі курси.',
  path: '/networks',
});

const FAQ_ITEMS = [
  {
    q: 'Які мережі обмінників представлені у каталозі КурсРадар?',
    a: 'У каталозі зібрані найбільші всеукраїнські та регіональні мережі небанківських пунктів обміну валют (КИТ Group, Garant Money, Money24/7, Namomente, Obmen24, X-Change, Swaps, Exprivat, Говерла, Change Kyiv та інші), що публікують відкриті роздрібні й оптові котирування.',
  },
  {
    q: 'Як перевірити легальність мережі обмінників в Україні?',
    a: 'Кожен легальний пункт обміну валют підпорядковується небанківській фінансовій установі з чинною ліцензією НБУ на торгівлю валютними цінностями в готівковій формі та внесений до відкритого Реєстру пунктів обміну валют НБУ.',
  },
  {
    q: 'Де вигідніший курс — у великих мережах обмінників чи в банках?',
    a: 'Небанківські мережі обмінників оперативніше реагують на зміни готівкового ринку, мають вужчий спред між купівлею та продажем і пропонують оптовий тариф для сум від 500–1000 USD або EUR.',
  },
];

export default async function NetworksDirectoryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const networks = await getAllNetworksWithStats();
  const totalBranches = networks.reduce((sum, n) => sum + n.branchCount, 0);
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua'
  ).replace(/\/$/, '');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbJsonLd([
        { name: 'Головна', path: '/' },
        { name: 'Мережі обмінників', path: '/networks' },
      ]),
      {
        '@type': 'ItemList',
        name: 'Мережі обмінників валют України',
        numberOfItems: networks.length,
        itemListElement: networks.map((net, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: net.name,
          url: `${siteUrl}/network/${net.slug}`,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-kr-muted">
        <Link href="/" className="hover:text-kr-accent">
          Головна
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <span className="font-semibold text-kr-text">Мережі обмінників</span>
      </nav>

      <header className="kr-card rounded-2xl p-6 sm:p-8">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-kr-accent-soft px-3 py-1 text-xs font-semibold text-kr-accent">
          <Building2 className="h-3.5 w-3.5" />
          {networks.length} мереж • {totalBranches} активних відділень
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-kr-text sm:text-4xl">
          Мережі обмінників валют в Україні
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-kr-muted sm:text-base">
          Порівнюйте офіційні мережі пунктів обміну готівкової валюти (USD, EUR, PLN, GBP, CHF):
          географія відділень по містах, статус звірки з реєстром ПОВ НБУ, роздрібні та оптові
          котирування.
        </p>
      </header>

      <section aria-label="Каталог мереж обміну валют">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {networks.map((net) => (
            <Link
              key={net.slug}
              href={`/network/${net.slug}`}
              className="kr-card-interactive group flex flex-col justify-between rounded-2xl p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-bold text-kr-text transition-colors group-hover:text-kr-accent">
                    {net.name}
                  </h2>
                  {net.nbuRegistryVerified && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-kr-accent-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-kr-accent">
                      <ShieldCheck className="h-3 w-3" />
                      ПОВ НБУ
                    </span>
                  )}
                </div>
                {net.legalEntity && (
                  <p className="mt-1 line-clamp-1 text-xs text-kr-muted">{net.legalEntity}</p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-3 font-mono text-xs text-kr-muted">
                  <span className="inline-flex items-center gap-1 text-kr-text">
                    <MapPin className="h-3.5 w-3.5 text-kr-accent" />
                    <strong>{net.branchCount}</strong>{' '}
                    {net.branchCount === 1
                      ? 'відділення'
                      : net.branchCount < 5
                        ? 'відділення'
                        : 'відділень'}
                  </span>
                  <span className="text-kr-border">•</span>
                  <span>
                    {net.cityCount}{' '}
                    {net.cityCount === 1 ? 'місто' : net.cityCount < 5 ? 'міста' : 'міст'}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-kr-border pt-3.5 text-xs">
                <span className="font-semibold text-kr-accent group-hover:underline">
                  Курси та адреси
                </span>
                <ArrowRight className="h-4 w-4 text-kr-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-kr-accent" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="kr-card rounded-2xl p-6 sm:p-7">
        <h2 className="text-xl font-bold text-kr-text">
          Часті питання про мережі обміну валют
        </h2>
        <div className="mt-4 space-y-2.5">
          {FAQ_ITEMS.map((item) => (
            <details
              key={item.q}
              className="kr-details group rounded-xl border border-kr-border bg-kr-bg/60 px-4 py-3.5 transition open:border-kr-accent/40 open:bg-kr-surface"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-kr-text hover:text-kr-accent">
                <span>{item.q}</span>
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-kr-surface-muted font-mono text-sm text-kr-muted transition-transform duration-200 group-open:rotate-45 group-open:bg-kr-accent-soft group-open:text-kr-accent">
                  +
                </span>
              </summary>
              <p className="mt-2.5 border-t border-kr-border/70 pt-2.5 text-sm leading-relaxed text-kr-muted">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
