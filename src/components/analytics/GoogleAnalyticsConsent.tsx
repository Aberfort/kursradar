'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const CONSENT_KEY = 'kursradar_cookie_consent_v1';
type ConsentState = 'granted' | 'denied';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function loadGoogleAnalytics(tagId: string) {
  if (typeof window === 'undefined' || !tagId) return;
  if (document.getElementById('kursradar-ga4-script')) return;

  const isGtm = tagId.toUpperCase().startsWith('GTM-');
  const dataLayer = (window.dataLayer = window.dataLayer || []);
  if (isGtm) {
    dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  }
  window.gtag = function gtag() {
    // Google gtag.js / gtm.js очікує саме об'єкт Arguments, а не звичайний масив
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments);
  } as (...args: unknown[]) => void;

  window.gtag('js', new Date());
  if (!isGtm) {
    window.gtag('config', tagId, { anonymize_ip: true });
  }

  const script = document.createElement('script');
  script.id = 'kursradar-ga4-script';
  script.async = true;
  script.src = isGtm
    ? `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tagId)}`
    : `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tagId)}`;
  document.head.appendChild(script);
}

export function GoogleAnalyticsConsent({ gaId }: { gaId?: string }) {
  const [mounted, setMounted] = useState(false);
  const [consent, setConsent] = useState<ConsentState | null>(null);
  const [forceOpen, setForceOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      if (saved === 'granted' || saved === 'denied') {
        setConsent(saved);
        if (saved === 'granted' && gaId) {
          loadGoogleAnalytics(gaId);
        }
      }
    } catch {
      // Ignore storage errors
    }

    const onOpen = () => setForceOpen(true);
    window.addEventListener('kursradar:open-cookie-consent', onOpen);
    return () => window.removeEventListener('kursradar:open-cookie-consent', onOpen);
  }, [gaId]);

  const handleDecision = (choice: ConsentState) => {
    setConsent(choice);
    setForceOpen(false);
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      // Ignore storage errors
    }
    if (choice === 'granted' && gaId) {
      loadGoogleAnalytics(gaId);
    }
  };

  if (!mounted || !gaId) return null;
  if (consent !== null && !forceOpen) return null;

  return (
    <aside
      role="dialog"
      aria-label="Налаштування cookies та аналітики"
      className="fixed right-4 bottom-4 left-4 z-50 mx-auto max-w-md rounded-md border border-kr-border bg-kr-surface p-4 text-kr-text sm:left-auto sm:mx-0"
    >
      <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-kr-accent">
        Cookies та аналітика
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-kr-muted">
        Ми використовуємо Google Analytics 4 лише після вашої згоди, щоб покращувати швидкість і
        покриття міст. Детальніше — у{' '}
        <Link href="/privacy" className="text-kr-text underline hover:text-kr-accent">
          Політиці конфіденційності
        </Link>
        .
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => handleDecision('granted')}
          className="cursor-pointer rounded-md bg-kr-accent px-3.5 py-1.5 text-xs font-bold text-kr-accent-ink transition hover:opacity-90"
        >
          Прийняти
        </button>
        <button
          type="button"
          onClick={() => handleDecision('denied')}
          className="cursor-pointer rounded-md border border-kr-border bg-kr-bg px-3.5 py-1.5 text-xs font-semibold text-kr-muted transition hover:border-kr-text hover:text-kr-text"
        >
          Лише необхідні
        </button>
      </div>
    </aside>
  );
}
