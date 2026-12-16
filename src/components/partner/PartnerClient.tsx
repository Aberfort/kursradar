'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  BadgeCheck,
  Bot,
  Building2,
  Crown,
  Eye,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  MapPinned,
  Menu,
  Newspaper,
  Phone,
  Search,
  Send,
  SlidersHorizontal,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import type { ArticleDTO } from '@/lib/data/articles';
import type { PartnerDashboard } from '@/lib/data/partners';
import { formatRate, formatUah } from '@/lib/utils';
import { KursRadarLogo } from '@/components/brand/KursRadarLogo';
import { PartnerArticlesPanel } from './PartnerArticlesPanel';

type PartnerSection = 'overview' | 'bookings' | 'branches' | 'cashiers' | 'articles';

const SECTION_META: Record<PartnerSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Огляд мережі',
    subtitle: 'Ключові показники за 30 днів, активні бронювання та швидке оновлення курсу',
  },
  bookings: {
    title: 'Бронювання курсу',
    subtitle: 'Керуйте заявками клієнтів на фіксацію курсу на 30 хвилин',
  },
  branches: {
    title: 'Відділення та курси',
    subtitle: 'Статистика по касах, індекс довіри та ручне оновлення котирувань',
  },
  cashiers: {
    title: 'Касири в Telegram',
    subtitle: 'Пряма маршрутизація заявок бронювання вашим касирам у @kursradar_ua_bot',
  },
  articles: {
    title: 'Новини та статті',
    subtitle: 'Подання публікацій вашої мережі до стрічки /news із премодерацією',
  },
};

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  pending: { text: 'Очікує', cls: 'bg-amber-500/15 text-amber-800' },
  confirmed: { text: 'Підтверджено', cls: 'bg-[#0F4C3A]/12 text-[#0F4C3A]' },
  declined: { text: 'Відхилено', cls: 'bg-rose-500/12 text-rose-700' },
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

interface PartnerClientProps {
  data: PartnerDashboard;
  initialArticles: ArticleDTO[];
  cities: { slug: string; nameUk: string }[];
}

export function PartnerClient({ data, initialArticles, cities }: PartnerClientProps) {
  const router = useRouter();
  const { network, totals, branches, bookings, cashiers } = data;
  const isPro = network.isPro;

  const [section, setSection] = useState<PartnerSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  // Filters
  const [bookingFilter, setBookingFilter] = useState<'all' | 'pending' | 'confirmed'>('all');
  const [branchSearch, setBranchSearch] = useState('');

  // Manual rate update form
  const [rate, setRate] = useState({
    branchId: branches[0]?.id ?? 0,
    currencyCode: 'USD',
    buyRate: '',
    sellRate: '',
  });

  // Add cashier form
  const [cashier, setCashier] = useState({ telegramId: '', label: '' });

  const pendingBookingsCount = bookings.filter((b) => b.status === 'pending').length;

  const visibleBookings = useMemo(() => {
    if (bookingFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === bookingFilter);
  }, [bookings, bookingFilter]);

  const filteredBranches = useMemo(() => {
    const q = branchSearch.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter(
      (b) =>
        b.address.toLowerCase().includes(q) ||
        b.cityName.toLowerCase().includes(q) ||
        String(b.id) === q
    );
  }, [branches, branchSearch]);

  async function run(key: string, fn: () => Promise<string | void>) {
    setBusy(key);
    setToast(null);
    try {
      const text = await fn();
      if (text) setToast({ ok: true, text });
      router.refresh();
    } catch (err) {
      setToast({ ok: false, text: err instanceof Error ? err.message : 'Помилка' });
    } finally {
      setBusy(null);
    }
  }

  const planUntil = network.planUntil
    ? new Date(network.planUntil).toLocaleDateString('uk-UA')
    : null;

  const navGroups: Array<{
    label: string;
    items: Array<{
      id: PartnerSection;
      label: string;
      icon: typeof LayoutDashboard;
      badge?: number;
      badgeTone?: 'warn' | 'neutral';
      locked?: boolean;
    }>;
  }> = [
    {
      label: 'Операції',
      items: [
        { id: 'overview', label: 'Огляд', icon: LayoutDashboard },
        {
          id: 'bookings',
          label: 'Бронювання',
          icon: Ticket,
          badge: pendingBookingsCount || undefined,
          badgeTone: 'warn',
        },
        {
          id: 'branches',
          label: 'Відділення та курси',
          icon: Building2,
          badge: branches.length,
          badgeTone: 'neutral',
        },
      ],
    },
    {
      label: 'Команда і контент',
      items: [
        {
          id: 'cashiers',
          label: 'Касири Telegram',
          icon: Bot,
          badge: isPro ? cashiers.length : undefined,
          badgeTone: 'neutral',
          locked: !isPro,
        },
        {
          id: 'articles',
          label: 'Новини та статті',
          icon: Newspaper,
          badge: initialArticles.length || undefined,
          badgeTone: 'neutral',
          locked: !isPro,
        },
      ],
    },
  ];

  const inputCls =
    'w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3 py-2 text-xs text-[#0E1A16] outline-none transition focus:border-[#0E1A16] focus:bg-white';

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0E1A16] p-4 text-[#F6F5F0]">
      <div>
        {/* Brand + Network */}
        <div className="flex items-center justify-between gap-2 px-2 pb-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <KursRadarLogo className="h-8 w-8 shrink-0 rounded-lg ring-1 ring-white/10" />
            <div className="min-w-0">
              <span className="block truncate text-sm font-extrabold tracking-tight text-white">
                {network.name}
              </span>
              <span
                className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold ${
                  isPro ? 'text-[#C8F169]' : 'text-[#9BA8A2]'
                }`}
              >
                {isPro && <Crown className="h-3 w-3" />}
                {isPro ? `PRO${planUntil ? ` до ${planUntil}` : ''}` : 'Тариф Free'}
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
                      {item.locked ? (
                        <Lock
                          className={`h-3.5 w-3.5 ${
                            active ? 'text-[#0E1A16]/60' : 'text-[#7F8D87]'
                          }`}
                        />
                      ) : (
                        item.badge != null && (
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
                        )
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Partner Footer */}
      <div className="mt-6 border-t border-white/10 pt-4">
        <div className="rounded-xl bg-white/5 px-3 py-2.5">
          <span className="block truncate text-xs font-bold text-white">{data.user.name}</span>
          <span className="mt-0.5 block truncate text-[11px] text-[#9BA8A2]">
            {data.user.email}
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
            onClick={() =>
              run('logout', async () => {
                await call('/api/partner/logout', 'POST');
              })
            }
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
          <div className="relative z-10 w-72 max-w-[85vw] shadow-2xl">{SidebarContent}</div>
        </div>
      )}

      <div className="grid min-h-[720px] lg:grid-cols-[260px_1fr]">
        {/* Desktop Sidebar */}
        <aside className="hidden border-r border-[#1E332B] lg:block">{SidebarContent}</aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-col">
          {/* Top Bar */}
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

            {isPro ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E1A16] px-3.5 py-2 font-mono text-xs font-bold text-[#C8F169]">
                <Crown className="h-3.5 w-3.5" />
                PRO активний{planUntil ? ` до ${planUntil}` : ''}
              </span>
            ) : (
              <a
                href="mailto:kursradar.ua@gmail.com?subject=Тариф PRO для мережі"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0E1A16] px-4 py-2 text-xs font-extrabold text-[#C8F169] transition hover:bg-[#13231E]"
              >
                <Crown className="h-3.5 w-3.5" />
                Підключити PRO
              </a>
            )}
          </header>

          {/* Content */}
          <div className="flex-1 space-y-6 p-5 sm:p-7">
            {toast && (
              <div
                className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
                  toast.ok
                    ? 'border-[#0F4C3A]/20 bg-[#0F4C3A]/8 text-[#0F4C3A]'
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
                {/* 4 KPI Cards */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-[#E4E2D9] bg-white p-5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#5A6560]">
                        Перегляди (30 дн.)
                      </span>
                      <Eye className="h-4 w-4 text-[#0F4C3A]" />
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#0E1A16]">
                      {totals.views}
                    </p>
                    <p className="mt-1 text-xs text-[#5A6560]">{branches.length} відділень</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSection('bookings')}
                    className="cursor-pointer rounded-2xl border border-[#E4E2D9] bg-white p-5 text-left transition hover:border-[#0E1A16]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#5A6560]">
                        Бронювання
                      </span>
                      <Ticket className="h-4 w-4 text-[#0F4C3A]" />
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#0F4C3A]">
                      {totals.bookings}
                    </p>
                    <p className="mt-1 text-xs text-[#5A6560]">
                      {totals.confirmed} підтверджено • {pendingBookingsCount} очікує
                    </p>
                  </button>

                  <div className="rounded-2xl border border-[#E4E2D9] bg-white p-5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#5A6560]">
                        Маршрути
                      </span>
                      <MapPinned className="h-4 w-4 text-[#0F4C3A]" />
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#0E1A16]">
                      {isPro ? totals.routes : '—'}
                    </p>
                    <p className="mt-1 text-xs text-[#5A6560]">
                      {isPro ? 'переходи в навігатор' : 'доступно на PRO'}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#1E332B] bg-[#0E1A16] p-5 text-[#F6F5F0]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#C8F169]">
                        Покази телефону
                      </span>
                      <Phone className="h-4 w-4 text-[#C8F169]" />
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#C8F169]">
                      {isPro ? totals.phones : '—'}
                    </p>
                    <p className="mt-1 text-xs text-[#9BA8A2]">
                      {isPro ? 'цільові дзвінки клієнтів' : 'доступно на PRO'}
                    </p>
                  </div>
                </div>

                {/* PRO Upgrade Banner for Free */}
                {!isPro && (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#1E332B] bg-[#0E1A16] p-6 text-[#F6F5F0]">
                    <div className="max-w-xl">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#C8F169]">
                        <Crown className="h-3.5 w-3.5" /> Тариф PRO
                      </span>
                      <h2 className="mt-1 text-lg font-extrabold text-white">
                        Отримуйте максимум клієнтів із пошуку та карти
                      </h2>
                      <ul className="mt-2 space-y-1 text-xs text-[#B4C1BB]">
                        <li>• Пріоритетне розміщення у списку міста (позначка «Партнер»)</li>
                        <li>• Повна аналітика маршрутів і показів телефону по кожній касі</li>
                        <li>• Власні касири в Telegram та публікація статей у /news</li>
                      </ul>
                    </div>
                    <a
                      href="mailto:kursradar.ua@gmail.com?subject=Тариф PRO для мережі"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#C8F169] px-4 py-2.5 text-xs font-extrabold text-[#0E1A16] transition hover:bg-[#d8fa88]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Підключити PRO
                    </a>
                  </div>
                )}

                {/* Bento: Quick Rate Update + Recent Bookings */}
                <div className="grid gap-6 xl:grid-cols-12">
                  <div className="rounded-2xl border border-[#E4E2D9] bg-white p-6 xl:col-span-5">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="h-4 w-4 text-[#0F4C3A]" />
                      <h2 className="text-base font-extrabold text-[#0E1A16]">
                        Швидке оновлення курсу
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-[#5A6560]">
                      Різке відхилення від медіани міста потрапить на модерацію.
                    </p>

                    <form
                      className="mt-4 space-y-3"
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
                        onChange={(e) =>
                          setRate((s) => ({ ...s, branchId: Number(e.target.value) }))
                        }
                        className={inputCls}
                      >
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.cityName}, {b.address}
                          </option>
                        ))}
                      </select>

                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={rate.currencyCode}
                          onChange={(e) =>
                            setRate((s) => ({ ...s, currencyCode: e.target.value }))
                          }
                          className={`${inputCls} font-mono font-bold`}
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
                          className={`${inputCls} font-mono font-bold`}
                        />
                        <input
                          required
                          inputMode="decimal"
                          placeholder="Продаж"
                          value={rate.sellRate}
                          onChange={(e) => setRate((s) => ({ ...s, sellRate: e.target.value }))}
                          className={`${inputCls} font-mono font-bold`}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={busy === 'rate'}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0E1A16] py-2.5 text-xs font-extrabold text-[#C8F169] hover:bg-[#13231E] disabled:opacity-60"
                      >
                        {busy === 'rate' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Оновити курс
                      </button>
                    </form>
                  </div>

                  <div className="rounded-2xl border border-[#E4E2D9] bg-white p-6 xl:col-span-7">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-extrabold text-[#0E1A16]">
                        Останні бронювання
                      </h2>
                      <button
                        type="button"
                        onClick={() => setSection('bookings')}
                        className="cursor-pointer text-xs font-bold text-[#0F4C3A] hover:underline"
                      >
                        Усі ({bookings.length}) →
                      </button>
                    </div>

                    {bookings.length === 0 ? (
                      <p className="mt-4 rounded-xl bg-[#F6F5F0] py-8 text-center text-xs text-[#5A6560]">
                        За останні 30 днів бронювань ще не було.
                      </p>
                    ) : (
                      <div className="mt-3 divide-y divide-[#EFECE3] text-xs">
                        {bookings.slice(0, 5).map((b) => {
                          const st = STATUS_LABEL[b.status];
                          return (
                            <div
                              key={b.code}
                              className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                            >
                              <div>
                                <span className="font-mono font-bold text-[#0E1A16]">{b.code}</span>
                                <span className="ml-2 text-[#5A6560]">{b.branchAddress}</span>
                                <p className="mt-0.5 font-mono text-[#0E1A16]">
                                  {b.operation === 'buy' ? 'Купує' : 'Продає'} {b.amount}{' '}
                                  {b.currencyCode} @ {formatRate(b.lockedRate)} ₴
                                </p>
                              </div>
                              <span className={`rounded-full px-2.5 py-0.5 font-bold ${st.cls}`}>
                                {st.text}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SECTION: BOOKINGS ==================== */}
            {section === 'bookings' && (
              <div className="rounded-2xl border border-[#E4E2D9] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-extrabold text-[#0E1A16]">
                    Заявки на бронювання ({visibleBookings.length})
                  </h2>
                  <div className="flex gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'Усі' },
                        { id: 'pending', label: `Очікують (${pendingBookingsCount})` },
                        { id: 'confirmed', label: 'Підтверджені' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setBookingFilter(f.id)}
                        className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${
                          bookingFilter === f.id
                            ? 'bg-[#0E1A16] text-[#C8F169]'
                            : 'border border-[#E4E2D9] bg-[#F6F5F0] text-[#3F4A45]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {visibleBookings.length === 0 ? (
                  <p className="mt-5 rounded-xl bg-[#F6F5F0] py-8 text-center text-xs text-[#5A6560]">
                    Немає бронювань за обраним фільтром.
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F6F5F0] font-mono text-[10px] uppercase tracking-wider text-[#5A6560]">
                        <tr>
                          <th className="px-4 py-2.5">Код</th>
                          <th className="px-4 py-2.5">Відділення</th>
                          <th className="px-4 py-2.5">Операція</th>
                          <th className="px-4 py-2.5">Клієнт</th>
                          <th className="px-4 py-2.5">Статус</th>
                          <th className="px-4 py-2.5 text-right">Дія</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE3]">
                        {visibleBookings.slice(0, 50).map((b) => {
                          const st = STATUS_LABEL[b.status];
                          return (
                            <tr key={b.code} className="align-top hover:bg-[#F6F5F0]/60">
                              <td className="px-4 py-3 font-mono font-bold text-[#0E1A16]">
                                {b.code}
                              </td>
                              <td className="px-4 py-3 text-[#3F4A45]">{b.branchAddress}</td>
                              <td className="px-4 py-3 font-mono text-[#0E1A16]">
                                {b.operation === 'buy' ? 'Купує' : 'Продає'} {b.amount}{' '}
                                {b.currencyCode}
                                <span className="block text-[#5A6560]">
                                  {formatRate(b.lockedRate)} ₴ = {formatUah(b.totalUah)} ₴
                                </span>
                              </td>
                              <td className="px-4 py-3 text-[#3F4A45]">
                                {b.customerName}
                                <a
                                  href={`tel:${b.customerPhone}`}
                                  className="block font-mono font-semibold text-[#0F4C3A]"
                                >
                                  {b.customerPhone}
                                </a>
                              </td>
                              <td className="px-4 py-3">
                                <span className={`rounded-full px-2.5 py-0.5 font-bold ${st.cls}`}>
                                  {st.text}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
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
              </div>
            )}

            {/* ==================== SECTION: BRANCHES ==================== */}
            {section === 'branches' && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-[#E4E2D9] bg-white p-4">
                  <div className="relative max-w-md">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7F8D87]" />
                    <input
                      type="text"
                      value={branchSearch}
                      onChange={(e) => setBranchSearch(e.target.value)}
                      placeholder="Пошук відділення за містом або адресою..."
                      className="w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] py-2 pr-3 pl-9 text-xs text-[#0E1A16] outline-none focus:border-[#0E1A16] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-[#E4E2D9] bg-white">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F6F5F0] font-mono text-[10px] uppercase tracking-wider text-[#5A6560]">
                        <tr>
                          <th className="px-5 py-3">Відділення</th>
                          <th className="px-4 py-3">Довіра</th>
                          <th className="px-4 py-3 text-right">Перегляди</th>
                          <th className="px-4 py-3 text-right">Маршрути</th>
                          <th className="px-4 py-3 text-right">Телефон</th>
                          <th className="px-4 py-3 text-right">Броні</th>
                          <th className="px-5 py-3 text-right">Курс USD</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE3]">
                        {filteredBranches.map((b) => (
                          <tr key={b.id} className="hover:bg-[#F6F5F0]/60">
                            <td className="px-5 py-3">
                              <Link
                                href={`/${b.citySlug}/branch/${b.slug}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 font-bold text-[#0E1A16] hover:text-[#0F4C3A]"
                              >
                                {b.cityName}, {b.address}
                                <ArrowUpRight className="h-3 w-3 opacity-50" />
                              </Link>
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center gap-1 font-mono font-bold text-[#0F4C3A]">
                                {b.isVerified && <BadgeCheck className="h-3.5 w-3.5" />}
                                {b.trustScore}%
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-mono">{b.views}</td>
                            <td className="px-4 py-3 text-right font-mono">
                              {isPro ? (
                                b.routes
                              ) : (
                                <Lock className="ml-auto h-3.5 w-3.5 text-[#9BA8A2]" />
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono">
                              {isPro ? (
                                b.phones
                              ) : (
                                <Lock className="ml-auto h-3.5 w-3.5 text-[#9BA8A2]" />
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono">{b.bookings}</td>
                            <td className="px-5 py-3 text-right font-mono font-bold text-[#0F4C3A]">
                              {b.rates
                                .filter((r) => r.currencyCode === 'USD')
                                .map(
                                  (r) => `${formatRate(r.buyRate)} / ${formatRate(r.sellRate)}`
                                )
                                .join(', ') || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SECTION: CASHIERS ==================== */}
            {section === 'cashiers' && (
              <div className="rounded-2xl border border-[#E4E2D9] bg-white p-6">
                <div className="flex items-center gap-2">
                  <Bot className="h-5 w-5 text-[#0F4C3A]" />
                  <h2 className="text-base font-extrabold text-[#0E1A16]">
                    Ваші касири у Telegram
                  </h2>
                  {!isPro && <Lock className="h-4 w-4 text-[#9BA8A2]" />}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#5A6560]">
                  Запити на бронювання надходитимуть напряму вашим касирам. Попросіть касира
                  написати боту{' '}
                  <a
                    href="https://t.me/kursradar_ua_bot"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#0F4C3A] underline"
                  >
                    @kursradar_ua_bot
                  </a>{' '}
                  команду <code className="font-mono font-bold">/myid</code> і передати вам
                  отримане число.
                </p>

                {!isPro ? (
                  <p className="mt-4 rounded-xl border border-[#EFECE3] bg-[#F6F5F0] px-4 py-3 text-sm text-[#5A6560]">
                    Прив’язка власних касирів доступна на тарифі <strong>PRO</strong>.
                  </p>
                ) : (
                  <>
                    <ul className="mt-4 space-y-2">
                      {cashiers.map((c) => (
                        <li
                          key={c.id}
                          className="flex items-center justify-between rounded-xl border border-[#EFECE3] bg-[#F6F5F0] px-4 py-2.5 text-sm"
                        >
                          <span>
                            <strong className="text-[#0E1A16]">{c.label}</strong>{' '}
                            <span className="font-mono text-xs text-[#5A6560]">
                              ID: {c.telegramId}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              run(`del-${c.id}`, async () => {
                                await call('/api/partner/cashiers', 'DELETE', { id: c.id });
                                return 'Касира видалено';
                              })
                            }
                            className="cursor-pointer rounded-lg p-1 text-[#5A6560] hover:bg-rose-50 hover:text-rose-700"
                            aria-label="Видалити касира"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                      {cashiers.length === 0 && (
                        <li className="rounded-xl bg-[#F6F5F0] px-4 py-4 text-xs text-[#5A6560]">
                          Касирів ще не додано — заявки бронювання поки приходять редакції
                          КурсРадар.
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
                        placeholder="Telegram ID (число)"
                        inputMode="numeric"
                        value={cashier.telegramId}
                        onChange={(e) =>
                          setCashier((s) => ({ ...s, telegramId: e.target.value }))
                        }
                        className={`${inputCls} font-mono sm:col-span-4`}
                      />
                      <input
                        placeholder="Ім’я або відділення"
                        value={cashier.label}
                        onChange={(e) => setCashier((s) => ({ ...s, label: e.target.value }))}
                        className={`${inputCls} sm:col-span-6`}
                      />
                      <button
                        type="submit"
                        disabled={busy === 'cashier'}
                        className="cursor-pointer rounded-xl bg-[#0E1A16] px-4 py-2 text-xs font-extrabold text-[#C8F169] hover:bg-[#13231E] disabled:opacity-60 sm:col-span-2"
                      >
                        Додати
                      </button>
                    </form>
                  </>
                )}
              </div>
            )}

            {/* ==================== SECTION: ARTICLES ==================== */}
            {section === 'articles' && (
              <PartnerArticlesPanel
                isPro={isPro}
                initialArticles={initialArticles}
                cities={cities}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
