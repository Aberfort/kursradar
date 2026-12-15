'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  BadgeCheck,
  Crown,
  Eye,
  Loader2,
  Lock,
  LogOut,
  MapPinned,
  Phone,
  Send,
  Trash2,
  Ticket,
} from 'lucide-react';
import type { PartnerDashboard } from '@/lib/data/partners';
import { formatRate, formatUah } from '@/lib/utils';

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  pending: { text: 'Очікує', cls: 'bg-amber-500/12 text-amber-800' },
  confirmed: { text: 'Підтверджено', cls: 'bg-[#0F4C3A]/10 text-[#0F4C3A]' },
  declined: { text: 'Відхилено', cls: 'bg-rose-500/10 text-rose-700' },
  expired: { text: 'Минуло', cls: 'bg-[#EFECE3] text-[#5A6560]' },
};

const CURRENCIES = ['USD', 'EUR', 'PLN', 'GBP', 'CHF'];

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Помилка');
  return data;
}

export function PartnerClient({ data }: { data: PartnerDashboard }) {
  const router = useRouter();
  const { network, totals, branches, bookings, cashiers } = data;
  const isPro = network.isPro;

  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [rate, setRate] = useState({
    branchId: branches[0]?.id ?? 0,
    currencyCode: 'USD',
    buyRate: '',
    sellRate: '',
  });
  const [cashier, setCashier] = useState({ telegramId: '', label: '' });

  async function run(key: string, fn: () => Promise<string | void>) {
    setBusy(key);
    setNotice(null);
    try {
      const text = await fn();
      if (text) setNotice({ ok: true, text });
      router.refresh();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Помилка' });
    } finally {
      setBusy(null);
    }
  }

  const planUntil = network.planUntil
    ? new Date(network.planUntil).toLocaleDateString('uk-UA')
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="relative overflow-hidden rounded-[28px] border border-[#1E332B] bg-[#0E1A16] px-6 py-8 text-[#F6F5F0] shadow-xl sm:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#C8F169]/10 blur-3xl"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                isPro
                  ? 'border-[#C8F169]/40 bg-[#C8F169]/10 text-[#C8F169]'
                  : 'border-white/20 bg-white/5 text-[#C9D2CE]'
              }`}
            >
              {isPro ? <Crown className="h-3.5 w-3.5" /> : null}
              {isPro ? `PRO${planUntil ? ` до ${planUntil}` : ''}` : 'Тариф Free'}
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white">
              {network.name}
            </h1>
            <p className="mt-1 text-sm text-[#9BA8A2]">
              {data.user.name} · {data.user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              run('logout', async () => {
                await call('/api/partner/logout', 'POST');
              })
            }
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2 text-xs font-bold text-white transition hover:border-[#C8F169] hover:text-[#C8F169]"
          >
            <LogOut className="h-4 w-4" />
            Вийти
          </button>
        </div>

        <div className="relative mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5 sm:grid-cols-5">
          {[
            { label: 'Переглядів (30 дн.)', value: totals.views, icon: Eye },
            { label: 'Маршрутів', value: isPro ? totals.routes : '—', icon: MapPinned },
            { label: 'Показів телефону', value: isPro ? totals.phones : '—', icon: Phone },
            { label: 'Бронювань', value: totals.bookings, icon: Ticket },
            { label: 'Підтверджено', value: totals.confirmed, icon: BadgeCheck },
          ].map((k) => (
            <div key={k.label}>
              <span className="block font-mono text-2xl font-extrabold tabular-nums text-white">
                {k.value}
              </span>
              <span className="text-xs text-[#9BA8A2]">{k.label}</span>
            </div>
          ))}
        </div>
      </section>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${
            notice.ok
              ? 'border-[#0F4C3A]/20 bg-[#0F4C3A]/8 text-[#0F4C3A]'
              : 'border-rose-300 bg-rose-50 text-rose-700'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Plan */}
      {!isPro && (
        <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
                <Crown className="h-3.5 w-3.5" /> Тариф PRO
              </span>
              <h2 className="mt-1 text-xl font-extrabold text-[#0E1A16]">
                Більше клієнтів із пошуку та карти
              </h2>
              <ul className="mt-3 space-y-1.5 text-sm text-[#3F4A45]">
                <li>• Пріоритетне розміщення у списку міста (позначка «Партнер»)</li>
                <li>• Деталізована аналітика: маршрути та покази телефону по кожному відділенню</li>
                <li>• Бронювання йдуть напряму вашим касирам у Telegram</li>
              </ul>
            </div>
            <a
              href="mailto:kursradar.ua@gmail.com?subject=Тариф PRO для мережі"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0E1A16] px-4 py-2.5 text-sm font-extrabold text-[#C8F169] transition hover:bg-[#13231E]"
            >
              <Send className="h-4 w-4" />
              Підключити PRO
            </a>
          </div>
        </section>
      )}

      {/* Bookings */}
      <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8">
        <h2 className="text-xl font-extrabold tracking-tight text-[#0E1A16]">
          Бронювання курсу
        </h2>
        {bookings.length === 0 ? (
          <p className="mt-3 text-sm text-[#5A6560]">За останні 30 днів броней ще не було.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="font-mono text-[11px] uppercase tracking-wider text-[#5A6560]">
                <tr>
                  <th className="pb-2 pr-3">Код</th>
                  <th className="pb-2 pr-3">Відділення</th>
                  <th className="pb-2 pr-3">Операція</th>
                  <th className="pb-2 pr-3">Клієнт</th>
                  <th className="pb-2 pr-3">Статус</th>
                  <th className="pb-2" />
                </tr>
              </thead>
              <tbody>
                {bookings.slice(0, 30).map((b) => {
                  const st = STATUS_LABEL[b.status];
                  return (
                    <tr key={b.code} className="border-t border-[#EFECE3] align-top">
                      <td className="py-2.5 pr-3 font-mono font-bold text-[#0E1A16]">{b.code}</td>
                      <td className="py-2.5 pr-3 text-[#3F4A45]">{b.branchAddress}</td>
                      <td className="py-2.5 pr-3 font-mono text-[#0E1A16]">
                        {b.operation === 'buy' ? 'Купує' : 'Продає'} {b.amount} {b.currencyCode}
                        <span className="block text-[#5A6560]">
                          {formatRate(b.lockedRate)} ₴ = {formatUah(b.totalUah)} ₴
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-[#3F4A45]">
                        {b.customerName}
                        <a href={`tel:${b.customerPhone}`} className="block font-mono text-[#0F4C3A]">
                          {b.customerPhone}
                        </a>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={`rounded-full px-2 py-0.5 font-bold ${st.cls}`}>
                          {st.text}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        {b.status === 'pending' && (
                          <div className="inline-flex gap-1.5">
                            {(['confirmed', 'declined'] as const).map((decision) => (
                              <button
                                key={decision}
                                type="button"
                                disabled={busy === `${b.code}-${decision}`}
                                onClick={() =>
                                  run(`${b.code}-${decision}`, async () => {
                                    await call(`/api/partner/bookings/${b.code}`, 'POST', {
                                      decision,
                                    });
                                    return decision === 'confirmed'
                                      ? `Бронь ${b.code} підтверджено`
                                      : `Бронь ${b.code} відхилено`;
                                  })
                                }
                                className={`cursor-pointer rounded-lg px-2.5 py-1 font-bold transition ${
                                  decision === 'confirmed'
                                    ? 'bg-[#0E1A16] text-[#C8F169] hover:bg-[#13231E]'
                                    : 'bg-[#EFECE3] text-[#3F4A45] hover:bg-[#E4E2D9]'
                                }`}
                              >
                                {decision === 'confirmed' ? 'Так' : 'Ні'}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Branches */}
      <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8">
        <h2 className="text-xl font-extrabold tracking-tight text-[#0E1A16]">
          Відділення та аналітика
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="font-mono text-[11px] uppercase tracking-wider text-[#5A6560]">
              <tr>
                <th className="pb-2 pr-3">Відділення</th>
                <th className="pb-2 pr-3">Довіра</th>
                <th className="pb-2 pr-3">Перегляди</th>
                <th className="pb-2 pr-3">Маршрути</th>
                <th className="pb-2 pr-3">Телефон</th>
                <th className="pb-2 pr-3">Броні</th>
                <th className="pb-2">Курси</th>
              </tr>
            </thead>
            <tbody>
              {branches.map((b) => (
                <tr key={b.id} className="border-t border-[#EFECE3] align-top">
                  <td className="py-2.5 pr-3">
                    <Link
                      href={`/${b.citySlug}/branch/${b.slug}`}
                      className="font-semibold text-[#0E1A16] hover:text-[#0F4C3A]"
                    >
                      {b.cityName}, {b.address}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-bold">{b.trustScore}%</td>
                  <td className="py-2.5 pr-3 font-mono">{b.views}</td>
                  <td className="py-2.5 pr-3 font-mono">
                    {isPro ? b.routes : <Lock className="h-3.5 w-3.5 text-[#9BA8A2]" />}
                  </td>
                  <td className="py-2.5 pr-3 font-mono">
                    {isPro ? b.phones : <Lock className="h-3.5 w-3.5 text-[#9BA8A2]" />}
                  </td>
                  <td className="py-2.5 pr-3 font-mono">{b.bookings}</td>
                  <td className="py-2.5 font-mono text-[#3F4A45]">
                    {b.rates.length === 0
                      ? '—'
                      : b.rates
                          .filter((r) => r.currencyCode === 'USD')
                          .map((r) => `USD ${formatRate(r.buyRate)}/${formatRate(r.sellRate)}`)
                          .join(', ') || `${b.rates.length} валют`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Rates form */}
      <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8">
        <h2 className="text-xl font-extrabold tracking-tight text-[#0E1A16]">
          Оновити курс вручну
        </h2>
        <p className="mt-1 text-xs text-[#5A6560]">
          Курс проходить антифрод-перевірку: різке відхилення від ринку піде на модерацію.
        </p>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-12"
          onSubmit={(e) => {
            e.preventDefault();
            run('rate', async () => {
              const r = await call('/api/partner/rates', 'POST', {
                branchId: Number(rate.branchId),
                currencyCode: rate.currencyCode,
                buyRate: Number(rate.buyRate.replace(',', '.')),
                sellRate: Number(rate.sellRate.replace(',', '.')),
              });
              setRate((s) => ({ ...s, buyRate: '', sellRate: '' }));
              return r.quarantined
                ? `Курс відправлено на модерацію: ${r.reason ?? 'аномальне відхилення'}`
                : 'Курс оновлено';
            });
          }}
        >
          <select
            value={rate.branchId}
            onChange={(e) => setRate((s) => ({ ...s, branchId: Number(e.target.value) }))}
            className="rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3 py-2.5 text-sm sm:col-span-5"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.cityName}, {b.address}
              </option>
            ))}
          </select>
          <select
            value={rate.currencyCode}
            onChange={(e) => setRate((s) => ({ ...s, currencyCode: e.target.value }))}
            className="rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3 py-2.5 font-mono text-sm sm:col-span-2"
          >
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <input
            required
            inputMode="decimal"
            placeholder="Купівля"
            value={rate.buyRate}
            onChange={(e) => setRate((s) => ({ ...s, buyRate: e.target.value }))}
            className="rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3 py-2.5 font-mono text-sm sm:col-span-2"
          />
          <input
            required
            inputMode="decimal"
            placeholder="Продаж"
            value={rate.sellRate}
            onChange={(e) => setRate((s) => ({ ...s, sellRate: e.target.value }))}
            className="rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3 py-2.5 font-mono text-sm sm:col-span-2"
          />
          <button
            type="submit"
            disabled={busy === 'rate'}
            className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-[#0E1A16] px-3 py-2.5 text-sm font-extrabold text-[#C8F169] hover:bg-[#13231E] disabled:opacity-60 sm:col-span-1"
          >
            {busy === 'rate' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'OK'}
          </button>
        </form>
      </section>

      {/* Cashiers */}
      <section className="rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-extrabold tracking-tight text-[#0E1A16]">
            Ваші касири у Telegram
          </h2>
          {!isPro && <Lock className="h-4 w-4 text-[#9BA8A2]" />}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#5A6560]">
          Запити на бронювання надходитимуть лише вашим касирам. Щоб додати касира, попросіть його
          написати боту @kursradar_ua_bot команду <code className="font-mono">/myid</code> і
          надіслати вам число.
        </p>

        {isPro ? (
          <>
            <ul className="mt-4 space-y-2">
              {cashiers.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-[#EFECE3] bg-[#F6F5F0] px-3.5 py-2 text-sm"
                >
                  <span>
                    <strong>{c.label}</strong>{' '}
                    <span className="font-mono text-xs text-[#5A6560]">{c.telegramId}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      run(`del-${c.id}`, async () => {
                        await call('/api/partner/cashiers', 'DELETE', { id: c.id });
                      })
                    }
                    className="cursor-pointer text-[#5A6560] hover:text-rose-700"
                    aria-label="Видалити касира"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
              {cashiers.length === 0 && (
                <li className="text-sm text-[#5A6560]">
                  Касирів ще немає — броні приходитимуть редакції КурсРадар.
                </li>
              )}
            </ul>
            <form
              className="mt-4 grid gap-3 sm:grid-cols-12"
              onSubmit={(e) => {
                e.preventDefault();
                run('cashier', async () => {
                  await call('/api/partner/cashiers', 'POST', cashier);
                  setCashier({ telegramId: '', label: '' });
                  return 'Касира додано';
                });
              }}
            >
              <input
                required
                placeholder="Telegram ID"
                inputMode="numeric"
                value={cashier.telegramId}
                onChange={(e) => setCashier((s) => ({ ...s, telegramId: e.target.value }))}
                className="rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3 py-2.5 font-mono text-sm sm:col-span-4"
              />
              <input
                placeholder="Ім’я / відділення"
                value={cashier.label}
                onChange={(e) => setCashier((s) => ({ ...s, label: e.target.value }))}
                className="rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3 py-2.5 text-sm sm:col-span-6"
              />
              <button
                type="submit"
                disabled={busy === 'cashier'}
                className="rounded-xl bg-[#0E1A16] px-3 py-2.5 text-sm font-extrabold text-[#C8F169] hover:bg-[#13231E] disabled:opacity-60 sm:col-span-2"
              >
                Додати
              </button>
            </form>
          </>
        ) : (
          <p className="mt-3 text-sm text-[#5A6560]">Функція доступна на тарифі PRO.</p>
        )}
      </section>
    </div>
  );
}
