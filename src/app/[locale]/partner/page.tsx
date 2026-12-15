import type { Metadata } from 'next';
import { getPartnerDashboard } from '@/lib/data/partners';
import { getPartnerSession } from '@/lib/partner-auth';
import { PartnerClient } from '@/components/partner/PartnerClient';
import { PartnerLogin } from '@/components/partner/PartnerLogin';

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

  if (!data) return <PartnerLogin />;
  return <PartnerClient data={data} />;
}
