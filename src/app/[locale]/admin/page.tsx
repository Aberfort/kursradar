import type { Metadata } from 'next';
import { getAdminSession } from '@/lib/auth';
import { getAllArticlesAdmin } from '@/lib/data/articles';
import { getAdminDashboardData, getCities } from '@/lib/data/repository';
import { AdminClient } from '@/components/admin/AdminClient';
import { AdminPartnersPanel } from '@/components/admin/AdminPartnersPanel';
import { AdminArticlesPanel } from '@/components/admin/AdminArticlesPanel';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Панель адміністратора',
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const session = await getAdminSession();

  if (!session) {
    return <AdminClient isAuthenticated={false} />;
  }

  const [data, allArticles, cities] = await Promise.all([
    getAdminDashboardData(),
    getAllArticlesAdmin().catch(() => []),
    getCities(),
  ]);

  return (
    <>
      <AdminClient isAuthenticated={true} adminEmail={session.email} data={data} />
      <AdminPartnersPanel
        networks={data.networks.map((n) => ({ slug: n.slug, name: n.name }))}
      />
      <AdminArticlesPanel
        initialArticles={allArticles}
        cities={cities.map((c) => ({ slug: c.slug, nameUk: c.nameUk }))}
      />
    </>
  );
}
