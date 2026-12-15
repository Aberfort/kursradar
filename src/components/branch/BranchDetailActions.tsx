'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Navigation, Phone } from 'lucide-react';
import { trackBranchEvent } from '@/lib/analytics-client';

interface BranchDetailActionsProps {
  branchId: number;
  citySlug: string;
  fullAddress: string;
  gmapsUrl: string;
  appleMapsUrl: string;
  phone: string | null;
}

export function BranchDetailActions({
  branchId,
  citySlug,
  fullAddress,
  gmapsUrl,
  appleMapsUrl,
  phone,
}: BranchDetailActionsProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    trackBranchEvent(branchId, 'view_branch', citySlug);
  }, [branchId, citySlug]);

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(fullAddress);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[#EFECE3] pt-4">
      <a
        href={gmapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackBranchEvent(branchId, 'open_route', citySlug)}
        className="inline-flex items-center gap-2 rounded-xl bg-[#0E1A16] px-4 py-2.5 text-sm font-extrabold text-[#C8F169] transition hover:bg-[#0F4C3A]"
      >
        <Navigation className="h-4 w-4" />
        Маршрут у Google Maps
      </a>
      <a
        href={appleMapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackBranchEvent(branchId, 'open_route', citySlug)}
        className="inline-flex items-center gap-2 rounded-xl border border-[#D8D5C9] bg-white px-4 py-2.5 text-sm font-bold text-[#0E1A16] transition hover:border-[#0E1A16]"
      >
        Apple Maps
      </a>
      {phone && (
        <a
          href={`tel:${phone.replace(/[^\d+]/g, '')}`}
          onClick={() => trackBranchEvent(branchId, 'reveal_phone', citySlug)}
          className="inline-flex items-center gap-2 rounded-xl border border-[#D8D5C9] bg-[#F6F5F0] px-4 py-2.5 font-mono text-sm font-bold text-[#0E1A16] transition hover:border-[#0E1A16] hover:bg-white"
        >
          <Phone className="h-4 w-4 text-[#0F4C3A]" />
          {phone}
        </a>
      )}
      <button
        type="button"
        onClick={handleCopyAddress}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D8D5C9] bg-white px-3.5 py-2.5 text-xs font-bold text-[#5A6560] transition hover:border-[#0E1A16] hover:text-[#0E1A16]"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-[#0F4C3A]" />
            Адресу скопійовано
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            Копіювати адресу
          </>
        )}
      </button>
    </div>
  );
}
