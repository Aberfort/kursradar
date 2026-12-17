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
              Partner Console
            </span>
            <h1 className="text-xl font-extrabold tracking-tight text-white">
              Кабінет мережі обмінників
            </h1>
          </div>
        </div>
        <p className="relative mt-3 text-xs leading-relaxed text-[#9BA8A2]">
          Керуйте запитами курсу, котируваннями, касирами в Telegram та публікаціями. Для
          отримання доступу напишіть на{' '}
          <a
            className="font-semibold text-[#C8F169] underline underline-offset-2"
            href={`mailto:${CONTACT_EMAIL}`}
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </div>

      <form onSubmit={submit} className="space-y-4 p-7">
        <div>
          <label className="block text-xs font-bold text-[#3F4A45]">Email</label>
          <input
            type="email"
            required
            placeholder="partner@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            className="mt-1.5 w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3.5 py-2.5 text-sm text-[#0E1A16] outline-none focus:border-[#0E1A16] focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-[#3F4A45]">Пароль</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="mt-1.5 w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3.5 py-2.5 text-sm text-[#0E1A16] outline-none focus:border-[#0E1A16] focus:bg-white"
          />
        </div>
        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0E1A16] py-3 text-sm font-extrabold text-[#C8F169] transition hover:bg-[#13231E] disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          Увійти в кабінет
        </button>
      </form>
    </div>
  );
}
