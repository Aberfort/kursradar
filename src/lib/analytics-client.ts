'use client';

import type { AnalyticsEventType } from '@/lib/data/repository';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackBranchEvent(
  branchId: number,
  eventType: AnalyticsEventType,
  citySlug?: string
): void {
  if (typeof window === 'undefined') return;

  try {
    window.gtag?.('event', eventType, {
      branch_id: branchId,
      city_slug: citySlug,
    });
  } catch {
    // Ignore gtag errors
  }

  const payload = JSON.stringify({ branchId, eventType, citySlug });

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      const queued = navigator.sendBeacon('/api/analytics', blob);
      if (queued) return;
    }

    void fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    });
  } catch {
    // Never disrupt navigation on analytics failure
  }
}
