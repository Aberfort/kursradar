'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, LogIn } from 'lucide-react';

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
      const data = await res.json();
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
    <div className="mx-auto max-w-md rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8">
      <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
        Кабінет партнера
      </span>
      <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0E1A16]">
        Вхід для мереж обмінників
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-[#5A6560]">
        Лідогенерація, бронювання, оновлення курсів і тариф PRO. Доступ видає редакція —
        напишіть на{' '}
        <a className="font-semibold text-[#0F4C3A] underline" href="mailto:kursradar.ua@gmail.com">
          kursradar.ua@gmail.com
        </a>
        .
      </p>

      <form onSubmit={submit} className="mt-5 space-y-3">
        <input
          type="email"
          required
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="username"
          className="w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#0E1A16]"
        />
        <input
          type="password"
          required
          placeholder="Пароль"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          className="w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#0E1A16]"
        />
        {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0E1A16] px-4 py-2.5 text-sm font-extrabold text-[#C8F169] transition hover:bg-[#13231E] disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          Увійти
        </button>
      </form>
    </div>
  );
}
