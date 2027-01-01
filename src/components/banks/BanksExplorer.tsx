'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Building2, Clock, ExternalLink, MapPin, Navigation } from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';
import type { BankBranchDTO, BenchmarkDTO, CityDTO } from '@/lib/data/repository';
import { formatRate } from '@/lib/utils';

interface CityBestExchanger {
  citySlug: string;
  rates: Partial<Record<CurrencyCode, { bestBuy: number; bestSell: number; branchCount: number }>>;
}

interface BanksExplorerProps {
  benchmarks: BenchmarkDTO[];
  bankBranches: BankBranchDTO[];
  cities: CityDTO[];
  cityBestExchangers: CityBestExchanger[];
}

const CURRENCIES: Array<{ code: CurrencyCode; label: string; symbol: string }> = [
  { code: 'USD', label: 'Долар США', symbol: '$' },
  { code: 'EUR', label: 'Євро', symbol: '€' },
  { code: 'PLN', label: 'Польський злотий', symbol: 'zł' },
  { code: 'GBP', label: 'Фунт стерлінгів', symbol: '£' },
  { code: 'CHF', label: 'Швейцарський франк', symbol: '₣' },
];

const BANK_PROVIDERS = [
  { key: 'privatbank', branchKey: 'privatbank', name: 'ПриватБанк', type: 'Готівка в касі' },
  { key: 'privatbank_card', branchKey: 'privatbank', name: 'ПриватБанк', type: 'Картковий' },
  { key: 'monobank', branchKey: null, name: 'Monobank', type: 'Картковий (онлайн)' },
  { key: 'pumb', branchKey: 'pumb', name: 'ПУМБ', type: 'Готівка в касі' },
  { key: 'raiffeisen', branchKey: 'raiffeisen', name: 'Райффайзен Банк', type: 'Готівка в касі' },
  { key: 'raiffeisen_card', branchKey: 'raiffeisen', name: 'Райффайзен (MyRaif)', type: 'Картковий' },
  { key: 'otpbank', branchKey: 'otpbank', name: 'ОТП Банк', type: 'Готівка в касі' },
] as const;

const BANK_FILTERS = [
  { key: 'all', label: 'Усі банки' },
  { key: 'privatbank', label: 'ПриватБанк' },
  { key: 'raiffeisen', label: 'Райффайзен' },
  { key: 'pumb', label: 'ПУМБ' },
  { key: 'otpbank', label: 'ОТП Банк' },
] as const;

const OPENFREEMAP_DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';

export function BanksExplorer({
  benchmarks,
  bankBranches,
  cities,
  cityBestExchangers,
}: BanksExplorerProps) {
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [citySlug, setCitySlug] = useState<string>('kyiv');
  const [bankFilter, setBankFilter] = useState<string>('all');
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const selectedCity = useMemo(
    () => cities.find((c) => c.slug === citySlug) ?? cities[0],
    [cities, citySlug]
  );

  const nbuRate = useMemo(
    () => benchmarks.find((b) => b.providerKey === 'nbu' && b.currencyCode === currency),
    [benchmarks, currency]
  );

  const bestExchanger = useMemo(() => {
    const cityEntry = cityBestExchangers.find((c) => c.citySlug === citySlug);
    return cityEntry?.rates[currency] ?? null;
  }, [cityBestExchangers, citySlug, currency]);

  const bankTableRows = useMemo(() => {
    return BANK_PROVIDERS.map((p) => {
      const rate = benchmarks.find(
        (b) => b.providerKey === p.key && b.currencyCode === currency
      );
      const branchCount = p.branchKey
        ? bankBranches.filter((b) => b.citySlug === citySlug && b.bankKey === p.branchKey).length
        : 0;
      return { ...p, rate, branchCount };
    }).filter((r) => Boolean(r.rate));
  }, [benchmarks, bankBranches, citySlug, currency]);

  const cityBankBranches = useMemo(() => {
    return bankBranches.filter(
      (b) => b.citySlug === citySlug && (bankFilter === 'all' || b.bankKey === bankFilter)
    );
  }, [bankBranches, citySlug, bankFilter]);

  const selectedBranch = useMemo(
    () => cityBankBranches.find((b) => b.id === selectedBranchId) ?? null,
    [cityBankBranches, selectedBranchId]
  );

  // Ініціалізація карти MapLibre
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current || !selectedCity) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: OPENFREEMAP_DARK_STYLE,
      center: [selectedCity.centerLng, selectedCity.centerLat],
      zoom: selectedCity.defaultZoom || 12,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => setMapReady(true));
    map.on('style.load', () => setMapReady(true));
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [selectedCity]);

  // Переліт на нове місто при зміні citySlug
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedCity) return;
    map.flyTo({
      center: [selectedCity.centerLng, selectedCity.centerLat],
      zoom: selectedCity.defaultZoom || 12,
      duration: 600,
    });
  }, [selectedCity]);

  // Оновлення маркерів банківських відділень
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const branch of cityBankBranches) {
      if (!Number.isFinite(branch.lat) || !Number.isFinite(branch.lng)) continue;
      const isSelected = branch.id === selectedBranchId;

      const el = document.createElement('button');
      el.type = 'button';
      el.title = `${branch.bankName} — ${branch.addressUk}`;
      el.className = isSelected
        ? 'flex items-center gap-1 rounded-md border border-kr-accent bg-kr-accent px-2 py-1 font-mono text-[11px] font-bold text-kr-accent-ink shadow-md cursor-pointer'
        : 'flex items-center gap-1 rounded-md border border-sky-400/60 bg-kr-surface px-2 py-1 font-mono text-[11px] font-semibold text-kr-text shadow-sm transition hover:border-kr-accent cursor-pointer';

      const shortName =
        branch.bankKey === 'privatbank'
          ? 'Приват'
          : branch.bankKey === 'raiffeisen'
            ? 'Райф'
            : branch.bankKey === 'pumb'
              ? 'ПУМБ'
              : 'ОТП';
      el.textContent = shortName;
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setSelectedBranchId(branch.id);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([branch.lng, branch.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [cityBankBranches, selectedBranchId]);

  // Переліт до вибраного відділення
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedBranch) return;
    map.flyTo({
      center: [selectedBranch.lng, selectedBranch.lat],
      zoom: 15,
      duration: 500,
    });
  }, [selectedBranch]);

  // Найкращий курс продажу серед банків (готівка) для порівняння з обмінником
  const bestBankCashSell = useMemo(() => {
    const cashBanks = bankTableRows.filter(
      (r) => !r.key.includes('card') && r.key !== 'monobank' && r.rate
    );
    if (cashBanks.length === 0) return null;
    return Math.min(...cashBanks.map((r) => r.rate!.sellRate));
  }, [bankTableRows]);

  const diffPer1000 =
    bestBankCashSell && bestExchanger
      ? Math.round((bestBankCashSell - bestExchanger.bestSell) * 1000)
      : null;

  return (
    <div className="space-y-8">
      {/* Панель вибору валюти та міста */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-kr-border bg-kr-surface p-4">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Валюта">
          {CURRENCIES.map((c) => {
            const active = currency === c.code;
            return (
              <button
                key={c.code}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCurrency(c.code)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition ${
                  active
                    ? 'bg-kr-accent text-kr-accent-ink'
                    : 'border border-kr-border bg-kr-bg text-kr-muted hover:text-kr-text'
                }`}
              >
                {c.code} {c.symbol}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="banks-city-select" className="text-xs font-medium text-kr-muted">
            Місто:
          </label>
          <select
            id="banks-city-select"
            value={citySlug}
            onChange={(e) => {
              setCitySlug(e.target.value);
              setSelectedBranchId(null);
            }}
            className="rounded-lg border border-kr-border bg-kr-bg px-3 py-1.5 text-xs font-semibold text-kr-text focus:border-kr-accent focus:outline-none"
          >
            {cities.map((c) => {
              const cnt = bankBranches.filter((b) => b.citySlug === c.slug).length;
              return (
                <option key={c.slug} value={c.slug}>
                  {c.nameUk} ({cnt})
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Порівняння Банки vs Обмінники */}
      {bestExchanger && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-kr-border bg-kr-surface p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
              НБУ офіційний ({currency})
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-kr-text">
              {nbuRate ? `${formatRate(nbuRate.buyRate)} ₴` : '—'}
            </div>
            <div className="mt-1 text-xs text-kr-muted">Довідковий курс Нацбанку</div>
          </div>

          <div className="rounded-xl border border-kr-accent/40 bg-kr-surface p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-kr-accent">
              Кращий обмінник ({selectedCity?.nameUk})
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-kr-text">
              {formatRate(bestExchanger.bestBuy)} / {formatRate(bestExchanger.bestSell)}
            </div>
            <Link
              href={`/${citySlug}/${currency.toLowerCase()}`}
              className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-kr-accent hover:underline"
            >
              Дивитись усі {bestExchanger.branchCount} обмінників
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <div className="rounded-xl border border-kr-border bg-kr-surface p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-kr-muted">
              Різниця на 1 000 {currency} (купівля у касі)
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-kr-text">
              {diffPer1000 !== null ? (
                <span className={diffPer1000 > 0 ? 'text-kr-accent' : 'text-kr-text'}>
                  {diffPer1000 > 0 ? `${diffPer1000} ₴` : `${Math.abs(diffPer1000)} ₴`}
                </span>
              ) : (
                '—'
              )}
            </div>
            <div className="mt-1 text-xs text-kr-muted">
              {diffPer1000 !== null && diffPer1000 > 0
                ? 'Нижча ціна продажу в обмінниках vs найвигідніша каса банку'
                : 'Курс продажу в банку на рівні або нижче обмінників'}
            </div>
          </div>
        </div>
      )}

      {/* Таблиця курсів банків */}
      <div className="overflow-x-auto rounded-xl border border-kr-border bg-kr-surface">
        <table className="w-full min-w-[580px] border-collapse text-left">
          <thead>
            <tr className="border-b border-kr-border font-mono text-[11px] uppercase tracking-wider text-kr-muted">
              <th className="px-4 py-3 font-medium">Банк</th>
              <th className="px-4 py-3 font-medium">Тип курсу</th>
              <th className="px-4 py-3 text-right font-medium">Купівля ({currency})</th>
              <th className="px-4 py-3 text-right font-medium">Продаж ({currency})</th>
              <th className="px-4 py-3 text-right font-medium">Спред</th>
              <th className="px-4 py-3 text-right font-medium">
                Каси ({selectedCity?.nameUk})
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-kr-border text-sm">
            {bankTableRows.map((row) => {
              const rate = row.rate!;
              const spread = rate.sellRate - rate.buyRate;
              return (
                <tr key={row.key} className="transition hover:bg-kr-surface-hover">
                  <td className="px-4 py-3 font-semibold text-kr-text">{row.name}</td>
                  <td className="px-4 py-3 text-xs text-kr-muted">{row.type}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-kr-text">
                    {formatRate(rate.buyRate)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-kr-text">
                    {formatRate(rate.sellRate)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-kr-muted">
                    {spread.toFixed(2)} ₴
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                    {row.branchKey ? (
                      <button
                        type="button"
                        onClick={() => setBankFilter(row.branchKey!)}
                        className="cursor-pointer font-semibold text-kr-accent hover:underline"
                      >
                        {row.branchCount} відд.
                      </button>
                    ) : (
                      <span className="text-kr-muted">Онлайн</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Карта та список відділень банків */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-kr-text sm:text-xl">
            Відділення банків {selectedCity?.nameLocativeUk ?? ''} ({cityBankBranches.length})
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            {BANK_FILTERS.map((f) => {
              const active = bankFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    setBankFilter(f.key);
                    setSelectedBranchId(null);
                  }}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-kr-accent text-kr-accent-ink'
                      : 'border border-kr-border bg-kr-surface text-kr-muted hover:text-kr-text'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Карта */}
          <div className="relative h-[420px] overflow-hidden rounded-xl border border-kr-border bg-kr-surface lg:col-span-7">
            <div ref={mapContainerRef} className="h-full w-full" />
            <div
              aria-hidden="true"
              className={`kr-shimmer pointer-events-none absolute inset-0 z-10 flex items-center justify-center transition-opacity duration-300 ${
                mapReady ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <span className="rounded-xl border border-kr-border bg-kr-surface/90 px-3.5 py-2 font-mono text-xs font-medium text-kr-muted">
                Завантаження карти...
              </span>
            </div>

            {selectedBranch && (
              <div className="absolute bottom-3 left-3 right-3 z-10 rounded-lg border border-kr-border bg-kr-bg/95 p-3 shadow-lg">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-kr-accent">
                      <Building2 className="h-3.5 w-3.5" />
                      {selectedBranch.bankName}
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-kr-text">
                      {selectedBranch.addressUk}
                    </div>
                    {selectedBranch.workingHours && (
                      <div className="mt-1 flex items-center gap-1 font-mono text-[11px] text-kr-muted">
                        <Clock className="h-3 w-3" />
                        {selectedBranch.workingHours}
                      </div>
                    )}
                  </div>

                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${selectedBranch.lat},${selectedBranch.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-kr-accent px-3 py-1.5 text-xs font-semibold text-kr-accent-ink transition hover:opacity-90"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Маршрут
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Список відділень */}
          <div className="max-h-[420px] space-y-2 overflow-y-auto rounded-xl border border-kr-border bg-kr-surface p-3 lg:col-span-5">
            {cityBankBranches.length === 0 ? (
              <div className="py-12 text-center text-sm text-kr-muted">
                Для цього фільтра в місті {selectedCity?.nameUk} відділень не знайдено.
              </div>
            ) : (
              cityBankBranches.map((branch) => {
                const isSelected = branch.id === selectedBranchId;
                const liveRate = benchmarks.find(
                  (b) => b.providerKey === branch.bankKey && b.currencyCode === currency
                );

                return (
                  <div
                    key={branch.id}
                    onClick={() => setSelectedBranchId(branch.id)}
                    className={`cursor-pointer rounded-lg border p-3 transition ${
                      isSelected
                        ? 'border-kr-accent bg-kr-surface-hover'
                        : 'border-kr-border bg-kr-bg hover:border-kr-muted/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-sky-400">
                          {branch.bankName}
                        </div>
                        <div className="mt-0.5 flex items-start gap-1 text-sm font-medium text-kr-text">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-kr-muted" />
                          <span>{branch.addressUk}</span>
                        </div>
                        {branch.workingHours && (
                          <div className="mt-1 font-mono text-[11px] text-kr-muted">
                            {branch.workingHours}
                          </div>
                        )}
                      </div>

                      {liveRate && (
                        <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                          <div className="text-kr-muted">
                            Куп: <span className="text-kr-text">{formatRate(liveRate.buyRate)}</span>
                          </div>
                          <div className="text-kr-muted">
                            Прод: <span className="font-semibold text-kr-text">{formatRate(liveRate.sellRate)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
