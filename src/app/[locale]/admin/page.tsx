import type { Metadata } from 'next';
import { getAdminSession } from '@/lib/auth';
import { getAllArticlesAdmin, getAllCommentsAdmin } from '@/lib/data/articles';
import { getAdminDashboardData } from '@/lib/data/repository';
import { AdminClient } from '@/components/admin/AdminClient';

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

  const [data, allArticles, allComments] = await Promise.all([
    getAdminDashboardData(),
    getAllArticlesAdmin().catch(() => []),
    getAllCommentsAdmin().catch(() => []),
  ]);

  return (
    <AdminClient
      isAuthenticated={true}
      adminEmail={session.email}
      data={data}
      initialArticles={allArticles}
      initialComments={allComments}
    />
  );
}
