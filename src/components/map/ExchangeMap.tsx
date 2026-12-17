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

  const validItems = items.filter(
    (item) =>
      Number.isFinite(item.branch.lat) &&
      Number.isFinite(item.branch.lng) &&
      Number.isFinite(item.effectiveRate)
  );

  const safeCenterLat = Number.isFinite(centerLat) ? centerLat : 50.4501;
  const safeCenterLng = Number.isFinite(centerLng) ? centerLng : 30.5234;
  const safeZoom = Number.isFinite(zoom) ? zoom : 12;

  useEffect(() => {
    if (!containerRef.current || mapRef.current || validItems.length === 0) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OPENFREEMAP_STYLE,
      center: [safeCenterLng, safeCenterLat],
      zoom: safeZoom,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [safeCenterLat, safeCenterLng, safeZoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ center: [safeCenterLng, safeCenterLat], zoom: safeZoom, duration: 500 });
  }, [safeCenterLat, safeCenterLng, safeZoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const m of markersRef.current) {
      m.remove();
    }
    markersRef.current = [];

    for (const item of validItems) {
      const isSelected = item.branch.id === selectedBranchId;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = [
        'cursor-pointer rounded-full px-3 py-1 font-mono text-xs font-bold tabular-nums shadow-md transition-transform border',
        isSelected
          ? 'z-30 scale-115 bg-[#0E1A16] text-[#C8F169] border-[#C8F169] ring-4 ring-[#C8F169]/30'
          : item.isBestTier
            ? 'z-20 bg-[#0F4C3A] text-[#C8F169] border-[#0E1A16] hover:scale-105'
            : 'z-10 bg-white text-[#0E1A16] border-[#D4D1C5] hover:border-[#0E1A16] hover:scale-105',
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

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedBranchId) return;
    const found = items.find((i) => i.branch.id === selectedBranchId);
    if (found && Number.isFinite(found.branch.lat) && Number.isFinite(found.branch.lng)) {
      map.easeTo({
        center: [found.branch.lng, found.branch.lat],
        zoom: Math.max(map.getZoom(), 14),
        duration: 450,
      });
    }
  }, [selectedBranchId, items]);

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

  const selectedItem = validItems.find((i) => i.branch.id === selectedBranchId) ?? null;

  if (validItems.length === 0) {
    return null;
  }

  return (
    <div className="relative h-full min-h-[480px] w-full overflow-hidden rounded-3xl border border-[#E4E2D9] bg-[#EFECE3] shadow-[0_8px_28px_rgba(14,26,22,0.06)]">
      <div ref={containerRef} className="h-full w-full" />

      {/* Top overlay legend */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0E1A16]/92 px-3 py-1 text-[11px] font-bold text-[#C8F169] shadow-sm backdrop-blur">
          <span className="h-2 w-2 rounded-full bg-[#C8F169]" />
          Топ {currencyCode} • {validItems.length} точок
        </span>
      </div>

      {/* Selected branch floating card */}
      {selectedItem && (
        <div className="absolute right-3.5 bottom-3.5 left-3.5 z-30 rounded-2xl border border-[#1E332B] bg-[#0E1A16]/96 p-4 text-[#F6F5F0] shadow-2xl backdrop-blur">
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
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-extrabold text-white">
                        {branch.networkName}
                      </span>
                      {branch.isVerified && (
                        <ShieldCheck className="h-4 w-4 shrink-0 text-[#C8F169]" />
                      )}
                    </div>
                    <p className="truncate text-xs text-[#C9D2CE]">{branch.addressUk}</p>
                    {branch.landmarkUk && (
                      <p className="truncate text-[11px] text-[#8C9A94]">{branch.landmarkUk}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectBranch(null)}
                    className="cursor-pointer rounded-lg p-1 text-[#8C9A94] hover:bg-white/10 hover:text-white"
                    aria-label="Закрити"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#9BA8A2]">
                      {operation === 'buy' ? 'Продаж валюти' : 'Купівля валюти'}{' '}
                      {isWholesaleApplied ? '• Опт' : '• Роздріб'}
                    </span>
                    <span className="font-mono text-2xl font-extrabold tabular-nums text-[#C8F169]">
                      {formatRate(effectiveRate)} ₴
                    </span>
                  </div>
                  <div className="text-right text-xs">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        openInfo.isOpen
                          ? 'bg-[#C8F169]/15 text-[#C8F169]'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {openInfo.isOpen ? `Відчинено (${openInfo.todayHours})` : 'Зачинено'}
                    </span>
                    <div className="mt-1 flex items-center justify-end gap-2 text-[11px] text-[#9BA8A2]">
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
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C8F169] px-3 py-2 text-xs font-extrabold text-[#0E1A16] transition hover:bg-[#d6f788]"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Маршрут
                  </a>
                  <Link
                    href={`/${branch.citySlug}/branch/${branch.slug}`}
                    onClick={() =>
                      trackBranchEvent(branch.id, 'view_branch', branch.citySlug)
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/15"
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
