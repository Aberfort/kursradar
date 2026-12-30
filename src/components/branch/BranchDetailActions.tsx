'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Navigation, Phone, Send, Share2 } from 'lucide-react';
import { trackBranchEvent } from '@/lib/analytics-client';

interface BranchDetailActionsProps {
  branchId: number;
  citySlug: string;
  fullAddress: string;
  gmapsUrl: string;
  appleMapsUrl: string;
  phone: string | null;
  shareText?: string;
  shareUrl?: string;
}

export function BranchDetailActions({
  branchId,
  citySlug,
  fullAddress,
  gmapsUrl,
  appleMapsUrl,
  phone,
  shareText,
  shareUrl,
}: BranchDetailActionsProps) {
  const [copied, setCopied] = useState(false);
  const [sharedCopied, setSharedCopied] = useState(false);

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

  const handleShare = async () => {
    const text = shareText || fullAddress;
    const url = shareUrl || (typeof window !== 'undefined' ? window.location.href : '');
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({ title: 'КурсРадар', text, url });
        return;
      } catch {
        // user cancelled or unsupported — fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setSharedCopied(true);
      setTimeout(() => setSharedCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const telegramShareUrl =
    shareText && shareUrl
      ? `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`
      : null;

  return (
    <div className="mt-5 flex flex-wrap gap-2.5 border-t border-kr-border pt-4">
      <a
        href={gmapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackBranchEvent(branchId, 'open_route', citySlug)}
        className="inline-flex items-center gap-2 rounded-md bg-kr-accent px-4 py-2.5 text-sm font-bold text-kr-accent-ink transition hover:opacity-90"
      >
        <Navigation className="h-4 w-4" />
        Маршрут у Google Maps
      </a>
      <a
        href={appleMapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackBranchEvent(branchId, 'open_route', citySlug)}
        className="kr-press inline-flex items-center gap-2 rounded-xl border border-kr-border bg-kr-bg px-4 py-2.5 text-sm font-semibold text-kr-text hover:border-kr-accent hover:text-kr-accent"
      >
        Apple Maps
      </a>
      {phone && (
        <a
          href={`tel:${phone.replace(/[^\d+]/g, '')}`}
          onClick={() => trackBranchEvent(branchId, 'reveal_phone', citySlug)}
          className="inline-flex items-center gap-2 rounded-md border border-kr-border bg-kr-bg px-4 py-2.5 font-mono text-sm font-bold text-kr-text transition hover:border-kr-border hover:bg-kr-surface"
        >
          <Phone className="h-4 w-4 text-kr-accent" />
          {phone}
        </a>
      )}
      <button
        type="button"
        onClick={handleCopyAddress}
        className="kr-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-kr-border bg-kr-bg px-3.5 py-2.5 text-xs font-semibold text-kr-muted hover:border-kr-accent hover:text-kr-text"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-kr-accent" />
            Адресу скопійовано
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            Копіювати адресу
          </>
        )}
      </button>
      {telegramShareUrl && (
        <a
          href={telegramShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="kr-press inline-flex items-center gap-1.5 rounded-xl border border-kr-accent/35 bg-kr-accent-soft px-3.5 py-2.5 text-xs font-semibold text-kr-accent hover:border-kr-accent"
        >
          <Send className="h-3.5 w-3.5" />
          У Telegram
        </a>
      )}
      <button
        type="button"
        onClick={handleShare}
        className="kr-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-kr-border bg-kr-bg px-3.5 py-2.5 text-xs font-semibold text-kr-muted hover:border-kr-accent hover:text-kr-text"
      >
        {sharedCopied ? (
          <>
            <Check className="h-3.5 w-3.5 text-kr-accent" />
            Курс скопійовано
          </>
        ) : (
          <>
            <Share2 className="h-3.5 w-3.5" />
            Поділитися курсом
          </>
        )}
      </button>
    </div>
  );
}
