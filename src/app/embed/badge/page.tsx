import type { Metadata } from 'next';
import { getBranchBySlug } from '@/lib/data/repository';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Бейдж довіри — КурсРадар',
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
  const href = branch
    ? `${siteUrl}/${branch.citySlug}/branch/${branch.slug}`
    : siteUrl;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex h-[76px] w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 no-underline transition ${
        isDark
          ? 'border-[#1E332B] bg-[#0E1A16] text-[#F6F5F0] hover:border-[#C8F169]'
          : 'border-[#E4E2D9] bg-white text-[#0E1A16] hover:border-[#0E1A16]'
      }`}
    >
      <div className="min-w-0">
        <span
          className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
            isDark ? 'text-[#C8F169]' : 'text-[#0F4C3A]'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${isDark ? 'bg-[#C8F169]' : 'bg-[#0F4C3A]'}`}
          />
          Перевірено КурсРадар
        </span>
        <span className="mt-0.5 block truncate text-xs font-extrabold">
          {branch ? branch.networkName : 'Ліцензований обмінник НФУ'}
        </span>
        <span
          className={`block truncate text-[10px] ${
            isDark ? 'text-[#9BA8A2]' : 'text-[#5A6560]'
          }`}
        >
          {branch ? `${branch.cityNameUk}, ${branch.addressUk}` : 'Актуальний курс на карті'}
        </span>
      </div>

      <div
        className={`shrink-0 rounded-xl px-2.5 py-1.5 text-center font-mono ${
          isDark
            ? 'bg-[#C8F169]/12 text-[#C8F169]'
            : 'bg-[#0F4C3A]/10 text-[#0F4C3A]'
        }`}
      >
        <span className="block text-sm font-extrabold leading-none">
          {branch ? `${branch.trustScore}%` : '95%'}
        </span>
        <span className="mt-0.5 block text-[9px] font-bold uppercase opacity-80">
          Актуальність
        </span>
      </div>
    </a>
  );
}
