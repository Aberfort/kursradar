'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Database,
  LogOut,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';
import type {
  BranchWithRatesDTO,
  ReportDTO,
  SyncLogDTO,
} from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';

interface AdminClientProps {
  isAuthenticated: boolean;
  adminEmail?: string;
  data?: {
    mode: 'postgres' | 'memory';
    branches: BranchWithRatesDTO[];
    reports: ReportDTO[];
    syncLogs: SyncLogDTO[];
  };
}

export function AdminClient({
  isAuthenticated,
  adminEmail,
  data,
}: AdminClientProps) {
  const router = useRouter();
  const [email, setEmail] = useState('admin@kursradar.com.ua');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Quick manual rate update form state
  const [selectedBranchId, setSelectedBranchId] = useState<number>(
    data?.branches[0]?.id ?? 101
  );
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>('USD');
  const [buyRate, setBuyRate] = useState('45.25');
  const [sellRate, setSellRate] = useState('45.65');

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
            {syncing ? 'Синхронізація...' : 'Оновити курси НБУ / банків'}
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

      {statusMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          {statusMessage}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Quick Rate Update */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900">
            Швидке оновлення курсу (з антифродом)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Відхилення більше ±4% від медіани міста автоматично потрапляє в карантин.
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
              Скарги користувачів ({data.reports.filter((r) => r.status === 'new').length}{' '}
              нових)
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

      {/* Sync Logs & Branches Summary */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Журнал синхронізації (Cron)</h2>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {data.syncLogs.map((log) => (
              <div key={log.id} className="flex items-center justify-between py-2.5">
                <div>
                  <span className="font-semibold text-slate-900">{log.adapterKey}</span>
                  <p className="text-slate-500">{log.message}</p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 font-medium ${
                    log.status === 'success'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {log.status} ({log.updatedCount})
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Активні відділення ({data.branches.length})
          </h2>
          <div className="mt-3 max-h-72 divide-y divide-slate-100 overflow-y-auto text-xs">
            {data.branches.map((b) => {
              const usd = b.rates.find((r) => r.currencyCode === 'USD');
              return (
                <div key={b.id} className="flex items-center justify-between py-2">
                  <div>
                    <span className="font-semibold text-slate-900">
                      #{b.id} {b.networkName}
                    </span>
                    <span className="ml-1.5 text-slate-500">
                      ({b.cityNameUk}, {b.addressUk})
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-emerald-700">
                    {usd
                      ? `USD ${formatRate(usd.buyRate)}/${formatRate(usd.sellRate)}`
                      : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
