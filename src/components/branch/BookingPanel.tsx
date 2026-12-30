'use client';

import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Clock, Loader2, Lock, PhoneCall, XCircle } from 'lucide-react';
import { formatRate, formatUah } from '@/lib/utils';

interface BookingPanelProps {
  branchId: number;
  currencyCode: string;
  operation: 'buy' | 'sell';
  amount: number;
  unitRate: number;
  totalUah: number;
  phone?: string | null;
}

interface CreatedBooking {
  code: string;
  currencyCode: string;
  operation: 'buy' | 'sell';
  amount: number;
  lockedRate: number;
  totalUah: number;
  expiresAt: string;
  notified: boolean;
}

type Status = 'pending' | 'confirmed' | 'declined' | 'expired';

const STORAGE_KEY = 'kursradar:booking-contact';

function formatCountdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function BookingPanel({
  branchId,
  currencyCode,
  operation,
  amount,
  unitRate,
  totalUah,
  phone,
}: BookingPanelProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<CreatedBooking | null>(null);
  const [status, setStatus] = useState<Status>('pending');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved?.name) setName(saved.name);
      if (saved?.phone) setCustomerPhone(saved.phone);
    } catch {
      // ignore
    }
  }, []);

  // Зворотний відлік
  useEffect(() => {
    if (!booking) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [booking]);

  // Опитування статусу, поки очікуємо відповідь касира
  const poll = useCallback(async (code: string) => {
    try {
      const res = await fetch(`/api/bookings/${code}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { status: Status };
      setStatus(data.status);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!booking || status === 'declined' || status === 'expired') return;
    const t = setInterval(() => poll(booking.code), 5000);
    return () => clearInterval(t);
  }, [booking, status, poll]);

  const remainingMs = booking ? new Date(booking.expiresAt).getTime() - now : 0;
  const effectiveStatus: Status =
    booking && remainingMs <= 0 && (status === 'pending' || status === 'confirmed')
      ? 'expired'
      : status;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchId,
          currencyCode,
          operation,
          amount,
          customerName: name,
          customerPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Не вдалося надіслати запит');
        return;
      }

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, phone: customerPhone }));
      } catch {
        // ignore
      }

      setBooking({ ...data.booking, notified: data.notified });
      setStatus(data.booking.status as Status);
      setNow(Date.now());
    } catch {
      setError('Помилка мережі. Спробуйте ще раз.');
    } finally {
      setSubmitting(false);
    }
  }

  // ── Результат бронювання ──
  if (booking) {
    const tone =
      effectiveStatus === 'confirmed'
        ? 'border-kr-accent/60 bg-kr-accent/10'
        : effectiveStatus === 'pending'
          ? 'border-kr-border bg-white/5'
          : 'border-kr-danger/40 bg-kr-danger/10';

    return (
      <div className={`mt-4 rounded-2xl border p-4 ${tone}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-lg font-extrabold tracking-wider text-kr-accent">
            {booking.code}
          </span>
          {effectiveStatus === 'pending' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-kr-text">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Очікуємо підтвердження каси
            </span>
          )}
          {effectiveStatus === 'confirmed' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-kr-accent">
              <BadgeCheck className="h-4 w-4" />
              Підтверджено
            </span>
          )}
          {effectiveStatus === 'declined' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-300">
              <XCircle className="h-4 w-4" />
              Каса відхилила запит
            </span>
          )}
          {effectiveStatus === 'expired' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-300">
              <Clock className="h-4 w-4" />
              Час дії запиту минув
            </span>
          )}
        </div>

        <p className="mt-2 text-sm text-kr-text">
          {booking.operation === 'buy' ? 'Купуєте' : 'Продаєте'}{' '}
          <strong className="font-mono">
            {booking.amount} {booking.currencyCode}
          </strong>{' '}
          за курсом <strong className="font-mono">{formatRate(booking.lockedRate)} ₴</strong> ={' '}
          <strong className="font-mono text-kr-accent">{formatUah(booking.totalUah)} ₴</strong>
        </p>

        {(effectiveStatus === 'pending' || effectiveStatus === 'confirmed') && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-kr-muted">
            <Lock className="h-3.5 w-3.5 text-kr-accent" />
            {effectiveStatus === 'confirmed' ? (
              <>
                Каса підтвердила запит на{' '}
                <strong className="font-mono text-kr-text">{formatCountdown(remainingMs)}</strong>.
                Назвіть код запиту на касі.
              </>
            ) : (
              <>
                Запит дійсний{' '}
                <strong className="font-mono text-kr-text">{formatCountdown(remainingMs)}</strong>.
                Остаточний курс підтверджує каса.
              </>
            )}
          </p>
        )}

        {!booking.notified && effectiveStatus === 'pending' && (
          <p className="mt-2 text-xs text-kr-danger">
            Не вдалося автоматично сповістити касу — зателефонуйте у відділення, щоб уточнити
            курс та наявність готівки.
          </p>
        )}

        {(effectiveStatus === 'declined' || effectiveStatus === 'expired') && (
          <button
            type="button"
            onClick={() => {
              setBooking(null);
              setStatus('pending');
              setOpen(false);
            }}
            className="mt-3 cursor-pointer rounded-xl bg-kr-surface-muted px-3.5 py-2 text-xs font-semibold text-kr-text hover:bg-kr-surface-hover"
          >
            Спробувати ще раз
          </button>
        )}
      </div>
    );
  }

  // ── Кнопка та форма ──
  if (!open) {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-kr-border pt-4">
        <p className="text-xs leading-relaxed text-kr-muted">
          Надішліть запит на підтвердження курсу та наявності готівки (орієнтовно на 30 хв).
        </p>
        <button
          type="button"
          disabled={amount <= 0}
          onClick={() => setOpen(true)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-kr-accent px-4 py-2.5 text-sm font-bold text-kr-accent-ink transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Lock className="h-4 w-4" />
          Запит на підтвердження курсу
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-3 border-t border-kr-border pt-4">
      <div className="rounded-md border border-kr-border bg-kr-bg px-4 py-2.5 text-xs text-kr-text">
        {operation === 'buy' ? 'Купівля' : 'Продаж'}{' '}
        <strong className="font-mono">
          {amount} {currencyCode}
        </strong>{' '}
        за <strong className="font-mono">{formatRate(unitRate)} ₴</strong> ={' '}
        <strong className="font-mono text-kr-accent">{formatUah(totalUah)} ₴</strong>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-[11px] font-medium text-kr-muted">Ваше ім’я</label>
          <input
            required
            minLength={2}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            className="mt-1 w-full rounded-xl border border-kr-border bg-kr-bg px-3.5 py-2.5 text-sm text-kr-text outline-none focus:border-kr-accent"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-kr-muted">Телефон</label>
          <input
            required
            type="tel"
            inputMode="tel"
            placeholder="050 123 45 67"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            autoComplete="tel"
            className="mt-1 w-full rounded-xl border border-kr-border bg-kr-bg px-3.5 py-2.5 font-mono text-sm text-kr-text outline-none focus:border-kr-accent"
          />
        </div>
      </div>

      {error && <p className="text-xs font-semibold text-kr-danger">{error}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="kr-press inline-flex cursor-pointer items-center gap-2 rounded-xl bg-kr-primary px-4 py-2.5 text-sm font-semibold text-kr-primary-ink hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
          Надіслати запит
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="cursor-pointer text-xs font-semibold text-kr-muted hover:text-kr-text"
        >
          Скасувати
        </button>
        {phone && (
          <a
            href={`tel:${phone}`}
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-kr-muted hover:text-kr-accent"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            Або зателефонувати
          </a>
        )}
      </div>

      <p className="text-[10px] leading-relaxed text-kr-muted">
        Це запит на підтвердження курсу касою, а не публічна оферта. Остаточний курс на касі
        може відрізнятися до моменту підтвердження касиром. Ваш номер передається лише для
        обробки цього запиту.
      </p>
    </form>
  );
}
