'use client';

import { useState } from 'react';
import { CheckCircle2, Flag, ShieldCheck, ThumbsUp } from 'lucide-react';
import type { CurrencyCode } from '@/db/seed-data';

interface ReportRateWidgetProps {
  branchId: number;
  initialTrustScore: number;
  defaultCurrency?: CurrencyCode;
}

export function ReportRateWidget({
  branchId,
  initialTrustScore,
  defaultCurrency = 'USD',
}: ReportRateWidgetProps) {
  const [trustScore, setTrustScore] = useState(initialTrustScore);
  const [showForm, setShowForm] = useState(false);
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(defaultCurrency);
  const [reportType, setReportType] = useState<'mismatch' | 'closed' | 'no_cash'>(
    'mismatch'
  );
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const sendReport = async (type: 'confirmed' | 'mismatch' | 'closed' | 'no_cash') => {
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchId,
          currencyCode,
          reportType: type,
          comment: type === 'confirmed' ? undefined : comment.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        trustScore?: number;
        error?: string;
      };

      if (!res.ok) {
        setFeedback(data.error || 'Не вдалося надіслати відгук');
      } else {
        if (typeof data.trustScore === 'number') {
          setTrustScore(data.trustScore);
        }
        setShowForm(false);
        setComment('');
        setFeedback(
          type === 'confirmed'
            ? 'Дякуємо! Ви підтвердили актуальність курсу.'
            : 'Дякуємо! Звернення передано на модерацію.'
        );
      }
    } catch {
      setFeedback('Помилка мережі. Спробуйте ще раз.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="kr-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-bold text-kr-text">
              Індекс актуальності: {trustScore}%
            </h3>
          </div>
          <p className="mt-1 text-xs text-kr-muted">
            Були в цьому обміннику сьогодні? Допоможіть іншим користувачам перевірити чесність курсу.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => sendReport('confirmed')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-kr-accent/10 px-3.5 py-2 text-xs font-semibold text-kr-accent ring-1 ring-kr-accent/30 transition hover:bg-kr-accent/20"
          >
            <ThumbsUp className="h-3.5 w-3.5" />
            Курс актуальний
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-kr-danger/10 px-3.5 py-2 text-xs font-semibold text-kr-danger ring-1 ring-kr-danger/30 transition hover:bg-kr-danger/20"
          >
            <Flag className="h-3.5 w-3.5" />
            Курс не актуальний
          </button>
        </div>
      </div>

      {/* Trust progress bar */}
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-kr-bg">
        <div
          className={`h-full rounded-full transition-all ${
            trustScore >= 85
              ? 'bg-kr-accent/100'
              : trustScore >= 65
                ? 'bg-amber-500'
                : 'bg-kr-danger/100'
          }`}
          style={{ width: `${trustScore}%` }}
        />
      </div>

      {feedback && (
        <div className="mt-3 flex items-center gap-1.5 rounded-md bg-kr-accent/10 px-3 py-2 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {feedback}
        </div>
      )}

      {showForm && (
        <div className="mt-4 space-y-3 rounded-md border border-kr-border bg-kr-bg p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-kr-muted">Валюта</label>
              <select
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
                className="mt-1 w-full rounded-xl border border-kr-border bg-kr-bg px-3 py-2 text-xs font-medium text-kr-text outline-none focus:border-kr-accent"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="PLN">PLN</option>
                <option value="GBP">GBP</option>
                <option value="CHF">CHF</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-kr-muted">
                Що не так?
              </label>
              <select
                value={reportType}
                onChange={(e) =>
                  setReportType(e.target.value as 'mismatch' | 'closed' | 'no_cash')
                }
                className="mt-1 w-full rounded-xl border border-kr-border bg-kr-bg px-3 py-2 text-xs font-medium text-kr-text outline-none focus:border-kr-accent"
              >
                <option value="mismatch">На табло інший курс</option>
                <option value="no_cash">Немає готівки в касі</option>
                <option value="closed">Відділення зачинено</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-kr-muted">
              Коментар (необов&apos;язково — напр. реальний курс на касі)
            </label>
            <input
              type="text"
              maxLength={250}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Наприклад: продаж долара фактично 41.95"
              className="mt-1 w-full rounded-xl border border-kr-border bg-kr-bg px-3 py-2 text-xs text-kr-text outline-none focus:border-kr-accent"
            />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => sendReport(reportType)}
            className="cursor-pointer rounded-md bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            {submitting ? 'Надсилаємо...' : 'Надіслати скаргу'}
          </button>
        </div>
      )}
    </div>
  );
}
