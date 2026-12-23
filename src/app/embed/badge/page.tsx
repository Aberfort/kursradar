import type { Metadata } from 'next';
import { getBranchBySlug } from '@/lib/data/repository';
import { RadarCrosshair } from '@/components/brand/KursRadarLogo';

export const revalidate = 1800;

export const metadata: Metadata = {
  title: 'Бейдж актуальності — КурсРадар',
  robots: { index: false, follow: true },
};

export default async function EmbedTrustBadgePage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string; theme?: string }>;
}) {
  const { branch: branchSlug, theme } = await searchParams;
  const branch = branchSlug ? await getBranchBySlug(branchSlug) : null;
  const isDark = theme !== 'light';

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(
    /\/$/,
    ''
  );
  const href = branch ? `${siteUrl}/${branch.citySlug}/branch/${branch.slug}` : siteUrl;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex h-[76px] w-full items-center justify-between gap-3 rounded-md border border-l-2 px-4 py-3 no-underline transition ${
        isDark
          ? 'border-kr-border border-l-kr-accent bg-kr-bg text-kr-text hover:border-kr-accent'
          : 'border-[#D8D5C9] border-l-[#15803D] bg-[#F4F5F3] text-[#0D100F] hover:border-[#0D100F]'
      }`}
    >
      <div className="min-w-0">
        <span
          className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
            isDark ? 'text-kr-accent' : 'text-[#15803D]'
          }`}
        >
          <RadarCrosshair className="h-3 w-3" />
          Моніторинг КурсРадар
        </span>
        <span className="mt-0.5 block truncate text-xs font-bold">
          {branch ? branch.networkName : 'Ліцензований обмінник ПОВ НБУ'}
        </span>
        <span
          className={`block truncate text-[10px] ${
            isDark ? 'text-kr-muted' : 'text-[#525A56]'
          }`}
        >
          {branch ? `${branch.cityNameUk}, ${branch.addressUk}` : 'Актуальний курс на карті'}
        </span>
      </div>

      <div
        className={`shrink-0 rounded-md border px-2.5 py-1.5 text-center font-mono ${
          isDark
            ? 'border-kr-accent/30 bg-kr-surface text-kr-accent'
            : 'border-[#15803D]/25 bg-white text-[#15803D]'
        }`}
      >
        <span className="block text-sm font-bold leading-none tabular-nums">
          {branch ? `${branch.trustScore}%` : '95%'}
        </span>
        <span className="mt-0.5 block text-[9px] font-semibold uppercase opacity-80">
          Актуальність
        </span>
      </div>
    </a>
  );
}
