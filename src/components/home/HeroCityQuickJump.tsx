'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import type { CityDTO } from '@/lib/data/repository';

interface HeroCityQuickJumpProps {
  cities: CityDTO[];
}

export function HeroCityQuickJump({ cities }: HeroCityQuickJumpProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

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

  return (
    <div className="mt-6 space-y-3">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-kr-muted" />
        <input
          type="text"
          aria-label="Швидкий пошук міста"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && matches.length > 0) {
              router.push(`/${matches[0].slug}/usd`);
            }
          }}
          placeholder="Пошук міста (Київ, Львів, Харків, Одеса, Дніпро...)"
          className="w-full rounded-md border border-kr-border bg-kr-surface py-2.5 pr-9 pl-9 text-sm text-kr-text outline-none placeholder:text-kr-muted focus:border-kr-accent"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Очистити пошук"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-kr-muted hover:text-kr-text"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {focused && query.trim().length > 0 && (
          <div className="absolute top-full right-0 left-0 z-30 mt-1 overflow-hidden rounded-md border border-kr-border bg-kr-surface">
            {matches.length === 0 ? (
              <p className="px-3.5 py-3 text-xs text-kr-muted">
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
                    className="flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-kr-text transition hover:bg-kr-surface-hover hover:text-kr-accent"
                  >
                    <span>{city.nameUk}</span>
                    <span className="font-mono text-xs tabular-nums text-kr-muted">
                      {city.branchCount} кас
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {topCities.map((city) => (
          <Link
            key={city.slug}
            href={`/${city.slug}/usd`}
            className="inline-flex items-center gap-1.5 rounded-md border border-kr-border bg-kr-surface px-3 py-1.5 text-xs font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
          >
            <span>{city.nameUk}</span>
            <span className="font-mono text-[11px] tabular-nums text-kr-muted">
              {city.branchCount}
            </span>
          </Link>
        ))}

        <Link
          href="/cities"
          className="inline-flex items-center gap-1 rounded-md border border-kr-border px-3 py-1.5 font-mono text-xs font-semibold text-kr-accent transition hover:border-kr-accent hover:bg-kr-surface"
        >
          Усі ({cities.length}) →
        </Link>
      </div>
    </div>
  );
}
