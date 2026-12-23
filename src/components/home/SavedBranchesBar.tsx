'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Star, X } from 'lucide-react';
import { formatRate } from '@/lib/utils';

const FAVORITES_KEY = 'kursradar_fav_branches_v1';

export interface SavedBranchSnapshot {
  id: number;
  citySlug: string;
  cityNameUk: string;
  slug: string;
  networkName: string;
  addressUk: string;
  usdBuy: number | null;
  usdSell: number | null;
}

export function SavedBranchesBar({
  branches,
}: {
  branches: SavedBranchSnapshot[];
}) {
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        setFavoriteIds(parsed.filter((x): x is number => typeof x === 'number'));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const saved = favoriteIds
    .map((id) => branches.find((b) => b.id === id))
    .filter((b): b is SavedBranchSnapshot => Boolean(b));

  if (saved.length === 0) return null;

  const removeFavorite = (id: number) => {
    const next = favoriteIds.filter((x) => x !== id);
    setFavoriteIds(next);
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <section className="rounded-md border border-kr-border bg-kr-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 border-b border-kr-border pb-3">
        <div className="flex items-center gap-2">
          <Star className="h-4 w-4 fill-kr-accent text-kr-accent" />
          <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-kr-text">
            Ваші збережені каси ({saved.length})
          </h2>
        </div>
        <span className="font-mono text-[11px] text-kr-muted">USD купівля / продаж</span>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {saved.map((b) => (
          <div
            key={b.id}
            className="flex items-center justify-between gap-3 rounded-md border border-kr-border bg-kr-bg px-3.5 py-2.5"
          >
            <Link
              href={`/${b.citySlug}/branch/${b.slug}`}
              className="min-w-0 flex-1 group"
            >
              <p className="truncate text-xs font-bold text-kr-text group-hover:text-kr-accent">
                {b.networkName}
              </p>
              <p className="truncate text-[11px] text-kr-muted">
                {b.cityNameUk} • {b.addressUk}
              </p>
            </Link>

            <div className="flex shrink-0 items-center gap-2">
              {b.usdBuy != null && b.usdSell != null ? (
                <span className="font-mono text-xs font-bold tabular-nums text-kr-text">
                  {formatRate(b.usdBuy)} /{' '}
                  <span className="text-kr-accent">{formatRate(b.usdSell)}</span>
                </span>
              ) : (
                <span className="font-mono text-xs text-kr-muted">—</span>
              )}
              <button
                type="button"
                onClick={() => removeFavorite(b.id)}
                aria-label={`Видалити ${b.networkName} зі збережених`}
                className="cursor-pointer rounded-md p-1 text-kr-muted transition hover:bg-kr-surface hover:text-kr-danger"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
