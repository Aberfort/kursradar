'use client';

import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'kursradar:pwa-dismissed';

export function PwaRegistrar() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      if (!localStorage.getItem(DISMISS_KEY)) {
        setDismissed(false);
      }
    } catch {
      setDismissed(false);
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignore registration errors in unsupported contexts
      });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  }

  function handleDismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  }

  return (
    <div className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-2xl border border-[#1E332B] bg-[#0E1A16] px-4 py-2.5 text-xs text-[#F6F5F0] shadow-2xl">
      <button
        type="button"
        onClick={handleInstall}
        className="inline-flex cursor-pointer items-center gap-2 font-bold text-[#C8F169] hover:underline"
      >
        <Download className="h-4 w-4" />
        Встановити КурсРадар
      </button>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Закрити"
        className="ml-1 cursor-pointer rounded-md p-1 text-[#9BA8A2] hover:bg-white/10 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
