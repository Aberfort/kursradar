'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { CityDTO } from '@/lib/data/repository';

interface HeroCityQuickJumpProps {
  cities: CityDTO[];
}

export function HeroCityQuickJump({ cities }: HeroCityQuickJumpProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const topCities = useMemo(() => cities.slice(0, 5), [cities]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return cities
      .filter(
        (c) => c.nameUk.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [cities, query]);

  // Гаряча клавіша "/" для швидкого фокусу на пошуку міста
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="mt-7 min-w-0 max-w-full space-y-3.5">
      <div className="relative w-full max-w-xl">
        <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-kr-muted" />
        <input
          ref={inputRef}
          type="text"
          aria-label="Швидкий пошук міста"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 160)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && matches.length > 0) {
              router.push(`/${matches[0].slug}/usd`);
            }
          }}
          placeholder="Знайти місто (Київ, Львів, Харків, Одеса...)"
          className="w-full min-w-0 rounded-2xl border border-kr-border bg-kr-surface py-3.5 pr-11 pl-11 text-sm font-medium text-kr-text shadow-xs outline-none transition placeholder:text-kr-muted hover:border-kr-accent/45 focus:border-kr-accent focus:ring-2 focus:ring-kr-accent/15"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Очистити пошук"
            className="absolute top-1/2 right-3.5 -translate-y-1/2 cursor-pointer rounded-md p-1 text-kr-muted hover:bg-kr-surface-muted hover:text-kr-text"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute top-1/2 right-3.5 hidden -translate-y-1/2 rounded-md border border-kr-border bg-kr-surface-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-kr-muted sm:inline-block">
            /
          </kbd>
        )}

        {focused && query.trim().length > 0 && (
          <div className="kr-card kr-pop absolute top-full right-0 left-0 z-30 mt-2 overflow-hidden rounded-2xl">
            {matches.length === 0 ? (
              <p className="px-4 py-3.5 text-sm text-kr-muted">
                Місто «{query}» не знайдено.{' '}
                <Link href="/cities" className="font-semibold text-kr-accent underline">
                  Усі міста
                </Link>
              </p>
            ) : (
              <div className="divide-y divide-kr-border">
                {matches.map((city) => (
                  <Link
                    key={city.slug}
                    href={`/${city.slug}/usd`}
                    className="group flex items-center justify-between px-4 py-3 text-sm font-semibold text-kr-text transition hover:bg-kr-surface-hover hover:text-kr-accent"
                  >
                    <span>{city.nameUk}</span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-kr-muted group-hover:text-kr-accent">
                      {city.branchCount} кас
                      <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex max-w-xl flex-wrap items-center gap-1.5 sm:gap-2">
        {topCities.map((city) => (
          <Link
            key={city.slug}
            href={`/${city.slug}/usd`}
            className="kr-press group inline-flex items-center gap-1.5 rounded-full border border-kr-border bg-kr-surface px-2.5 py-1.5 text-xs font-medium text-kr-text shadow-2xs hover:border-kr-accent hover:text-kr-accent sm:px-3 sm:text-[13px]"
          >
            <span>{city.nameUk}</span>
            <span className="rounded-full bg-kr-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-kr-muted transition-colors group-hover:bg-kr-accent-soft group-hover:text-kr-accent">
              {city.branchCount}
            </span>
          </Link>
        ))}

        <Link
          href="/cities"
          className="kr-press group inline-flex items-center gap-1 rounded-full bg-kr-surface-muted px-3 py-1.5 text-xs font-semibold text-kr-accent hover:bg-kr-accent-soft sm:text-[13px]"
        >
          <span>Усі {cities.length} міст</span>
          <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
        </Link>
      </div>
    </div>
  );
}
