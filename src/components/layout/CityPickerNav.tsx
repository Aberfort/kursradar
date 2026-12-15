'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, ChevronDown, MapPin, Search, X } from 'lucide-react';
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

  // Визначаємо активне місто з URL (/kyiv/usd, /uk/odesa/eur тощо)
  const activeCity = useMemo(() => {
    const segments = pathname.split('/').filter(Boolean);
    return sortedCities.find((c) => segments.includes(c.slug)) ?? null;
  }, [pathname, sortedCities]);

  // Топ-4 міста для швидких пілюль у шапці (якщо активне місто не в топ-4 — показуємо його 4-м)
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
        className="flex items-center gap-1 rounded-full border border-[#E4E2D9] bg-white p-1 shadow-[0_1px_2px_rgba(14,26,22,0.04)]"
      >
        {/* Топ-4 швидкі міста на десктопі */}
        <div className="hidden items-center gap-1 lg:flex">
          {topCities.map((city) => {
            const isActive = activeCity?.slug === city.slug;
            return (
              <Link
                key={city.slug}
                href={`/${city.slug}/usd`}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap transition xl:text-sm ${
                  isActive
                    ? 'bg-[#0E1A16] text-[#C8F169]'
                    : 'text-[#3F4A45] hover:bg-[#F6F5F0] hover:text-[#0E1A16]'
                }`}
              >
                <MapPin className="h-3.5 w-3.5 opacity-75" />
                {city.nameUk}
              </Link>
            );
          })}
        </div>

        {/* Кнопка вибору з усіх міст (на мобільному/планшеті — головний селектор) */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition sm:text-sm ${
            open
              ? 'bg-[#0E1A16] text-[#C8F169]'
              : 'bg-[#F6F5F0] text-[#0E1A16] hover:bg-[#EFECE3]'
          }`}
        >
          <MapPin className="h-3.5 w-3.5 lg:hidden" />
          <span className="lg:hidden">
            {activeCity ? activeCity.nameUk : 'Обрати місто'}
          </span>
          <span className="hidden lg:inline">Усі міста</span>
          <span className="font-mono text-[11px] opacity-75">({cities.length})</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </nav>

      {/* Випадаючий пошук міст */}
      {open && (
        <div className="absolute top-full right-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-[#E4E2D9] bg-white shadow-2xl sm:w-80">
          <div className="border-b border-[#EFECE3] p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7F8D87]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Пошук міста..."
                className="w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] py-2 pr-8 pl-9 text-sm text-[#0E1A16] outline-none placeholder:text-[#7F8D87] focus:border-[#0E1A16] focus:bg-white"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Очистити пошук"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#7F8D87] hover:text-[#0E1A16]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto p-1.5">
            {filteredCities.length === 0 ? (
              <p className="px-3 py-5 text-center text-xs text-[#5A6560]">
                Місто «{query}» ще не додано. Напишіть нам — підключимо!
              </p>
            ) : (
              filteredCities.map((city) => {
                const isActive = activeCity?.slug === city.slug;
                return (
                  <Link
                    key={city.slug}
                    href={`/${city.slug}/usd`}
                    onClick={() => setOpen(false)}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                      isActive
                        ? 'bg-[#0E1A16] font-bold text-[#C8F169]'
                        : 'font-semibold text-[#0E1A16] hover:bg-[#F6F5F0]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 opacity-75" />
                      {city.nameUk}
                    </span>
                    <span
                      className={`font-mono text-xs ${
                        isActive ? 'text-[#C8F169]/80' : 'text-[#5A6560]'
                      }`}
                    >
                      {city.branchCount} кас
                    </span>
                  </Link>
                );
              })
            )}
          </div>

          <div className="border-t border-[#EFECE3] bg-[#F6F5F0] p-2">
            <Link
              href="/cities"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-extrabold text-[#0F4C3A] transition hover:bg-white"
            >
              <span>Каталог усіх міст і курсів</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
