'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, MapPin, Search, X } from 'lucide-react';
import type { CityDTO } from '@/lib/data/repository';

interface HeroCityQuickJumpProps {
  cities: CityDTO[];
}

export function HeroCityQuickJump({ cities }: HeroCityQuickJumpProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const topCities = useMemo(() => cities.slice(0, 4), [cities]);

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
    <div className="mt-7 space-y-3">
      {/* Пошук міста з автодоповненням */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9BA8A2]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && matches.length > 0) {
              router.push(`/${matches[0].slug}/usd`);
            }
          }}
          placeholder="Швидкий пошук міста (Київ, Одеса, Вінниця...)"
          className="w-full rounded-xl border border-white/15 bg-white/8 py-2.5 pr-9 pl-10 text-sm text-white outline-none placeholder:text-[#8E9D97] focus:border-[#C8F169] focus:bg-white/12"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Очистити"
            className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[#9BA8A2] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {focused && query.trim().length > 0 && (
          <div className="absolute top-full right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-white/15 bg-[#13231E] shadow-2xl">
            {matches.length === 0 ? (
              <p className="px-4 py-3 text-xs text-[#9BA8A2]">
                Місто «{query}» поки не знайдено.{' '}
                <Link href="/cities" className="font-bold text-[#C8F169] underline">
                  Усі міста
                </Link>
              </p>
            ) : (
              matches.map((city) => (
                <Link
                  key={city.slug}
                  href={`/${city.slug}/usd`}
                  className="flex items-center justify-between px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 hover:text-[#C8F169]"
                >
                  <span className="inline-flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-[#C8F169]" />
                    {city.nameUk}
                  </span>
                  <span className="font-mono text-xs text-[#9BA8A2]">
                    {city.branchCount} кас
                  </span>
                </Link>
              ))
            )}
          </div>
        )}
      </div>

      {/* Топ-4 швидкі чіпси + кнопка Усі міста */}
      <div className="flex flex-wrap items-center gap-2">
        {topCities.map((city) => (
          <Link
            key={city.slug}
            href={`/${city.slug}/usd`}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/6 px-3.5 py-2 text-xs font-bold text-white transition hover:border-[#C8F169] hover:bg-[#C8F169] hover:text-[#0E1A16] sm:text-sm"
          >
            <MapPin className="h-3.5 w-3.5" />
            {city.nameUk}
            <span className="font-mono text-[11px] opacity-70">{city.branchCount}</span>
          </Link>
        ))}

        <Link
          href="/cities"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F169]/35 bg-[#C8F169]/10 px-3.5 py-2 text-xs font-bold text-[#C8F169] transition hover:bg-[#C8F169] hover:text-[#0E1A16] sm:text-sm"
        >
          Усі міста ({cities.length})
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
