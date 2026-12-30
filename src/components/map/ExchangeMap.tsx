'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Building2, ExternalLink, Navigation, X } from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';
import type { BankBranchDTO, BenchmarkDTO, BranchWithRatesDTO } from '@/lib/data/repository';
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
  hoveredBranchId?: number | null;
  onSelectBranch: (branchId: number | null) => void;
  userLocation: { lat: number; lng: number } | null;
  bankBranches?: BankBranchDTO[];
  benchmarks?: BenchmarkDTO[];
}

const OPENFREEMAP_LIGHT_STYLE = 'https://tiles.openfreemap.org/styles/positron';
const OPENFREEMAP_DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';

function getCurrentTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/** Генерує GeoJSON для концентричних радарних кілець 1, 3, 5 км навколо центру */
function buildRadarRingsGeoJson(lat: number, lng: number) {
  const radiiKm = [1, 3, 5];
  const steps = 64;
  const lineFeatures = radiiKm.map((km) => {
    const coords: [number, number][] = [];
    const latRad = (lat * Math.PI) / 180;
    const dLat = km / 111.32;
    const dLng = km / (111.32 * Math.cos(latRad));
    for (let i = 0; i <= steps; i++) {
      const angle = (i / steps) * 2 * Math.PI;
      coords.push([lng + dLng * Math.cos(angle), lat + dLat * Math.sin(angle)]);
    }
    return {
      type: 'Feature' as const,
      properties: { label: `${km} км` },
      geometry: { type: 'LineString' as const, coordinates: coords },
    };
  });

  const labelFeatures = radiiKm.map((km) => {
    const dLat = km / 111.32;
    return {
      type: 'Feature' as const,
      properties: { label: `${km} км` },
      geometry: { type: 'Point' as const, coordinates: [lng, lat + dLat] },
    };
  });

  return {
    lines: { type: 'FeatureCollection' as const, features: lineFeatures },
    labels: { type: 'FeatureCollection' as const, features: labelFeatures },
  };
}

export function ExchangeMap({
  centerLat,
  centerLng,
  zoom,
  items,
  currencyCode,
  operation,
  selectedBranchId,
  hoveredBranchId = null,
  onSelectBranch,
  userLocation,
  bankBranches = [],
  benchmarks = [],
}: ExchangeMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const bankMarkersRef = useRef<maplibregl.Marker[]>([]);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const [showBanks, setShowBanks] = useState(false);
  const [selectedBankBranch, setSelectedBankBranch] = useState<BankBranchDTO | null>(null);

  const validItems = items.filter(
    (item) =>
      Number.isFinite(item.branch.lat) &&
      Number.isFinite(item.branch.lng) &&
      Number.isFinite(item.effectiveRate)
  );

  const safeCenterLat = Number.isFinite(centerLat) ? centerLat : 50.4501;
  const safeCenterLng = Number.isFinite(centerLng) ? centerLng : 30.5234;
  const safeZoom = Number.isFinite(zoom) ? zoom : 12;

  const ringLat = userLocation?.lat ?? safeCenterLat;
  const ringLng = userLocation?.lng ?? safeCenterLng;

  useEffect(() => {
    if (!containerRef.current || mapRef.current || validItems.length === 0) return;

    const initialTheme = getCurrentTheme();
    const map = new maplibregl.Map({
      container: containerRef.current,
      style:
        initialTheme === 'dark' ? OPENFREEMAP_DARK_STYLE : OPENFREEMAP_LIGHT_STYLE,
      center: [safeCenterLng, safeCenterLat],
      zoom: safeZoom,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    const attachRadarLayers = () => {
      const dark = getCurrentTheme() === 'dark';
      const accentColor = dark ? '#22C55E' : '#047857';
      const haloColor = dark ? '#0B0F0E' : '#FFFFFF';
      const geo = buildRadarRingsGeoJson(ringLat, ringLng);

      if (!map.getSource('radar-rings')) {
        map.addSource('radar-rings', { type: 'geojson', data: geo.lines });
        map.addLayer({
          id: 'radar-rings-line',
          type: 'line',
          source: 'radar-rings',
          paint: {
            'line-color': accentColor,
            'line-opacity': dark ? 0.32 : 0.4,
            'line-width': 1,
            'line-dasharray': [4, 4],
          },
        });
      }
      if (!map.getSource('radar-ring-labels')) {
        map.addSource('radar-ring-labels', { type: 'geojson', data: geo.labels });
        map.addLayer({
          id: 'radar-ring-labels-text',
          type: 'symbol',
          source: 'radar-ring-labels',
          layout: {
            'text-field': ['get', 'label'],
            'text-size': 10,
            'text-offset': [0, -0.6],
            'text-allow-overlap': true,
          },
          paint: {
            'text-color': accentColor,
            'text-halo-color': haloColor,
            'text-halo-width': 1.5,
          },
        });
      }
    };

    map.on('style.load', attachRadarLayers);

    const handleThemeChange = (e: Event) => {
      const next = (e as CustomEvent<'light' | 'dark'>).detail;
      map.setStyle(
        next === 'dark' ? OPENFREEMAP_DARK_STYLE : OPENFREEMAP_LIGHT_STYLE
      );
    };
    window.addEventListener('kr-theme-change', handleThemeChange);

    mapRef.current = map;

    return () => {
      window.removeEventListener('kr-theme-change', handleThemeChange);
      map.remove();
      mapRef.current = null;
    };
  }, [safeCenterLat, safeCenterLng, safeZoom]);

  // Оновлюємо центр радарних кілець при зміні міста або геолокації
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const geo = buildRadarRingsGeoJson(ringLat, ringLng);
    const linesSrc = map.getSource('radar-rings') as maplibregl.GeoJSONSource | undefined;
    const labelsSrc = map.getSource('radar-ring-labels') as maplibregl.GeoJSONSource | undefined;
    if (linesSrc) linesSrc.setData(geo.lines);
    if (labelsSrc) labelsSrc.setData(geo.labels);
  }, [ringLat, ringLng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ center: [safeCenterLng, safeCenterLat], zoom: safeZoom, duration: 400 });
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
      const isHovered = item.branch.id === hoveredBranchId;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = [
        'cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold tabular-nums transition-all duration-150 border shadow-xs',
        isSelected
          ? 'z-30 scale-115 bg-kr-accent text-kr-accent-ink border-kr-accent shadow-md'
          : isHovered
            ? 'z-30 scale-110 bg-kr-primary text-kr-primary-ink border-kr-primary shadow-md'
            : item.isBestTier
              ? 'z-20 bg-kr-surface text-kr-accent border-kr-accent hover:scale-105'
              : 'z-10 bg-kr-surface text-kr-text border-kr-border hover:border-kr-accent hover:scale-105',
      ].join(' ');
      el.textContent = item.isBestTier
        ? `◎ ${formatRate(item.effectiveRate)}`
        : `${formatRate(item.effectiveRate)}`;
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
  }, [items, selectedBranchId, hoveredBranchId, onSelectBranch]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedBranchId) return;
    const found = items.find((i) => i.branch.id === selectedBranchId);
    if (found && Number.isFinite(found.branch.lat) && Number.isFinite(found.branch.lng)) {
      map.easeTo({
        center: [found.branch.lng, found.branch.lat],
        zoom: Math.max(map.getZoom(), 14),
        duration: 400,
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
        'h-3.5 w-3.5 rounded-full bg-kr-accent border-2 border-kr-bg ring-4 ring-kr-accent/25';
      userMarkerRef.current = new maplibregl.Marker({ element: dot })
        .setLngLat([userLocation.lng, userLocation.lat])
        .addTo(map);

      map.easeTo({
        center: [userLocation.lng, userLocation.lat],
        zoom: 13.2,
        duration: 500,
      });
    }
  }, [userLocation]);

  // Шар банківських відділень (вмикається перемикачем "+ Банки")
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    bankMarkersRef.current.forEach((m) => m.remove());
    bankMarkersRef.current = [];

    if (!showBanks || bankBranches.length === 0) return;

    for (const b of bankBranches) {
      if (!Number.isFinite(b.lat) || !Number.isFinite(b.lng)) continue;
      const isSelected = selectedBankBranch?.id === b.id;
      const el = document.createElement('button');
      el.type = 'button';
      el.title = `${b.bankName} — ${b.addressUk}`;
      el.className = isSelected
        ? 'rounded-md border border-sky-400 bg-sky-500 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-950 shadow-md cursor-pointer'
        : 'rounded-lg border border-kr-accent/60 bg-kr-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-kr-accent shadow-xs hover:border-kr-accent cursor-pointer';
      el.textContent =
        b.bankKey === 'privatbank'
          ? 'Приват'
          : b.bankKey === 'raiffeisen'
            ? 'Райф'
            : b.bankKey === 'pumb'
              ? 'ПУМБ'
              : 'ОТП';
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onSelectBranch(null);
        setSelectedBankBranch(b);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([b.lng, b.lat])
        .addTo(map);
      bankMarkersRef.current.push(marker);
    }
  }, [showBanks, bankBranches, selectedBankBranch, onSelectBranch]);

  const selectedItem = validItems.find((i) => i.branch.id === selectedBranchId) ?? null;

  if (validItems.length === 0) {
    return null;
  }

  return (
    <div className="kr-card relative h-full min-h-[480px] w-full overflow-hidden rounded-2xl">
      <div ref={containerRef} className="h-full w-full" />

      {/* Top overlay legend + bank layer toggle */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5">
        <span className="pointer-events-none inline-flex items-center gap-1.5 rounded-xl border border-kr-border bg-kr-surface/95 px-3 py-1.5 font-mono text-xs font-semibold text-kr-text shadow-xs">
          <span className="text-kr-accent">◎</span>
          {currencyCode} • {validItems.length} обмінників
        </span>
        {bankBranches.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setShowBanks((prev) => {
                if (prev) setSelectedBankBranch(null);
                return !prev;
              });
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold shadow-xs transition ${
              showBanks
                ? 'border-kr-primary bg-kr-primary text-kr-primary-ink'
                : 'border-kr-border bg-kr-surface/95 text-kr-muted hover:border-kr-accent hover:text-kr-text'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            {showBanks ? `Банки (${bankBranches.length})` : `+ Банки (${bankBranches.length})`}
          </button>
        )}
      </div>

      {/* Selected bank branch panel */}
      {!selectedItem && selectedBankBranch && (
        <div className="kr-card absolute right-3 bottom-3 left-3 z-30 rounded-2xl p-4 text-kr-text">
          {(() => {
            const bankRate = benchmarks.find(
              (b) => b.providerKey === selectedBankBranch.bankKey && b.currencyCode === currencyCode
            );
            const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${selectedBankBranch.lat},${selectedBankBranch.lng}`;
            return (
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-kr-accent">
                      <Building2 className="h-3.5 w-3.5" />
                      {selectedBankBranch.bankName} (відділення банку)
                    </div>
                    <p className="mt-0.5 truncate text-sm font-bold text-kr-text">
                      {selectedBankBranch.addressUk}
                    </p>
                    {selectedBankBranch.workingHours && (
                      <p className="mt-0.5 font-mono text-[11px] text-kr-muted">
                        {selectedBankBranch.workingHours}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBankBranch(null)}
                    className="cursor-pointer rounded-md p-1 text-kr-muted hover:bg-kr-surface-hover hover:text-kr-text"
                    aria-label="Закрити"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {bankRate && (
                  <div className="mt-3 flex items-center justify-between border-y border-kr-border py-2 font-mono text-xs tabular-nums">
                    <span className="text-kr-muted">Курс каси ({currencyCode}):</span>
                    <span className="font-bold text-kr-text">
                      {formatRate(bankRate.buyRate)} / {formatRate(bankRate.sellRate)} ₴
                    </span>
                  </div>
                )}

                <div className="mt-3 flex items-center gap-2">
                  <a
                    href={gmapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-kr-accent px-3 py-2 text-xs font-bold text-kr-accent-ink transition hover:opacity-90"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Маршрут
                  </a>
                  <Link
                    href="/banks"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-kr-border bg-kr-bg px-3 py-2 text-xs font-semibold text-kr-text transition hover:border-kr-text"
                  >
                    Усі банки
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Selected branch panel */}
      {selectedItem && (
        <div className="kr-card absolute right-3 bottom-3 left-3 z-30 rounded-2xl p-4 text-kr-text">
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
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-kr-text">
                        {branch.networkName}
                      </span>
                      {branch.nbuRegistryVerified && (
                        <span className="font-mono text-[10px] font-semibold text-kr-accent">
                          НБУ
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-kr-muted">{branch.addressUk}</p>
                    {branch.landmarkUk && (
                      <p className="truncate text-[11px] text-kr-muted">{branch.landmarkUk}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectBranch(null)}
                    className="cursor-pointer rounded-md p-1 text-kr-muted hover:bg-kr-surface-hover hover:text-kr-text"
                    aria-label="Закрити"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-y border-kr-border py-2.5">
                  <div>
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-kr-muted">
                      {operation === 'buy' ? 'Продаж валюти' : 'Купівля валюти'}{' '}
                      {isWholesaleApplied ? '• Опт' : '• Роздріб'}
                    </span>
                    <span className="font-mono text-2xl font-bold tabular-nums text-kr-accent">
                      {formatRate(effectiveRate)} ₴
                    </span>
                  </div>
                  <div className="text-right text-xs">
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        openInfo.isOpen ? 'text-kr-accent' : 'text-kr-danger'
                      }`}
                    >
                      {openInfo.isOpen ? `Відчинено (${openInfo.todayHours})` : 'Зачинено'}
                    </span>
                    <div className="mt-0.5 flex items-center justify-end gap-2 font-mono text-[11px] text-kr-muted">
                      {distLabel && <span>{distLabel}</span>}
                      {fresh && <span>{fresh.label}</span>}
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
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-kr-accent px-3 py-2 text-xs font-bold text-kr-accent-ink transition hover:opacity-90"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Маршрут
                  </a>
                  <Link
                    href={`/${branch.citySlug}/branch/${branch.slug}`}
                    onClick={() =>
                      trackBranchEvent(branch.id, 'view_branch', branch.citySlug)
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-kr-border bg-kr-bg px-3 py-2 text-xs font-semibold text-kr-text transition hover:border-kr-text"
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
