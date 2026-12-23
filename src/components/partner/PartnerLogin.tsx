'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, LogIn } from 'lucide-react';
import { KursRadarLogo } from '@/components/brand/KursRadarLogo';
import { CONTACT_EMAIL } from '@/lib/contact';

export function PartnerLogin() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/partner/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не вдалося увійти');
        return;
      }
      router.refresh();
    } catch {
      setError('Помилка мережі');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto my-8 max-w-md overflow-hidden rounded-md border border-kr-border bg-kr-surface">
      <div className="border-b border-kr-border bg-kr-bg px-7 py-7 text-kr-text">
        <div className="flex items-center gap-3">
          <KursRadarLogo className="h-10 w-10" />
          <div>
            <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-kr-accent">
              Partner Console
            </span>
            <h1 className="text-xl font-extrabold tracking-tight text-kr-text">
              Кабінет мережі обмінників
            </h1>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-kr-muted">
          Керуйте запитами курсу, котируваннями, касирами в Telegram та публікаціями. Для
          отримання доступу напишіть на{' '}
          <a
            className="font-semibold text-kr-accent underline underline-offset-2"
            href={`mailto:${CONTACT_EMAIL}`}
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </div>

      <form onSubmit={submit} className="space-y-4 p-7">
        <div>
          <label className="block text-xs font-bold text-kr-muted">Email</label>
          <input
            type="email"
            required
            placeholder="partner@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            className="mt-1.5 w-full rounded-md border border-kr-border bg-kr-bg px-3.5 py-2.5 text-sm text-kr-text outline-none focus:border-kr-accent"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-kr-muted">Пароль</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="mt-1.5 w-full rounded-md border border-kr-border bg-kr-bg px-3.5 py-2.5 text-sm text-kr-text outline-none focus:border-kr-accent"
          />
        </div>
        {error && (
          <p className="rounded-md border border-kr-danger/40 bg-kr-danger/10 px-3 py-2 text-xs font-semibold text-kr-danger">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-kr-accent py-3 text-sm font-extrabold text-kr-accent-ink transition hover:opacity-90 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          Увійти в кабінет
        </button>
      </form>
    </div>
  );
}
