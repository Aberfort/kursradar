'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  Building2,
  Check,
  Database,
  LogOut,
  Pin,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';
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

interface AdminClientProps {
  isAuthenticated: boolean;
  adminEmail?: string;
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

type AdminTab = 'overview' | 'quarantine' | 'branches' | 'analytics';

export function AdminClient({
  isAuthenticated,
  adminEmail,
  data,
}: AdminClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [email, setEmail] = useState('admin@kursradar.com.ua');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Quick manual rate update form state
  const [selectedBranchId, setSelectedBranchId] = useState<number>(
    data?.branches[0]?.id ?? 1
  );
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>('USD');
  const [buyRate, setBuyRate] = useState('45.25');
  const [sellRate, setSellRate] = useState('45.65');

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

  const selectedCityObj = useMemo(
    () => data?.cities.find((c) => c.id === newCityId) ?? null,
    [data?.cities, newCityId]
  );

  const cityDistricts = useMemo(() => {
    if (!data || !selectedCityObj) return [];
    return data.districts.filter((d) => d.citySlug === selectedCityObj.slug);
  }, [data, selectedCityObj]);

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
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      setLoginError(json.error || 'Помилка входу');
      return;
    }

    router.refresh();
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.refresh();
  };

  const handleManualSync = async () => {
    setSyncing(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/cron/sync-rates', { method: 'POST' });
      const json = (await res.json()) as {
        ok?: boolean;
        summaries?: Array<{ adapterKey: string; status: string; message: string }>;
      };
      if (res.ok && json.summaries) {
        setStatusMessage(
          json.summaries
            .map((s) => `${s.adapterKey}: ${s.status} (${s.message})`)
            .join(' | ')
        );
        router.refresh();
      } else {
        setStatusMessage('Помилка запуску синхронізації');
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleRateUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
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
    const json = (await res.json()) as {
      ok?: boolean;
      quarantined?: boolean;
      reason?: string;
      error?: string;
    };

    if (!res.ok) {
      setStatusMessage(`❌ ${json.error || 'Помилка оновлення'}`);
      return;
    }

    setStatusMessage(
      json.quarantined
        ? `⚠️ Курс відправлено в карантин: ${json.reason}`
        : `✅ Курс відділення #${selectedBranchId} (${currencyCode}) успішно оновлено`
    );
    router.refresh();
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
    router.refresh();
  };

  const handleQuarantineAction = async (
    rateId: number,
    action: 'approve' | 'delete'
  ) => {
    setStatusMessage(null);
    const res = await fetch('/api/admin/quarantine', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rateId, action }),
    });
    if (res.ok) {
      setStatusMessage(
        action === 'approve'
          ? '✅ Курс схвалено та повернуто в публічну видачу'
          : '🗑️ Аномальний курс видалено'
      );
      router.refresh();
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingBranch(true);
    setStatusMessage(null);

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
      const json = (await res.json()) as {
        ok?: boolean;
        branch?: { id: number; slug: string };
        error?: string;
      };

      if (!res.ok) {
        setStatusMessage(`❌ ${json.error || 'Помилка створення відділення'}`);
      } else {
        setStatusMessage(
          `✅ Створено нове відділення #${json.branch?.id} (${newAddress})`
        );
        setNewAddress('');
        setNewLandmark('');
        setNewPhone('');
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

  if (!isAuthenticated || !data) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Вхід в адмінку КурсРадар</h1>
        <p className="mt-1 text-xs text-slate-500">
          Для локальної розробки за замовчуванням: <code>admin@kursradar.com.ua</code> /{' '}
          <code>admin123</code> (змініть у <code>.env.local</code>).
        </p>

        <form onSubmit={handleLogin} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Пароль</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          {loginError && <p className="text-xs font-medium text-rose-600">{loginError}</p>}
          <button
            type="submit"
            className="w-full cursor-pointer rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Увійти
          </button>
        </form>
      </div>
    );
  }

  const newReportsCount = data.reports.filter((r) => r.status === 'new').length;
  const quarantineCount = data.quarantinedRates.length;

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Панель адміністратора</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Ви увійшли як {adminEmail}</span>
            <span>•</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                data.mode === 'postgres'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              <Database className="h-3 w-3" />
              {data.mode === 'postgres'
                ? 'Neon/Supabase PostgreSQL + PostGIS'
                : 'Локальний режим (Seed в памʼяті — задайте DATABASE_URL)'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleManualSync}
            disabled={syncing}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Синхронізація...' : 'Оновити всі курси зараз'}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Вийти
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'overview'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          Огляд і скарги
          {newReportsCount > 0 && (
            <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">
              {newReportsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('quarantine')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'quarantine'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
          Карантин курсів
          {quarantineCount > 0 && (
            <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] text-white">
              {quarantineCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('branches')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'branches'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          Відділення ({data.branches.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'analytics'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5 text-emerald-600" />
          Аналітика лідів ({data.analytics.totalRoutes + data.analytics.totalPhones})
        </button>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          {statusMessage}
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <>
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Quick Rate Update */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
              <h2 className="text-base font-bold text-slate-900">
                Швидке оновлення курсу (з антифродом)
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Відхилення більше ±4% (USD/EUR) або ±6% (PLN/GBP/CHF) потрапляє в карантин.
              </p>

              <form onSubmit={handleRateUpdate} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600">Відділення</label>
                  <select
                    value={selectedBranchId}
                    onChange={(e) => setSelectedBranchId(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    {data.branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        #{b.id} [{b.cityNameUk}] {b.networkName} — {b.addressUk}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600">Валюта</label>
                    <select
                      value={currencyCode}
                      onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                    >
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="PLN">PLN</option>
                      <option value="GBP">GBP</option>
                      <option value="CHF">CHF</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">Купівля</label>
                    <input
                      type="text"
                      value={buyRate}
                      onChange={(e) => setBuyRate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">Продаж</label>
                    <input
                      type="text"
                      value={sellRate}
                      onChange={(e) => setSellRate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full cursor-pointer rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Зберегти курс
                </button>
              </form>
            </div>

            {/* Reports Moderation */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Скарги користувачів ({newReportsCount} нових)
                </h2>
              </div>

              <div className="mt-4 divide-y divide-slate-100">
                {data.reports.length === 0 ? (
                  <p className="text-xs text-slate-500">Скарг поки немає.</p>
                ) : (
                  data.reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {rep.branchTitle}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium">
                            {rep.currencyCode}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-medium ${
                              rep.status === 'new'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {rep.status}
                          </span>
                        </div>
                        <p className="mt-0.5 text-slate-600">
                          Тип: <strong>{rep.reportType}</strong>
                          {rep.comment ? ` — ${rep.comment}` : ''}
                        </p>
                      </div>

                      {rep.status === 'new' && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleReportStatus(rep.id, 'resolved')}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Вирішено
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReportStatus(rep.id, 'dismissed')}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-200"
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
          </div>

          {/* Sync Logs */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              Журнал синхронізації (Cron / Адаптери)
            </h2>
            <div className="mt-3 divide-y divide-slate-100 text-xs">
              {data.syncLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-semibold text-slate-900">{log.adapterKey}</span>
                    <p className="text-slate-500">{log.message}</p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`rounded-full px-2 py-0.5 font-medium ${
                        log.status === 'success'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {log.status} ({log.updatedCount}
                      {log.quarantinedCount > 0 ? `, карантин: ${log.quarantinedCount}` : ''})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* TAB 2: QUARANTINE */}
      {activeTab === 'quarantine' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            <h2 className="text-base font-bold text-slate-900">
              Курси на карантині ({quarantineCount})
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Сюди потрапляють курси, які занадто сильно відхиляються від медіани ринку.
            Вони приховані від користувачів до вашого підтвердження.
          </p>

          <div className="mt-4 divide-y divide-slate-100">
            {data.quarantinedRates.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Карантин порожній — усі курси в межах ринкової норми.
              </p>
            ) : (
              data.quarantinedRates.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{item.branchTitle}</span>
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900">
                        {item.currencyCode}
                      </span>
                      <span className="text-slate-400">({item.source})</span>
                    </div>
                    <p className="mt-1 font-mono text-sm font-bold text-slate-800">
                      Купівля: {formatRate(item.buyRate)} ₴ / Продаж: {formatRate(item.sellRate)} ₴
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleQuarantineAction(item.id, 'approve')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Схвалити
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuarantineAction(item.id, 'delete')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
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
      )}

      {/* TAB 3: BRANCHES CRUD */}
      {activeTab === 'branches' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Add Branch Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">Додати нове відділення</h2>
            </div>

            <form onSubmit={handleCreateBranch} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-600">Місто</label>
                  <select
                    value={newCityId}
                    onChange={(e) => handleCityChange(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2"
                  >
                    {data.cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameUk}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600">Район / метро</label>
                  <select
                    value={newDistrictId}
                    onChange={(e) => setNewDistrictId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2"
                  >
                    <option value="">Без привʼязки</option>
                    {cityDistricts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nameUk}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-600">Мережа (НФУ)</label>
                <select
                  value={newNetworkId}
                  onChange={(e) => setNewNetworkId(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2"
                >
                  {data.networks.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name} {n.nbuLicense ? `(${n.nbuLicense})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-600">Адреса *</label>
                <input
                  type="text"
                  required
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  placeholder="вул. Соборності, 27"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-600">Орієнтир</label>
                <input
                  type="text"
                  value={newLandmark}
                  onChange={(e) => setNewLandmark(e.target.value)}
                  placeholder="2 хв від метро / поруч із ТРЦ"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-600">Широта (Lat) *</label>
                  <input
                    type="text"
                    required
                    value={newLat}
                    onChange={(e) => setNewLat(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600">Довгота (Lng) *</label>
                  <input
                    type="text"
                    required
                    value={newLng}
                    onChange={(e) => setNewLng(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-600">Телефон</label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+38 (067) 000-00-00"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600">Графік роботи</label>
                  <input
                    type="text"
                    value={newHours}
                    onChange={(e) => setNewHours(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-600">Стартовий USD купівля</label>
                  <input
                    type="text"
                    value={newUsdBuy}
                    onChange={(e) => setNewUsdBuy(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600">Стартовий USD продаж</label>
                  <input
                    type="text"
                    value={newUsdSell}
                    onChange={(e) => setNewUsdSell(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newVerified}
                    onChange={(e) => setNewVerified(e.target.checked)}
                  />
                  Верифіковано
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newWholesale}
                    onChange={(e) => setNewWholesale(e.target.checked)}
                  />
                  Є опт
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newGenerator}
                    onChange={(e) => setNewGenerator(e.target.checked)}
                  />
                  Генератор
                </label>
              </div>

              <button
                type="submit"
                disabled={creatingBranch}
                className="w-full cursor-pointer rounded-xl bg-emerald-600 py-2.5 font-semibold text-white hover:bg-emerald-700"
              >
                {creatingBranch ? 'Збереження...' : 'Додати відділення в БД'}
              </button>
            </form>
          </div>

          {/* Branches Table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
            <h2 className="text-base font-bold text-slate-900">
              Усі відділення в базі ({data.branches.length})
            </h2>
            <div className="mt-3 max-h-[540px] divide-y divide-slate-100 overflow-y-auto text-xs">
              {data.branches.map((b) => {
                const usd = b.rates.find((r) => r.currencyCode === 'USD' && !r.isQuarantined);
                return (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900">
                          #{b.id} {b.networkName}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {b.cityNameUk}
                        </span>
                      </div>
                      <p className="text-slate-600">{b.addressUk}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-emerald-700">
                        {usd ? `${formatRate(usd.buyRate)}/${formatRate(usd.sellRate)}` : '—'}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          handleToggleBranchFlag(b.id, { isVerified: !b.isVerified })
                        }
                        title="Перемкнути верифікацію"
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-medium ${
                          b.isVerified
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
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
                        title="Закріпити в ТОП (PRO)"
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-medium ${
                          b.isPinned
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                        {b.isPinned ? 'TOP' : 'Pin'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-medium text-slate-500">
                Побудовано маршрутів ({data.analytics.days} дн.)
              </span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                {data.analytics.totalRoutes}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-medium text-slate-500">
                Кліків по телефону ({data.analytics.days} дн.)
              </span>
              <p className="mt-1 text-2xl font-extrabold text-blue-700">
                {data.analytics.totalPhones}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-medium text-slate-500">
                Переглядів карток ({data.analytics.days} дн.)
              </span>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {data.analytics.totalViews}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-sm">
              <span className="text-xs font-medium text-emerald-800">
                Цільових лідів (Маршрут + Телефон)
              </span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                {data.analytics.totalRoutes + data.analytics.totalPhones}
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Переходи та ліди по відділеннях (за останні {data.analytics.days} днів)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Статистика для B2B-переговорів із мережами обмінників: скільки клієнтів
                побудували маршрут або зателефонували через КурсРадар.
              </p>
            </div>

            {data.analytics.byBranch.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">
                Подій поки немає. Натисніть «Маршрут», телефон або «Детальніше» на сайті, щоб
                побачити тут першу статистику.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Відділення</th>
                      <th className="px-5 py-3">Місто</th>
                      <th className="px-5 py-3 text-right">Маршрути</th>
                      <th className="px-5 py-3 text-right">Телефони</th>
                      <th className="px-5 py-3 text-right">Перегляди</th>
                      <th className="px-5 py-3 text-right">Усього лідів</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.analytics.byBranch.map((row) => (
                      <tr key={row.branchId} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-semibold text-slate-900">
                          #{row.branchId} {row.branchTitle}
                        </td>
                        <td className="px-5 py-3 uppercase text-slate-500">{row.citySlug}</td>
                        <td className="px-5 py-3 text-right font-mono font-bold text-emerald-700">
                          {row.openRouteCount}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-bold text-blue-700">
                          {row.revealPhoneCount}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-slate-600">
                          {row.viewBranchCount}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-extrabold text-slate-900">
                          {row.totalLeads}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
