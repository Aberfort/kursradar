'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, Search, X } from 'lucide-react';
import type { CityDTO } from '@/lib/data/repository';

interface CityPickerNavProps {
  cities: CityDTO[];
}

interface DetectedCity {
  slug: string;
  nameUk: string;
  nameLocativeUk: string;
}

const CITY_PROMPT_KEY = 'kursradar_city_confirmed_v1';

export function CityPickerNav({ cities }: CityPickerNavProps) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [suggestedCity, setSuggestedCity] = useState<DetectedCity | null>(null);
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
    const base = sortedCities.slice(0, 3);
    if (activeCity && !base.some((c) => c.slug === activeCity.slug)) {
      return [...base.slice(0, 2), activeCity];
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

  // Автовизначення міста користувача по IP (Vercel Edge) один раз до підтвердження
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CITY_PROMPT_KEY);
      if (saved) return;
    } catch {
      return;
    }

    let cancelled = false;
    fetch('/api/geo/city')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { city?: DetectedCity | null } | null) => {
        if (cancelled || !data?.city) return;
        // Якщо користувач уже на сторінці цього міста — не показуємо поповер
        if (activeCity?.slug === data.city.slug) {
          try {
            localStorage.setItem(CITY_PROMPT_KEY, data.city.slug);
          } catch {
            // ignore
          }
          return;
        }
        setSuggestedCity(data.city);
      })
      .catch(() => {
        // ignore network errors
      });

    return () => {
      cancelled = true;
    };
  }, [activeCity?.slug]);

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

  const confirmSuggestedCity = () => {
    if (!suggestedCity) return;
    const slug = suggestedCity.slug;
    try {
      localStorage.setItem(CITY_PROMPT_KEY, slug);
    } catch {
      // ignore
    }
    setSuggestedCity(null);
    router.push(`/${slug}/usd`);
  };

  const dismissSuggestedCity = (openPicker: boolean) => {
    try {
      localStorage.setItem(CITY_PROMPT_KEY, 'dismissed');
    } catch {
      // ignore
    }
    setSuggestedCity(null);
    if (openPicker) setOpen(true);
  };

  return (
    <div ref={containerRef} className="relative flex items-center">
      <nav
        aria-label="Вибір міста"
        className="flex items-center gap-0.5 rounded-xl border border-kr-border bg-kr-surface-muted p-1"
      >
        <div className="hidden items-center gap-0.5 xl:flex">
          {topCities.map((city) => {
            const isActive = activeCity?.slug === city.slug;
            return (
              <Link
                key={city.slug}
                href={`/${city.slug}/usd`}
                onClick={() => {
                  try {
                    localStorage.setItem(CITY_PROMPT_KEY, city.slug);
                  } catch {
                    // ignore
                  }
                  setSuggestedCity(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition ${
                  isActive
                    ? 'bg-kr-surface font-semibold text-kr-accent shadow-xs'
                    : 'text-kr-muted hover:bg-kr-surface/60 hover:text-kr-text'
                }`}
              >
                {city.nameUk}
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setSuggestedCity(null);
            setOpen((v) => !v);
          }}
          aria-expanded={open}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition ${
            open
              ? 'bg-kr-surface text-kr-accent shadow-xs'
              : 'text-kr-text hover:bg-kr-surface/70'
          }`}
        >
          <span className="xl:hidden">
            {activeCity ? activeCity.nameUk : suggestedCity ? suggestedCity.nameUk : 'Обрати місто'}
          </span>
          <span className="hidden xl:inline">Усі міста</span>
          <span className="font-mono text-xs text-kr-muted">({cities.length})</span>
          <ChevronDown
            className={`h-4 w-4 text-kr-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </nav>

      {/* Автовизначення міста — поповер підтвердження «Ваше місто — ...?» */}
      {suggestedCity && !open && (
        <div
          role="dialog"
          aria-label="Підтвердження міста"
          className="kr-card kr-dropdown-in absolute top-full right-0 z-50 mt-2.5 w-76 rounded-2xl p-4 text-kr-text"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-kr-text">
                Ваше місто — {suggestedCity.nameUk}?
              </p>
              <p className="mt-1 text-xs text-kr-muted">
                Покажемо курси й каси саме тут
              </p>
            </div>
            <button
              type="button"
              onClick={() => dismissSuggestedCity(false)}
              aria-label="Закрити"
              className="cursor-pointer rounded-lg p-1 text-kr-muted hover:bg-kr-surface-hover hover:text-kr-text"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={confirmSuggestedCity}
              className="cursor-pointer rounded-xl bg-kr-primary px-3 py-2 text-sm font-semibold text-kr-primary-ink transition hover:opacity-90"
            >
              Так
            </button>
            <button
              type="button"
              onClick={() => dismissSuggestedCity(true)}
              className="cursor-pointer rounded-xl border border-kr-border bg-kr-bg px-3 py-2 text-sm font-semibold text-kr-text transition hover:border-kr-accent hover:text-kr-accent"
            >
              Інше місто
            </button>
          </div>
        </div>
      )}

      {open && (
        <div className="kr-card kr-dropdown-in absolute top-full right-0 z-50 mt-2.5 w-76 overflow-hidden rounded-2xl sm:w-84">
          <div className="border-b border-kr-border p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-kr-muted" />
              <input
                ref={inputRef}
                type="text"
                aria-label="Пошук міста"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Пошук міста..."
                className="w-full rounded-xl border border-kr-border bg-kr-bg py-2 pr-8 pl-9 text-sm text-kr-text outline-none placeholder:text-kr-muted focus:border-kr-accent"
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
            </div>
          </div>

          <div className="kr-scroll-fade-b max-h-76 overflow-y-auto divide-y divide-kr-border/60 pb-4">
            {filteredCities.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-kr-muted">
                Місто «{query}» ще не додано.
              </p>
            ) : (
              filteredCities.map((city) => {
                const isActive = activeCity?.slug === city.slug;
                return (
                  <Link
                    key={city.slug}
                    href={`/${city.slug}/usd`}
                    onClick={() => {
                      try {
                        localStorage.setItem(CITY_PROMPT_KEY, city.slug);
                      } catch {
                        // ignore
                      }
                      setOpen(false);
                    }}
                    className={`flex items-center justify-between px-4 py-2.5 text-sm transition ${
                      isActive
                        ? 'bg-kr-accent-soft font-semibold text-kr-accent'
                        : 'font-medium text-kr-text hover:bg-kr-surface-hover'
                    }`}
                  >
                    <span>{city.nameUk}</span>
                    <span className="font-mono text-xs tabular-nums text-kr-muted">
                      {city.branchCount} кас
                    </span>
                  </Link>
                );
              })
            )}
          </div>

          <div className="border-t border-kr-border bg-kr-bg p-2.5">
            <Link
              href="/cities"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold text-kr-accent transition hover:bg-kr-surface"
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
