'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { ExternalLink, Navigation, ShieldCheck, X } from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';
import type { BranchWithRatesDTO } from '@/lib/data/repository';
import { formatDistance, formatFreshnessUk, isBranchOpenNow } from '@/lib/geo';
import { trackBranchEvent } from '@/lib/analytics-client';
import { formatRate } from '@/lib/utils';

export interface MapBranchItem {
  branch: BranchWithRatesDTO;
  effectiveRate: number;
  isWholesaleApplied: boolean;
  isBestTier: boolean;
}

interface ExchangeMapProps {
  centerLat: number;
  centerLng: number;
  zoom: number;
  items: MapBranchItem[];
  currencyCode: CurrencyCode;
  operation: 'buy' | 'sell';
  selectedBranchId: number | null;
  onSelectBranch: (branchId: number | null) => void;
  userLocation: { lat: number; lng: number } | null;
}

const OPENFREEMAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

export function ExchangeMap({
  centerLat,
  centerLng,
  zoom,
  items,
  currencyCode,
  operation,
  selectedBranchId,
  onSelectBranch,
  userLocation,
}: ExchangeMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OPENFREEMAP_STYLE,
      center: [centerLng, centerLat],
      zoom,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [centerLat, centerLng, zoom]);

  // Smooth recenter if city changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ center: [centerLng, centerLat], zoom, duration: 500 });
  }, [centerLat, centerLng, zoom]);

  // Render branch rate pill markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const m of markersRef.current) {
      m.remove();
    }
    markersRef.current = [];

    for (const item of items) {
      const isSelected = item.branch.id === selectedBranchId;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = [
        'cursor-pointer rounded-full px-2.5 py-1 text-xs font-bold shadow-md transition-transform border',
        isSelected
          ? 'z-30 scale-115 bg-slate-900 text-white border-white ring-2 ring-emerald-400'
          : item.isBestTier
            ? 'z-20 bg-emerald-600 text-white border-emerald-200 hover:scale-105'
            : 'z-10 bg-white text-slate-900 border-slate-300 hover:scale-105',
      ].join(' ');
      el.textContent = `${formatRate(item.effectiveRate)} ₴`;
      el.title = `${item.branch.networkName} — ${item.branch.addressUk}`;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectBranch(item.branch.id);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([item.branch.lng, item.branch.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [items, selectedBranchId, onSelectBranch]);

  // Fly to selected branch
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedBranchId) return;
    const found = items.find((i) => i.branch.id === selectedBranchId);
    if (found) {
      map.easeTo({
        center: [found.branch.lng, found.branch.lat],
        zoom: Math.max(map.getZoom(), 14),
        duration: 450,
      });
    }
  }, [selectedBranchId, items]);

  // User GPS marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }

    if (userLocation) {
      const dot = document.createElement('div');
      dot.className =
        'h-4 w-4 rounded-full bg-blue-600 border-2 border-white shadow-lg ring-4 ring-blue-500/30';
      userMarkerRef.current = new maplibregl.Marker({ element: dot })
        .setLngLat([userLocation.lng, userLocation.lat])
        .addTo(map);

      map.easeTo({
        center: [userLocation.lng, userLocation.lat],
        zoom: 13.5,
        duration: 600,
      });
    }
  }, [userLocation]);

  const selectedItem = items.find((i) => i.branch.id === selectedBranchId) ?? null;

  return (
    <div className="relative h-full min-h-[460px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
      <div ref={containerRef} className="h-full w-full" />

      {/* Legend */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5">
        <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-sm ring-1 ring-slate-200">
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-600" />
          Топ курс ({currencyCode})
        </span>
        <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-slate-600 shadow-sm ring-1 ring-slate-200">
          OpenFreeMap
        </span>
      </div>

      {/* Selected branch bottom sheet */}
      {selectedItem && (
        <div className="absolute right-3 bottom-3 left-3 z-30 rounded-xl border border-slate-200 bg-white/98 p-4 shadow-xl backdrop-blur">
          {(() => {
            const { branch, effectiveRate, isWholesaleApplied } = selectedItem;
            const rateObj = branch.rates.find((r) => r.currencyCode === currencyCode);
            const openInfo = isBranchOpenNow(branch.workingHours);
            const fresh = rateObj ? formatFreshnessUk(rateObj.updatedAt) : null;
            const distLabel = formatDistance(branch.distanceMeters);
            const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${branch.lat},${branch.lng}`;

            return (
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-900">{branch.networkName}</span>
                      {branch.isVerified && (
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      )}
                    </div>
                    <p className="text-sm text-slate-600">{branch.addressUk}</p>
                    {branch.landmarkUk && (
                      <p className="text-xs text-slate-500">{branch.landmarkUk}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectBranch(null)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    aria-label="Закрити"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                  <div>
                    <span className="block text-[11px] font-medium text-slate-500">
                      {operation === 'buy' ? 'Продаж валюти' : 'Купівля валюти'}{' '}
                      {isWholesaleApplied ? '(Опт)' : '(Роздріб)'}
                    </span>
                    <span className="text-xl font-extrabold text-emerald-700">
                      {formatRate(effectiveRate)} ₴
                    </span>
                  </div>
                  <div className="text-right text-xs text-slate-600">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 font-medium ${
                        openInfo.isOpen
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {openInfo.isOpen ? `Відчинено (${openInfo.todayHours})` : 'Зачинено'}
                    </span>
                    <div className="mt-1 flex items-center justify-end gap-2 text-[11px] text-slate-500">
                      {distLabel && <span>📍 {distLabel}</span>}
                      {fresh && <span>🕒 {fresh.label}</span>}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <a
                    href={gmapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackBranchEvent(branch.id, 'open_route', branch.citySlug)
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Маршрут
                  </a>
                  <Link
                    href={`/${branch.citySlug}/branch/${branch.slug}`}
                    onClick={() =>
                      trackBranchEvent(branch.id, 'view_branch', branch.citySlug)
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Детальніше
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
