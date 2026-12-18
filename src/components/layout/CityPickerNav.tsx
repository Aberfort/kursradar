'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Search, X } from 'lucide-react';
import type { CityDTO } from '@/lib/data/repository';

interface CityPickerNavProps {
  cities: CityDTO[];
}

export function CityPickerNav({ cities }: CityPickerNavProps) {
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const sortedCities = useMemo(
    () =>
      [...cities].sort(
        (a, b) => b.branchCount - a.branchCount || b.population - a.population
      ),
    [cities]
  );

  const activeCity = useMemo(() => {
    const segments = pathname.split('/').filter(Boolean);
    return sortedCities.find((c) => segments.includes(c.slug)) ?? null;
  }, [pathname, sortedCities]);

  const topCities = useMemo(() => {
    const base = sortedCities.slice(0, 4);
    if (activeCity && !base.some((c) => c.slug === activeCity.slug)) {
      return [...base.slice(0, 3), activeCity];
    }
    return base;
  }, [sortedCities, activeCity]);

  const filteredCities = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sortedCities;
    return sortedCities.filter(
      (c) => c.nameUk.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)
    );
  }, [sortedCities, query]);

  useEffect(() => {
    setOpen(false);
    setQuery('');
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative flex items-center">
      <nav
        aria-label="Вибір міста"
        className="flex items-center gap-0.5 rounded-md border border-kr-border bg-kr-surface p-0.5"
      >
        <div className="hidden items-center gap-0.5 lg:flex">
          {topCities.map((city) => {
            const isActive = activeCity?.slug === city.slug;
            return (
              <Link
                key={city.slug}
                href={`/${city.slug}/usd`}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition ${
                  isActive
                    ? 'bg-kr-bg text-kr-accent'
                    : 'text-kr-muted hover:bg-kr-surface-hover hover:text-kr-text'
                }`}
              >
                {city.nameUk}
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition ${
            open
              ? 'bg-kr-bg text-kr-accent'
              : 'text-kr-text hover:bg-kr-surface-hover'
          }`}
        >
          <span className="lg:hidden">
            {activeCity ? activeCity.nameUk : 'Обрати місто'}
          </span>
          <span className="hidden lg:inline">Усі міста</span>
          <span className="font-mono text-[11px] text-kr-muted">({cities.length})</span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-kr-muted transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </nav>

      {open && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-72 overflow-hidden rounded-md border border-kr-border bg-kr-surface sm:w-80">
          <div className="border-b border-kr-border p-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-kr-muted" />
              <input
                ref={inputRef}
                type="text"
                aria-label="Пошук міста"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Пошук міста..."
                className="w-full rounded-md border border-kr-border bg-kr-bg py-1.5 pr-8 pl-8 text-xs text-kr-text outline-none placeholder:text-kr-muted focus:border-kr-accent"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Очистити пошук"
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-kr-muted hover:text-kr-text"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-kr-border/60">
            {filteredCities.length === 0 ? (
              <p className="px-3 py-5 text-center text-xs text-kr-muted">
                Місто «{query}» ще не додано.
              </p>
            ) : (
              filteredCities.map((city) => {
                const isActive = activeCity?.slug === city.slug;
                return (
                  <Link
                    key={city.slug}
                    href={`/${city.slug}/usd`}
                    onClick={() => setOpen(false)}
                    className={`flex items-center justify-between px-3 py-2 text-xs transition ${
                      isActive
                        ? 'border-l-2 border-l-kr-accent bg-kr-bg font-bold text-kr-accent'
                        : 'font-medium text-kr-text hover:bg-kr-surface-hover'
                    }`}
                  >
                    <span>{city.nameUk}</span>
                    <span className="font-mono text-[11px] tabular-nums text-kr-muted">
                      {city.branchCount} кас
                    </span>
                  </Link>
                );
              })
            )}
          </div>

          <div className="border-t border-kr-border bg-kr-bg p-2">
            <Link
              href="/cities"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-md px-2.5 py-1.5 font-mono text-[11px] font-semibold text-kr-accent transition hover:bg-kr-surface"
            >
              <span>Каталог усіх міст</span>
              <span>→</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
