'use client';

import { useState } from 'react';
import { Crown, Loader2, UserPlus } from 'lucide-react';

interface Props {
  networks: { slug: string; name: string }[];
}

async function post(body: unknown) {
  const res = await fetch('/api/admin/partners', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Помилка');
  return data;
}

export function AdminPartnersPanel({ networks }: Props) {
  const [networkSlug, setNetworkSlug] = useState(networks[0]?.slug ?? '');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [tier, setTier] = useState<'free' | 'pro'>('pro');
  const [months, setMonths] = useState('1');
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setBusy('user');
    setResult(null);
    try {
      const r = await post({ action: 'create_user', networkSlug, email, name });
      setResult({
        ok: true,
        text: `Акаунт створено. Логін: ${r.email} · Пароль (показується один раз): ${r.password}`,
      });
      setEmail('');
      setName('');
    } catch (err) {
      setResult({ ok: false, text: err instanceof Error ? err.message : 'Помилка' });
    } finally {
      setBusy(null);
    }
  }

  async function savePlan(e: React.FormEvent) {
    e.preventDefault();
    setBusy('plan');
    setResult(null);
    try {
      const m = Math.max(1, Number(months) || 1);
      const planUntil =
        tier === 'pro' ? new Date(Date.now() + m * 30 * 24 * 3600 * 1000).toISOString() : null;
      const r = await post({ action: 'set_plan', networkSlug, tier, planUntil });
      setResult({
        ok: true,
        text: `${r.name}: тариф ${String(r.tier).toUpperCase()}${
          r.planUntil ? ` до ${new Date(r.planUntil).toLocaleDateString('uk-UA')}` : ''
        }`,
      });
    } catch (err) {
      setResult({ ok: false, text: err instanceof Error ? err.message : 'Помилка' });
    } finally {
      setBusy(null);
    }
  }

  const field =
    'rounded-md border border-kr-border bg-kr-bg px-3 py-2 text-sm text-kr-text placeholder:text-kr-muted outline-none focus:border-kr-accent';

  return (
    <section className="rounded-md border border-kr-border bg-kr-surface p-6">
      <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-kr-accent">
        B2B
      </span>
      <h2 className="mt-1 text-lg font-bold tracking-tight text-kr-text">
        Партнери: акаунти та тарифи
      </h2>

      <div className="mt-4">
        <label className="block font-mono text-[11px] uppercase tracking-wider text-kr-muted">
          Мережа
        </label>
        <select
          value={networkSlug}
          onChange={(e) => setNetworkSlug(e.target.value)}
          className={`${field} mt-1.5 w-full sm:w-96`}
        >
          {networks.map((n) => (
            <option key={n.slug} value={n.slug}>
              {n.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <form
          onSubmit={createUser}
          className="space-y-3 rounded-md border border-kr-border bg-kr-bg p-4"
        >
          <h3 className="flex items-center gap-2 text-sm font-bold text-kr-text">
            <UserPlus className="h-4 w-4 text-kr-accent" /> Новий акаунт партнера
          </h3>
          <input
            required
            type="email"
            placeholder="Email партнера"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${field} w-full`}
          />
          <input
            required
            placeholder="Ім’я контактної особи"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${field} w-full`}
          />
          <button
            type="submit"
            disabled={busy === 'user'}
            className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-kr-accent px-4 py-2 text-xs font-bold text-kr-accent-ink transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {busy === 'user' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Створити та згенерувати пароль
          </button>
        </form>

        <form
          onSubmit={savePlan}
          className="space-y-3 rounded-md border border-kr-border bg-kr-bg p-4"
        >
          <h3 className="flex items-center gap-2 text-sm font-bold text-kr-text">
            <Crown className="h-4 w-4 text-kr-accent" /> Тариф мережі
          </h3>
          <div className="flex gap-3">
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as 'free' | 'pro')}
              className={`${field} flex-1`}
            >
              <option value="pro">PRO</option>
              <option value="free">Free</option>
            </select>
            {tier === 'pro' && (
              <input
                type="number"
                min={1}
                max={36}
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                className={`${field} w-28 font-mono tabular-nums`}
                aria-label="Місяців"
                title="Кількість місяців"
              />
            )}
          </div>
          <button
            type="submit"
            disabled={busy === 'plan'}
            className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-kr-accent px-4 py-2 text-xs font-bold text-kr-accent-ink transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {busy === 'plan' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Зберегти тариф
          </button>
        </form>
      </div>

      {result && (
        <p
          className={`mt-4 rounded-md border px-4 py-2.5 text-xs font-semibold break-all ${
            result.ok
              ? 'border-kr-accent/30 bg-kr-accent/10 text-kr-accent'
              : 'border-kr-danger/30 bg-kr-danger/10 text-kr-danger'
          }`}
        >
          {result.text}
        </p>
      )}
    </section>
  );
}
