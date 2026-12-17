'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Building2,
  Check,
  Crown,
  Database,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Newspaper,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';
import type { ArticleCommentDTO, ArticleDTO } from '@/lib/data/articles';
import type { BranchReviewDTO } from '@/lib/data/reviews';
import type {
  AnalyticsSummaryDTO,
  BranchWithRatesDTO,
  CityDTO,
  DistrictDTO,
  NetworkOptionDTO,
  QuarantinedRateDTO,
  ReportDTO,
  SyncLogDTO,
} from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';
import { KursRadarLogo } from '@/components/brand/KursRadarLogo';
import { AdminPartnersPanel } from './AdminPartnersPanel';
import { AdminArticlesPanel } from './AdminArticlesPanel';

interface AdminClientProps {
  isAuthenticated: boolean;
  adminEmail?: string;
  initialArticles?: ArticleDTO[];
  initialComments?: ArticleCommentDTO[];
  initialReviews?: BranchReviewDTO[];
  data?: {
    mode: 'postgres' | 'memory';
    cities: CityDTO[];
    districts: DistrictDTO[];
    networks: NetworkOptionDTO[];
    branches: BranchWithRatesDTO[];
    quarantinedRates: QuarantinedRateDTO[];
    reports: ReportDTO[];
    syncLogs: SyncLogDTO[];
    analytics: AnalyticsSummaryDTO;
  };
}

type AdminSection =
  | 'overview'
  | 'moderation'
  | 'branches'
  | 'analytics'
  | 'partners'
  | 'articles';

const SECTION_META: Record<AdminSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Огляд системи',
    subtitle: 'Ключові метрики, швидке оновлення курсу та статус Cron-адаптерів',
  },
  moderation: {
    title: 'Модерація та антифрод',
    subtitle: 'Карантин аномальних курсів і звернення користувачів',
  },
  branches: {
    title: 'Управління відділеннями',
    subtitle: 'Пошук, фільтрація по 20 містах, верифікація та додавання нових кас',
  },
  analytics: {
    title: 'Аналітика лідів',
    subtitle: 'Маршрути, кліки по телефону та перегляди карток за 30 днів',
  },
  partners: {
    title: 'B2B Партнери',
    subtitle: 'Створення кабінетів мереж обмінників та керування тарифом PRO',
  },
  articles: {
    title: 'Новини та статті',
    subtitle: 'Редактор публікацій редакції та черга премодерації PRO-партнерів',
  },
};

export function AdminClient({
  isAuthenticated,
  adminEmail,
  initialArticles = [],
  initialComments = [],
  initialReviews = [],
  data,
}: AdminClientProps) {
  const router = useRouter();
  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Global actions state
  const [syncing, setSyncing] = useState(false);
  const [postingDigest, setPostingDigest] = useState(false);
  const [toast, setToast] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(
    null
  );

  // Quick manual rate update form
  const [selectedBranchId, setSelectedBranchId] = useState<number>(
    data?.branches[0]?.id ?? 1
  );
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>('USD');
  const [buyRate, setBuyRate] = useState('45.25');
  const [sellRate, setSellRate] = useState('45.65');
  const [savingRate, setSavingRate] = useState(false);

  // Branches search & create drawer
  const [branchSearch, setBranchSearch] = useState('');
  const [branchCityFilter, setBranchCityFilter] = useState<string>('all');
  const [showCreateBranch, setShowCreateBranch] = useState(false);

  // Create branch form state
  const [newCityId, setNewCityId] = useState<number>(data?.cities[0]?.id ?? 1);
  const [newDistrictId, setNewDistrictId] = useState<string>('');
  const [newNetworkId, setNewNetworkId] = useState<number>(data?.networks[0]?.id ?? 1);
  const [newAddress, setNewAddress] = useState('');
  const [newLandmark, setNewLandmark] = useState('');
  const [newLat, setNewLat] = useState('50.4501');
  const [newLng, setNewLng] = useState('30.5234');
  const [newPhone, setNewPhone] = useState('');
  const [newHours, setNewHours] = useState('09:00-19:00');
  const [newUsdBuy, setNewUsdBuy] = useState('45.20');
  const [newUsdSell, setNewUsdSell] = useState('45.65');
  const [newWholesale, setNewWholesale] = useState(true);
  const [newGenerator, setNewGenerator] = useState(true);
  const [newVerified, setNewVerified] = useState(true);
  const [creatingBranch, setCreatingBranch] = useState(false);

  // Reports filter
  const [onlyNewReports, setOnlyNewReports] = useState(false);

  const selectedCityObj = useMemo(
    () => data?.cities.find((c) => c.id === newCityId) ?? null,
    [data?.cities, newCityId]
  );

  const cityDistricts = useMemo(() => {
    if (!data || !selectedCityObj) return [];
    return data.districts.filter((d) => d.citySlug === selectedCityObj.slug);
  }, [data, selectedCityObj]);

  const filteredBranches = useMemo(() => {
    if (!data) return [];
    const q = branchSearch.trim().toLowerCase();
    return data.branches.filter((b) => {
      if (branchCityFilter !== 'all' && b.citySlug !== branchCityFilter) return false;
      if (!q) return true;
      return (
        b.addressUk.toLowerCase().includes(q) ||
        b.networkName.toLowerCase().includes(q) ||
        b.cityNameUk.toLowerCase().includes(q) ||
        String(b.id) === q
      );
    });
  }, [data, branchSearch, branchCityFilter]);

  const handleCityChange = (cityId: number) => {
    setNewCityId(cityId);
    setNewDistrictId('');
    const city = data?.cities.find((c) => c.id === cityId);
    if (city) {
      setNewLat(city.centerLat.toFixed(5));
      setNewLng(city.centerLng.toFixed(5));
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setLoginError(json.error || 'Невірний email або пароль');
        return;
      }

      router.refresh();
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.refresh();
  };

  const handleManualSync = async () => {
    setSyncing(true);
    setToast(null);
    try {
      const res = await fetch('/api/cron/sync-rates', { method: 'POST' });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        summaries?: Array<{ adapterKey: string; status: string; updatedCount: number }>;
      };
      if (res.ok && json.summaries) {
        const okCount = json.summaries.filter((s) => s.status === 'success').length;
        const totalUpd = json.summaries.reduce((acc, s) => acc + s.updatedCount, 0);
        setToast({
          tone: okCount === json.summaries.length ? 'ok' : 'warn',
          text: `Синхронізація завершена: ${okCount}/${json.summaries.length} адаптерів успішно, оновлено ${totalUpd} курсів.`,
        });
        router.refresh();
      } else {
        setToast({ tone: 'err', text: 'Не вдалося виконати синхронізацію.' });
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleTelegramDigest = async () => {
    setPostingDigest(true);
    setToast(null);
    try {
      const res = await fetch('/api/cron/telegram-digest', { method: 'POST' });
      const json = (await res.json().catch(() => ({}))) as {
        sent?: boolean;
        slot?: 'morning' | 'evening';
        reason?: string;
        threads?: { sent?: boolean };
      };
      if (res.ok && json.sent) {
        const slotLabel = json.slot === 'evening' ? 'Вечірній' : 'Ранковий';
        const threadsNote = json.threads?.sent ? ' + Threads' : '';
        setToast({
          tone: 'ok',
          text: `${slotLabel} дайджест курсів опубліковано в Telegram-каналі${threadsNote}.`,
        });
      } else {
        setToast({
          tone: 'warn',
          text: json.reason || 'Задайте TELEGRAM_CHANNEL_ID у Vercel для автопостингу.',
        });
      }
    } finally {
      setPostingDigest(false);
    }
  };

  const handleRateUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRate(true);
    setToast(null);
    try {
      const res = await fetch('/api/admin/rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchId: Number(selectedBranchId),
          currencyCode,
          buyRate: Number(buyRate.replace(',', '.')),
          sellRate: Number(sellRate.replace(',', '.')),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        quarantined?: boolean;
        reason?: string;
        error?: string;
      };

      if (!res.ok) {
        setToast({ tone: 'err', text: json.error || 'Помилка оновлення курсу' });
        return;
      }

      setToast(
        json.quarantined
          ? { tone: 'warn', text: `Курс відправлено в карантин: ${json.reason}` }
          : {
              tone: 'ok',
              text: `Курс відділення #${selectedBranchId} (${currencyCode}) оновлено.`,
            }
      );
      router.refresh();
    } finally {
      setSavingRate(false);
    }
  };

  const handleReportStatus = async (
    reportId: number,
    status: 'resolved' | 'dismissed'
  ) => {
    await fetch('/api/admin/reports', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportId, status }),
    });
    setToast({
      tone: 'ok',
      text: status === 'resolved' ? 'Скаргу позначено вирішеною.' : 'Скаргу відхилено.',
    });
    router.refresh();
  };

  const handleReviewAction = async (
    id: number,
    action: 'approve' | 'reject' | 'delete'
  ) => {
    setToast(null);
    const res = await fetch('/api/admin/reviews', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action }),
    });
    if (res.ok) {
      setToast({
        tone: 'ok',
        text:
          action === 'approve'
            ? 'Відгук схвалено та опубліковано.'
            : action === 'reject'
              ? 'Відгук відхилено.'
              : 'Відгук видалено.',
      });
      router.refresh();
    }
  };

  const handleQuarantineAction = async (
    rateId: number,
    action: 'approve' | 'delete'
  ) => {
    setToast(null);
    const res = await fetch('/api/admin/quarantine', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rateId, action }),
    });
    if (res.ok) {
      setToast({
        tone: 'ok',
        text:
          action === 'approve'
            ? 'Курс схвалено та повернуто в публічну видачу.'
            : 'Аномальний курс видалено з карантину.',
      });
      router.refresh();
    }
  };

  const handleBulkQuarantine = async (action: 'approve_all' | 'delete_all') => {
    setToast(null);
    const res = await fetch('/api/admin/quarantine', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      setToast({
        tone: 'ok',
        text:
          action === 'approve_all'
            ? 'Усі курси з карантину схвалено та повернуто у видачу.'
            : 'Усі записи карантину очищено.',
      });
      router.refresh();
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingBranch(true);
    setToast(null);

    try {
      const res = await fetch('/api/admin/branches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          networkId: Number(newNetworkId),
          cityId: Number(newCityId),
          districtId: newDistrictId ? Number(newDistrictId) : null,
          addressUk: newAddress,
          landmarkUk: newLandmark || null,
          lat: Number(newLat.replace(',', '.')),
          lng: Number(newLng.replace(',', '.')),
          phone: newPhone || null,
          monFriHours: newHours,
          satHours: newHours,
          sunHours: newHours,
          wholesale: newWholesale,
          newBills: true,
          generator: newGenerator,
          isVerified: newVerified,
          initialUsdBuy: newUsdBuy ? Number(newUsdBuy.replace(',', '.')) : null,
          initialUsdSell: newUsdSell ? Number(newUsdSell.replace(',', '.')) : null,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        branch?: { id: number; slug: string };
        error?: string;
      };

      if (!res.ok) {
        setToast({ tone: 'err', text: json.error || 'Помилка створення відділення' });
      } else {
        setToast({
          tone: 'ok',
          text: `Створено нове відділення #${json.branch?.id} (${newAddress}).`,
        });
        setNewAddress('');
        setNewLandmark('');
        setNewPhone('');
        setShowCreateBranch(false);
        router.refresh();
      }
    } finally {
      setCreatingBranch(false);
    }
  };

  const handleToggleBranchFlag = async (
    branchId: number,
    flags: { isVerified?: boolean; isPinned?: boolean }
  ) => {
    const res = await fetch('/api/admin/branches', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ branchId, ...flags }),
    });
    if (res.ok) {
      router.refresh();
    }
  };

  // -------------------------------------------------------------------------
  // MODERN LOGIN SCREEN
  // -------------------------------------------------------------------------
  if (!isAuthenticated || !data) {
    return (
      <div className="mx-auto my-8 max-w-md overflow-hidden rounded-[28px] border border-[#E4E2D9] bg-white shadow-xl">
        <div className="relative overflow-hidden bg-[#0E1A16] px-7 py-7 text-[#F6F5F0]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 h-44 w-44 rounded-full bg-[#C8F169]/12 blur-2xl"
          />
          <div className="relative flex items-center gap-3">
            <KursRadarLogo className="h-10 w-10 rounded-xl ring-1 ring-white/10" />
            <div>
              <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-[#C8F169]">
                Admin Console
              </span>
              <h1 className="text-xl font-extrabold tracking-tight text-white">
                КурсРадар
              </h1>
            </div>
          </div>
          <p className="relative mt-3 text-xs leading-relaxed text-[#9BA8A2]">
            Увійдіть для керування відділеннями, антифрод-карантином, B2B-партнерами та
            новинною стрічкою.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4 p-7">
          <div>
            <label className="block text-xs font-bold text-[#3F4A45]">Email</label>
            <input
              type="email"
              required
              autoComplete="username"
              placeholder="kursradar.ua@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3.5 py-2.5 text-sm text-[#0E1A16] outline-none focus:border-[#0E1A16] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#3F4A45]">Пароль</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3.5 py-2.5 text-sm text-[#0E1A16] outline-none focus:border-[#0E1A16] focus:bg-white"
            />
          </div>
          {loginError && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {loginError}
            </p>
          )}
          <button
            type="submit"
            disabled={loggingIn}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0E1A16] py-3 text-sm font-extrabold text-[#C8F169] transition hover:bg-[#13231E] disabled:opacity-60"
          >
            {loggingIn ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            Увійти в панель
          </button>
        </form>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // COMPUTED METRICS & NAVIGATION
  // -------------------------------------------------------------------------
  const newReportsCount = data.reports.filter((r) => r.status === 'new').length;
  const quarantineCount = data.quarantinedRates.length;
  const pendingReviewsCount = initialReviews.filter((r) => r.status === 'pending').length;
  const moderationCount = newReportsCount + quarantineCount + pendingReviewsCount;
  const pendingArticlesCount =
    initialArticles.filter((a) => a.status === 'pending_review').length +
    initialComments.filter((c) => c.status === 'pending').length;
  const totalLeads = data.analytics.totalRoutes + data.analytics.totalPhones;
  const maxBranchLeads = Math.max(
    1,
    ...data.analytics.byBranch.map((b) => b.totalLeads)
  );
  const lastSync = data.syncLogs[0] ?? null;

  const visibleReports = onlyNewReports
    ? data.reports.filter((r) => r.status === 'new')
    : data.reports;

  const navGroups: Array<{
    label: string;
    items: Array<{
      id: AdminSection;
      label: string;
      icon: typeof LayoutDashboard;
      badge?: number;
      badgeTone?: 'warn' | 'neutral';
    }>;
  }> = [
    {
      label: 'Операції',
      items: [
        { id: 'overview', label: 'Огляд', icon: LayoutDashboard },
        {
          id: 'moderation',
          label: 'Модерація',
          icon: ShieldAlert,
          badge: moderationCount || undefined,
          badgeTone: 'warn',
        },
        {
          id: 'branches',
          label: 'Відділення',
          icon: Building2,
          badge: data.branches.length,
          badgeTone: 'neutral',
        },
      ],
    },
    {
      label: 'Ріст і контент',
      items: [
        {
          id: 'analytics',
          label: 'Аналітика лідів',
          icon: BarChart3,
          badge: totalLeads || undefined,
          badgeTone: 'neutral',
        },
        { id: 'partners', label: 'B2B Партнери', icon: Crown },
        {
          id: 'articles',
          label: 'Новини та статті',
          icon: Newspaper,
          badge: pendingArticlesCount || undefined,
          badgeTone: 'warn',
        },
      ],
    },
  ];

  const inputCls =
    'w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3 py-2 text-xs text-[#0E1A16] outline-none transition focus:border-[#0E1A16] focus:bg-white';

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0E1A16] p-4 text-[#F6F5F0]">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between gap-2 px-2 pb-4">
          <div className="flex items-center gap-2.5">
            <KursRadarLogo className="h-8 w-8 rounded-lg ring-1 ring-white/10" />
            <div>
              <span className="block text-sm font-extrabold tracking-tight text-white">
                КурсРадар
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#C8F169]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#C8F169]" />
                {data.mode === 'postgres' ? 'Neon PostGIS' : 'Memory mode'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1 text-[#9BA8A2] hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Закрити меню"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="mt-2 space-y-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <span className="block px-3 font-mono text-[10px] font-bold uppercase tracking-widest text-[#7F8D87]">
                {group.label}
              </span>
              <div className="mt-1.5 space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-bold transition ${
                        active
                          ? 'bg-[#C8F169] text-[#0E1A16]'
                          : 'text-[#C9D2CE] hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        {item.label}
                      </span>
                      {item.badge != null && (
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                            active
                              ? 'bg-[#0E1A16]/15 text-[#0E1A16]'
                              : item.badgeTone === 'warn'
                                ? 'bg-amber-400 text-[#0E1A16]'
                                : 'bg-white/10 text-[#C9D2CE]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Admin Footer */}
      <div className="mt-6 border-t border-white/10 pt-4">
        <div className="rounded-xl bg-white/5 px-3 py-2.5">
          <span className="block font-mono text-[10px] uppercase text-[#7F8D87]">
            Адміністратор
          </span>
          <span className="mt-0.5 block truncate text-xs font-semibold text-white">
            {adminEmail}
          </span>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <Link
            href="/"
            className="flex-1 rounded-xl border border-white/12 px-3 py-2 text-center text-xs font-bold text-[#C9D2CE] transition hover:border-[#C8F169] hover:text-[#C8F169]"
          >
            На сайт ↗
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 px-3 py-2 text-xs font-bold text-rose-300 transition hover:border-rose-400/50 hover:bg-rose-500/10"
          >
            <LogOut className="h-3.5 w-3.5" />
            Вийти
          </button>
        </div>
      </div>
    </div>
  );

  const meta = SECTION_META[section];

  return (
    <div className="relative overflow-hidden rounded-[28px] border border-[#E4E2D9] bg-[#F6F5F0] shadow-xl">
      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            {SidebarContent}
          </div>
        </div>
      )}

      <div className="grid min-h-[760px] lg:grid-cols-[260px_1fr]">
        {/* Desktop Persistent Sidebar */}
        <aside className="hidden border-r border-[#1E332B] lg:block">
          {SidebarContent}
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-col">
          {/* Sticky Top Action Bar */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E2D9] bg-white px-5 py-4 sm:px-7">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] p-2 text-[#0E1A16] lg:hidden"
                aria-label="Відкрити меню"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-[#0E1A16] sm:text-xl">
                  {meta.title}
                </h1>
                <p className="text-xs text-[#5A6560]">{meta.subtitle}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTelegramDigest}
                disabled={postingDigest}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3.5 py-2.5 text-xs font-bold text-[#0E1A16] transition hover:border-[#0E1A16] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5 text-[#0F4C3A]" />
                {postingDigest ? 'Публікація...' : 'Дайджест у TG'}
              </button>
              <button
                type="button"
                onClick={handleManualSync}
                disabled={syncing}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0E1A16] px-4 py-2.5 text-xs font-extrabold text-[#C8F169] transition hover:bg-[#13231E] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Синхронізація...' : 'Синхронізувати курси'}
              </button>
            </div>
          </header>

          {/* Main Content Area */}
          <div className="flex-1 space-y-6 p-5 sm:p-7">
            {toast && (
              <div
                className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
                  toast.tone === 'ok'
                    ? 'border-[#0F4C3A]/20 bg-[#0F4C3A]/8 text-[#0F4C3A]'
                    : toast.tone === 'warn'
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-rose-300 bg-rose-50 text-rose-700'
                }`}
              >
                <span>{toast.text}</span>
                <button
                  type="button"
                  onClick={() => setToast(null)}
                  className="cursor-pointer opacity-60 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* ==================== SECTION: OVERVIEW ==================== */}
            {section === 'overview' && (
              <div className="space-y-6">
                {/* KPI Strip */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-[#E4E2D9] bg-white p-5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
                        Відділення в базі
                      </span>
                      <Building2 className="h-4 w-4 text-[#0F4C3A]" />
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#0E1A16]">
                      {data.branches.length}
                    </p>
                    <p className="mt-1 text-xs text-[#5A6560]">
                      у {data.cities.length} містах • {data.networks.length} мереж НФУ
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E4E2D9] bg-white p-5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
                        Цільові ліди ({data.analytics.days} дн.)
                      </span>
                      <BarChart3 className="h-4 w-4 text-[#0F4C3A]" />
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#0F4C3A]">
                      {totalLeads}
                    </p>
                    <p className="mt-1 text-xs text-[#5A6560]">
                      {data.analytics.totalRoutes} маршрутів • {data.analytics.totalPhones} дзвінків
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSection('moderation')}
                    className="cursor-pointer rounded-2xl border border-[#E4E2D9] bg-white p-5 text-left transition hover:border-[#0E1A16]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5A6560]">
                        Черга модерації
                      </span>
                      <ShieldAlert
                        className={`h-4 w-4 ${
                          moderationCount > 0 ? 'text-amber-600' : 'text-[#0F4C3A]'
                        }`}
                      />
                    </div>
                    <p
                      className={`mt-2 font-mono text-3xl font-extrabold tabular-nums ${
                        moderationCount > 0 ? 'text-amber-600' : 'text-[#0E1A16]'
                      }`}
                    >
                      {moderationCount}
                    </p>
                    <p className="mt-1 text-xs text-[#5A6560]">
                      {quarantineCount} у карантині • {newReportsCount} нових скарг
                    </p>
                  </button>

                  <div className="rounded-2xl border border-[#1E332B] bg-[#0E1A16] p-5 text-[#F6F5F0]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#C8F169]">
                        Статус синхронізації
                      </span>
                      <Activity className="h-4 w-4 text-[#C8F169]" />
                    </div>
                    <p className="mt-2 font-mono text-xl font-extrabold text-white">
                      {lastSync ? lastSync.adapterKey : 'Немає логів'}
                    </p>
                    <p className="mt-1 truncate text-xs text-[#9BA8A2]">
                      {lastSync ? `${lastSync.status} • ${lastSync.message}` : 'Запустіть Cron'}
                    </p>
                  </div>
                </div>

                {/* Bento Grid: Quick Rate Update + Cron Logs */}
                <div className="grid gap-6 xl:grid-cols-12">
                  <div className="rounded-2xl border border-[#E4E2D9] bg-white p-6 xl:col-span-5">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="h-4 w-4 text-[#0F4C3A]" />
                      <h2 className="text-base font-extrabold text-[#0E1A16]">
                        Швидке оновлення курсу
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-[#5A6560]">
                      Антифрод активний: відхилення &gt; ±4% (USD/EUR) або ±6% автоматично
                      потрапляє в карантин.
                    </p>

                    <form onSubmit={handleRateUpdate} className="mt-4 space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-[#5A6560]">
                          Відділення
                        </label>
                        <select
                          value={selectedBranchId}
                          onChange={(e) => setSelectedBranchId(Number(e.target.value))}
                          className={`${inputCls} mt-1`}
                        >
                          {data.branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              #{b.id} [{b.cityNameUk}] {b.networkName} — {b.addressUk}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-[#5A6560]">
                            Валюта
                          </label>
                          <select
                            value={currencyCode}
                            onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
                            className={`${inputCls} mt-1 font-mono font-bold`}
                          >
                            <option value="USD">USD</option>
                            <option value="EUR">EUR</option>
                            <option value="PLN">PLN</option>
                            <option value="GBP">GBP</option>
                            <option value="CHF">CHF</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#5A6560]">
                            Купівля
                          </label>
                          <input
                            type="text"
                            value={buyRate}
                            onChange={(e) => setBuyRate(e.target.value)}
                            className={`${inputCls} mt-1 font-mono font-bold`}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#5A6560]">
                            Продаж
                          </label>
                          <input
                            type="text"
                            value={sellRate}
                            onChange={(e) => setSellRate(e.target.value)}
                            className={`${inputCls} mt-1 font-mono font-bold`}
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={savingRate}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0E1A16] py-2.5 text-xs font-extrabold text-[#C8F169] transition hover:bg-[#13231E] disabled:opacity-60"
                      >
                        {savingRate && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Зберегти курс
                      </button>
                    </form>
                  </div>

                  {/* Cron Sync Logs */}
                  <div className="rounded-2xl border border-[#E4E2D9] bg-white p-6 xl:col-span-7">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Database className="h-4 w-4 text-[#0F4C3A]" />
                        <h2 className="text-base font-extrabold text-[#0E1A16]">
                          Останні запуски адаптерів (Cron)
                        </h2>
                      </div>
                      <span className="font-mono text-[11px] text-[#5A6560]">
                        {data.syncLogs.length} записів
                      </span>
                    </div>

                    <div className="mt-4 max-h-72 divide-y divide-[#EFECE3] overflow-y-auto pr-1 text-xs">
                      {data.syncLogs.map((log) => (
                        <div
                          key={log.id}
                          className="flex items-center justify-between gap-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-[#0E1A16]">
                              {log.adapterKey}
                            </span>
                            <p className="truncate text-[#5A6560]">{log.message}</p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                              log.status === 'success'
                                ? 'bg-[#0F4C3A]/10 text-[#0F4C3A]'
                                : 'bg-rose-500/12 text-rose-700'
                            }`}
                          >
                            {log.status} • {log.updatedCount}
                            {log.quarantinedCount > 0 ? ` / ⚠ ${log.quarantinedCount}` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SECTION: MODERATION ==================== */}
            {section === 'moderation' && (
              <div className="space-y-6">
                {/* Quarantine */}
                <div className="rounded-2xl border border-[#E4E2D9] bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-amber-500" />
                      <h2 className="text-base font-extrabold text-[#0E1A16]">
                        Карантин аномальних курсів ({quarantineCount})
                      </h2>
                    </div>
                    {quarantineCount > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleBulkQuarantine('approve_all')}
                          className="cursor-pointer rounded-lg bg-[#0F4C3A] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#0E1A16]"
                        >
                          Схвалити всі ({quarantineCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBulkQuarantine('delete_all')}
                          className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                        >
                          Очистити все
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#5A6560]">
                    Курси з аномальним відхиленням від медіани ринку приховані від користувачів
                    до вашого схвалення.
                  </p>

                  <div className="mt-4 divide-y divide-[#EFECE3]">
                    {data.quarantinedRates.length === 0 ? (
                      <p className="rounded-xl bg-[#F6F5F0] py-6 text-center text-xs font-medium text-[#5A6560]">
                        Карантин порожній — усі котирування в межах норми.
                      </p>
                    ) : (
                      data.quarantinedRates.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-extrabold text-[#0E1A16]">
                                {item.branchTitle}
                              </span>
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono font-bold text-amber-900">
                                {item.currencyCode}
                              </span>
                              <span className="font-mono text-[#5A6560]">({item.source})</span>
                            </div>
                            <p className="mt-1 font-mono text-sm font-extrabold text-[#0E1A16]">
                              Купівля: {formatRate(item.buyRate)} ₴ / Продаж:{' '}
                              {formatRate(item.sellRate)} ₴
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleQuarantineAction(item.id, 'approve')}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0E1A16] px-3 py-1.5 font-bold text-[#C8F169] hover:bg-[#13231E]"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Схвалити
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuarantineAction(item.id, 'delete')}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-rose-50 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Видалити
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* User Reports */}
                <div className="rounded-2xl border border-[#E4E2D9] bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-5 w-5 text-rose-600" />
                      <h2 className="text-base font-extrabold text-[#0E1A16]">
                        Скарги користувачів ({newReportsCount} нових)
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => setOnlyNewReports((v) => !v)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${
                        onlyNewReports
                          ? 'bg-[#0E1A16] text-[#C8F169]'
                          : 'border border-[#E4E2D9] bg-[#F6F5F0] text-[#3F4A45]'
                      }`}
                    >
                      {onlyNewReports ? 'Показати всі' : 'Тільки нові'}
                    </button>
                  </div>

                  <div className="mt-4 divide-y divide-[#EFECE3]">
                    {visibleReports.length === 0 ? (
                      <p className="rounded-xl bg-[#F6F5F0] py-6 text-center text-xs font-medium text-[#5A6560]">
                        Немає скарг за обраним фільтром.
                      </p>
                    ) : (
                      visibleReports.map((rep) => (
                        <div
                          key={rep.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-[#0E1A16]">
                                {rep.branchTitle}
                              </span>
                              <span className="rounded bg-[#F6F5F0] px-1.5 py-0.5 font-mono font-bold">
                                {rep.currencyCode}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 font-bold ${
                                  rep.status === 'new'
                                    ? 'bg-rose-500/12 text-rose-700'
                                    : 'bg-[#0F4C3A]/10 text-[#0F4C3A]'
                                }`}
                              >
                                {rep.status}
                              </span>
                            </div>
                            <p className="mt-1 text-[#5A6560]">
                              Тип: <strong className="text-[#0E1A16]">{rep.reportType}</strong>
                              {rep.comment ? ` — ${rep.comment}` : ''}
                            </p>
                          </div>

                          {rep.status === 'new' && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleReportStatus(rep.id, 'resolved')}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0F4C3A]/10 px-3 py-1.5 font-bold text-[#0F4C3A] hover:bg-[#0F4C3A]/18"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Вирішено
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReportStatus(rep.id, 'dismissed')}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#EFECE3] px-3 py-1.5 font-bold text-[#3F4A45] hover:bg-[#E4E2D9]"
                              >
                                <X className="h-3.5 w-3.5" />
                                Відхилити
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
                {/* Branch Reviews Moderation */}
                <div className="rounded-2xl border border-[#E4E2D9] bg-white p-6">
                  <div className="flex items-center gap-2">
                    <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                    <h2 className="text-base font-extrabold text-[#0E1A16]">
                      Відгуки про обмінники ({pendingReviewsCount} на модерації /{' '}
                      {initialReviews.length} усього)
                    </h2>
                  </div>

                  <div className="mt-4 divide-y divide-[#EFECE3]">
                    {initialReviews.length === 0 ? (
                      <p className="rounded-xl bg-[#F6F5F0] py-6 text-center text-xs font-medium text-[#5A6560]">
                        Відгуків ще немає.
                      </p>
                    ) : (
                      initialReviews.map((rev) => (
                        <div
                          key={rev.id}
                          className="flex flex-wrap items-start justify-between gap-3 py-3 text-xs"
                        >
                          <div className="max-w-2xl">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-2 py-0.5 font-bold ${
                                  rev.status === 'pending'
                                    ? 'bg-amber-500/15 text-amber-800'
                                    : rev.status === 'approved'
                                      ? 'bg-[#0F4C3A]/12 text-[#0F4C3A]'
                                      : 'bg-rose-500/12 text-rose-700'
                                }`}
                              >
                                {rev.status === 'pending'
                                  ? 'На модерації'
                                  : rev.status === 'approved'
                                    ? 'Схвалено'
                                    : 'Відхилено'}
                              </span>
                              <strong className="text-[#0E1A16]">{rev.authorName}</strong>
                              <span className="font-mono font-bold text-amber-600">
                                ★ {rev.rating}/5
                              </span>
                              <span className="text-[#5A6560]">
                                {rev.branchName} ({rev.cityNameUk}, {rev.branchAddress})
                              </span>
                            </div>
                            <p className="mt-1 text-sm text-[#24302B]">{rev.comment}</p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {rev.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => handleReviewAction(rev.id, 'approve')}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0E1A16] px-3 py-1.5 font-bold text-[#C8F169] hover:bg-[#13231E]"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Схвалити
                              </button>
                            )}
                            {rev.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => handleReviewAction(rev.id, 'reject')}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-rose-50 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
                              >
                                <X className="h-3.5 w-3.5" />
                                Відхилити
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleReviewAction(rev.id, 'delete')}
                              aria-label="Видалити відгук"
                              className="cursor-pointer rounded-lg p-1.5 text-[#5A6560] hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SECTION: BRANCHES ==================== */}
            {section === 'branches' && (
              <div className="space-y-5">
                {/* Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E2D9] bg-white p-4">
                  <div className="flex flex-1 flex-wrap items-center gap-2.5">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7F8D87]" />
                      <input
                        type="text"
                        value={branchSearch}
                        onChange={(e) => setBranchSearch(e.target.value)}
                        placeholder="Пошук за адресою, мережею або ID..."
                        className="w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] py-2 pr-3 pl-9 text-xs text-[#0E1A16] outline-none focus:border-[#0E1A16] focus:bg-white"
                      />
                    </div>
                    <select
                      value={branchCityFilter}
                      onChange={(e) => setBranchCityFilter(e.target.value)}
                      className="rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3 py-2 text-xs font-bold text-[#0E1A16] outline-none focus:border-[#0E1A16]"
                    >
                      <option value="all">Усі міста ({data.cities.length})</option>
                      {data.cities.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.nameUk} ({c.branchCount})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowCreateBranch((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0E1A16] px-4 py-2 text-xs font-extrabold text-[#C8F169] transition hover:bg-[#13231E]"
                  >
                    {showCreateBranch ? (
                      <X className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    {showCreateBranch ? 'Сховати форму' : 'Додати відділення'}
                  </button>
                </div>

                {/* Collapsible Create Branch Form */}
                {showCreateBranch && (
                  <form
                    onSubmit={handleCreateBranch}
                    className="space-y-4 rounded-2xl border border-[#1E332B]/20 bg-white p-6 shadow-sm"
                  >
                    <h2 className="text-base font-extrabold text-[#0E1A16]">
                      Нове відділення в каталозі
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-[11px] font-bold text-[#5A6560]">
                          Місто
                        </label>
                        <select
                          value={newCityId}
                          onChange={(e) => handleCityChange(Number(e.target.value))}
                          className={`${inputCls} mt-1`}
                        >
                          {data.cities.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nameUk}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#5A6560]">
                          Район / метро
                        </label>
                        <select
                          value={newDistrictId}
                          onChange={(e) => setNewDistrictId(e.target.value)}
                          className={`${inputCls} mt-1`}
                        >
                          <option value="">Без привʼязки</option>
                          {cityDistricts.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.nameUk}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#5A6560]">
                          Мережа (НФУ)
                        </label>
                        <select
                          value={newNetworkId}
                          onChange={(e) => setNewNetworkId(Number(e.target.value))}
                          className={`${inputCls} mt-1`}
                        >
                          {data.networks.map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-bold text-[#5A6560]">
                          Адреса *
                        </label>
                        <input
                          type="text"
                          required
                          value={newAddress}
                          onChange={(e) => setNewAddress(e.target.value)}
                          placeholder="вул. Соборності, 27"
                          className={`${inputCls} mt-1`}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#5A6560]">
                          Орієнтир
                        </label>
                        <input
                          type="text"
                          value={newLandmark}
                          onChange={(e) => setNewLandmark(e.target.value)}
                          placeholder="Поруч із метро / ТРЦ"
                          className={`${inputCls} mt-1`}
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-4">
                      <div>
                        <label className="block text-[11px] font-bold text-[#5A6560]">
                          Широта (Lat) *
                        </label>
                        <input
                          type="text"
                          required
                          value={newLat}
                          onChange={(e) => setNewLat(e.target.value)}
                          className={`${inputCls} mt-1 font-mono`}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#5A6560]">
                          Довгота (Lng) *
                        </label>
                        <input
                          type="text"
                          required
                          value={newLng}
                          onChange={(e) => setNewLng(e.target.value)}
                          className={`${inputCls} mt-1 font-mono`}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#5A6560]">
                          Телефон
                        </label>
                        <input
                          type="text"
                          value={newPhone}
                          onChange={(e) => setNewPhone(e.target.value)}
                          placeholder="+38 (067) 000-00-00"
                          className={`${inputCls} mt-1`}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#5A6560]">
                          Графік роботи
                        </label>
                        <input
                          type="text"
                          value={newHours}
                          onChange={(e) => setNewHours(e.target.value)}
                          className={`${inputCls} mt-1 font-mono`}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#3F4A45]">
                        <div className="w-28">
                          <label className="block text-[10px] font-bold text-[#5A6560]">
                            USD купівля
                          </label>
                          <input
                            type="text"
                            value={newUsdBuy}
                            onChange={(e) => setNewUsdBuy(e.target.value)}
                            className={`${inputCls} mt-1 font-mono`}
                          />
                        </div>
                        <div className="w-28">
                          <label className="block text-[10px] font-bold text-[#5A6560]">
                            USD продаж
                          </label>
                          <input
                            type="text"
                            value={newUsdSell}
                            onChange={(e) => setNewUsdSell(e.target.value)}
                            className={`${inputCls} mt-1 font-mono`}
                          />
                        </div>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={newVerified}
                            onChange={(e) => setNewVerified(e.target.checked)}
                            className="accent-[#0E1A16]"
                          />
                          Верифіковано
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={newWholesale}
                            onChange={(e) => setNewWholesale(e.target.checked)}
                            className="accent-[#0E1A16]"
                          />
                          Є опт
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={newGenerator}
                            onChange={(e) => setNewGenerator(e.target.checked)}
                            className="accent-[#0E1A16]"
                          />
                          Генератор
                        </label>
                      </div>

                      <button
                        type="submit"
                        disabled={creatingBranch}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0E1A16] px-5 py-2.5 text-xs font-extrabold text-[#C8F169] hover:bg-[#13231E] disabled:opacity-60"
                      >
                        {creatingBranch && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Зберегти відділення
                      </button>
                    </div>
                  </form>
                )}

                {/* Branches Data Table */}
                <div className="overflow-hidden rounded-2xl border border-[#E4E2D9] bg-white">
                  <div className="flex items-center justify-between border-b border-[#EFECE3] px-5 py-3 text-xs text-[#5A6560]">
                    <span>
                      Показано <strong className="text-[#0E1A16]">{filteredBranches.length}</strong>{' '}
                      з {data.branches.length} відділень
                    </span>
                  </div>

                  <div className="max-h-[560px] overflow-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-[#F6F5F0] font-mono text-[10px] uppercase tracking-wider text-[#5A6560]">
                        <tr>
                          <th className="px-5 py-3">Відділення</th>
                          <th className="px-4 py-3">Місто</th>
                          <th className="px-4 py-3 text-right">USD (куп / прод)</th>
                          <th className="px-5 py-3 text-right">Статуси</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE3]">
                        {filteredBranches.map((b) => {
                          const usd = b.rates.find(
                            (r) => r.currencyCode === 'USD' && !r.isQuarantined
                          );
                          return (
                            <tr key={b.id} className="transition hover:bg-[#F6F5F0]/60">
                              <td className="px-5 py-3">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-[11px] text-[#7F8D87]">
                                    #{b.id}
                                  </span>
                                  <Link
                                    href={`/${b.citySlug}/branch/${b.slug}`}
                                    target="_blank"
                                    className="inline-flex items-center gap-1 font-bold text-[#0E1A16] hover:text-[#0F4C3A]"
                                  >
                                    {b.networkName}
                                    <ArrowUpRight className="h-3 w-3 opacity-50" />
                                  </Link>
                                </div>
                                <p className="mt-0.5 text-[#5A6560]">{b.addressUk}</p>
                              </td>
                              <td className="px-4 py-3">
                                <span className="rounded-full bg-[#EFECE3] px-2.5 py-0.5 font-semibold text-[#0E1A16]">
                                  {b.cityNameUk}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#0F4C3A]">
                                {usd
                                  ? `${formatRate(usd.buyRate)} / ${formatRate(usd.sellRate)}`
                                  : '—'}
                              </td>
                              <td className="px-5 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleBranchFlag(b.id, {
                                        isVerified: !b.isVerified,
                                      })
                                    }
                                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition ${
                                      b.isVerified
                                        ? 'bg-[#0F4C3A]/12 text-[#0F4C3A]'
                                        : 'bg-[#F6F5F0] text-[#7F8D87] hover:text-[#0E1A16]'
                                    }`}
                                  >
                                    <BadgeCheck className="h-3.5 w-3.5" />
                                    {b.isVerified ? 'Verif' : 'Ні'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleBranchFlag(b.id, { isPinned: !b.isPinned })
                                    }
                                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition ${
                                      b.isPinned
                                        ? 'bg-[#0E1A16] text-[#C8F169]'
                                        : 'bg-[#F6F5F0] text-[#7F8D87] hover:text-[#0E1A16]'
                                    }`}
                                  >
                                    <Pin className="h-3.5 w-3.5" />
                                    {b.isPinned ? 'TOP' : 'Pin'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SECTION: ANALYTICS ==================== */}
            {section === 'analytics' && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-[#E4E2D9] bg-white p-5">
                    <span className="font-mono text-[10px] font-bold uppercase text-[#5A6560]">
                      Маршрути ({data.analytics.days} дн.)
                    </span>
                    <p className="mt-1.5 font-mono text-3xl font-extrabold tabular-nums text-[#0F4C3A]">
                      {data.analytics.totalRoutes}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E4E2D9] bg-white p-5">
                    <span className="font-mono text-[10px] font-bold uppercase text-[#5A6560]">
                      Кліки по телефону
                    </span>
                    <p className="mt-1.5 font-mono text-3xl font-extrabold tabular-nums text-[#0E1A16]">
                      {data.analytics.totalPhones}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E4E2D9] bg-white p-5">
                    <span className="font-mono text-[10px] font-bold uppercase text-[#5A6560]">
                      Перегляди карток
                    </span>
                    <p className="mt-1.5 font-mono text-3xl font-extrabold tabular-nums text-[#0E1A16]">
                      {data.analytics.totalViews}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#1E332B] bg-[#0E1A16] p-5 text-[#F6F5F0]">
                    <span className="font-mono text-[10px] font-bold uppercase text-[#C8F169]">
                      Усього цільових лідів
                    </span>
                    <p className="mt-1.5 font-mono text-3xl font-extrabold tabular-nums text-[#C8F169]">
                      {totalLeads}
                    </p>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-[#E4E2D9] bg-white">
                  <div className="border-b border-[#EFECE3] px-5 py-4">
                    <h2 className="text-base font-extrabold text-[#0E1A16]">
                      Ліди по відділеннях (за {data.analytics.days} днів)
                    </h2>
                  </div>

                  {data.analytics.byBranch.length === 0 ? (
                    <p className="p-8 text-center text-xs text-[#5A6560]">
                      Подій поки немає. Після перших переходів «Маршрут» або кліків по телефону
                      тут з’явиться статистика.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F6F5F0] font-mono text-[10px] uppercase tracking-wider text-[#5A6560]">
                          <tr>
                            <th className="px-5 py-3">Відділення</th>
                            <th className="px-4 py-3">Місто</th>
                            <th className="px-4 py-3 text-right">Маршрути</th>
                            <th className="px-4 py-3 text-right">Телефони</th>
                            <th className="px-4 py-3 text-right">Перегляди</th>
                            <th className="px-5 py-3 text-right">Ліди</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFECE3]">
                          {data.analytics.byBranch.map((row) => {
                            const pct = Math.round((row.totalLeads / maxBranchLeads) * 100);
                            return (
                              <tr key={row.branchId} className="hover:bg-[#F6F5F0]/60">
                                <td className="px-5 py-3 font-bold text-[#0E1A16]">
                                  #{row.branchId} {row.branchTitle}
                                  <div className="mt-1.5 h-1.5 w-32 overflow-hidden rounded-full bg-[#EFECE3]">
                                    <div
                                      className="h-full rounded-full bg-[#0F4C3A]"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </td>
                                <td className="px-4 py-3 font-mono uppercase text-[#5A6560]">
                                  {row.citySlug}
                                </td>
                                <td className="px-4 py-3 text-right font-mono font-bold text-[#0F4C3A]">
                                  {row.openRouteCount}
                                </td>
                                <td className="px-4 py-3 text-right font-mono font-bold text-[#0E1A16]">
                                  {row.revealPhoneCount}
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-[#5A6560]">
                                  {row.viewBranchCount}
                                </td>
                                <td className="px-5 py-3 text-right font-mono text-sm font-extrabold text-[#0E1A16]">
                                  {row.totalLeads}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== SECTION: PARTNERS ==================== */}
            {section === 'partners' && (
              <AdminPartnersPanel
                networks={data.networks.map((n) => ({ slug: n.slug, name: n.name }))}
              />
            )}

            {/* ==================== SECTION: ARTICLES ==================== */}
            {section === 'articles' && (
              <AdminArticlesPanel
                initialArticles={initialArticles}
                initialComments={initialComments}
                cities={data.cities.map((c) => ({ slug: c.slug, nameUk: c.nameUk }))}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
