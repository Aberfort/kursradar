'use client';

import { useEffect } from 'react';
import { Navigation, Phone } from 'lucide-react';
import { trackBranchEvent } from '@/lib/analytics-client';

interface BranchDetailActionsProps {
  branchId: number;
  citySlug: string;
  gmapsUrl: string;
  appleMapsUrl: string;
  phone: string | null;
}

export function BranchDetailActions({
  branchId,
  citySlug,
  gmapsUrl,
  appleMapsUrl,
  phone,
}: BranchDetailActionsProps) {
  useEffect(() => {
    trackBranchEvent(branchId, 'view_branch', citySlug);
  }, [branchId, citySlug]);

  return (
    <div className="mt-5 flex flex-wrap gap-2.5 border-t border-slate-100 pt-4">
      <a
        href={gmapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackBranchEvent(branchId, 'open_route', citySlug)}
        className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
      >
        <Navigation className="h-4 w-4" />
        Маршрут у Google Maps
      </a>
      <a
        href={appleMapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackBranchEvent(branchId, 'open_route', citySlug)}
        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
      >
        Apple Maps
      </a>
      {phone && (
        <a
          href={`tel:${phone.replace(/[^\d+]/g, '')}`}
          onClick={() => trackBranchEvent(branchId, 'reveal_phone', citySlug)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <Phone className="h-4 w-4 text-emerald-600" />
          {phone}
        </a>
      )}
    </div>
  );
}
