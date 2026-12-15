import type { Metadata } from 'next';
import { getPartnerArticles } from '@/lib/data/articles';
import { getPartnerDashboard } from '@/lib/data/partners';
import { getCities } from '@/lib/data/repository';
import { getPartnerSession } from '@/lib/partner-auth';
import { PartnerClient } from '@/components/partner/PartnerClient';
import { PartnerLogin } from '@/components/partner/PartnerLogin';
import { PartnerArticlesPanel } from '@/components/partner/PartnerArticlesPanel';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Кабінет партнера',
  robots: { index: false, follow: false },
};

export default async function PartnerPage() {
  const session = await getPartnerSession();
  const data = session
    ? await getPartnerDashboard(session.partnerId, session.networkId).catch(() => null)
    : null;

  if (!data || !session) return <PartnerLogin />;

  const [partnerArticles, cities] = await Promise.all([
    getPartnerArticles(session.networkId).catch(() => []),
    getCities(),
  ]);

  return (
    <>
      <PartnerClient data={data} />
      <PartnerArticlesPanel
        isPro={data.network.isPro}
        initialArticles={partnerArticles}
        cities={cities.map((c) => ({ slug: c.slug, nameUk: c.nameUk }))}
      />
    </>
  );
}
