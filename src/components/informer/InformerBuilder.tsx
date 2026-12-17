'use client';

import { useState } from 'react';
import { Check, Code2, Copy, LayoutGrid, Link2, Moon, Sun } from 'lucide-react';
import type { CityDTO } from '@/lib/data/repository';

interface InformerBuilderProps {
  cities: CityDTO[];
  siteUrl: string;
}

export function InformerBuilder({ cities, siteUrl }: InformerBuilderProps) {
  const [citySlug, setCitySlug] = useState(cities[0]?.slug ?? 'kyiv');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [mode, setMode] = useState<'widget' | 'button'>('widget');
  const [copied, setCopied] = useState(false);

  const selectedCity = cities.find((c) => c.slug === citySlug) ?? cities[0];
  const embedPath = `/embed/rates?city=${citySlug}&theme=${theme}`;
  const fullEmbedUrl = `${siteUrl}${embedPath}`;
  const cityUrl = `${siteUrl}/${citySlug}/usd`;
  const cityLocative = selectedCity?.nameLocativeUk ?? 'в Україні';

  const widgetCode = `<iframe src="${fullEmbedUrl}" width="320" height="232" style="border:0;overflow:hidden;border-radius:16px;" loading="lazy" title="Курс валют ${cityLocative} — КурсРадар"></iframe>
<div style="font-family:sans-serif;font-size:11px;margin-top:4px;"><a href="${cityUrl}" target="_blank" rel="noopener">Актуальний курс валют ${cityLocative} на КурсРадар</a></div>`;

  const buttonCode =
    theme === 'dark'
      ? `<a href="${cityUrl}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:12px;background:#0E1A16;color:#C8F169;font-family:sans-serif;font-size:12px;font-weight:700;text-decoration:none;border:1px solid #1E332B;">● Курс валют ${cityLocative} на КурсРадар</a>`
      : `<a href="${cityUrl}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:12px;background:#FFFFFF;color:#0E1A16;font-family:sans-serif;font-size:12px;font-weight:700;text-decoration:none;border:1px solid #D8D5C9;">● Курс валют ${cityLocative} на КурсРадар</a>`;

  const htmlCode = mode === 'widget' ? widgetCode : buttonCode;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(htmlCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Settings + Code */}
      <div className="space-y-5 rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8 lg:col-span-7">
        <div>
          <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
            Налаштування
          </span>
          <h2 className="mt-1 text-xl font-extrabold text-[#0E1A16]">
            Конструктор віджета або HTML-кнопки
          </h2>
        </div>

        {/* Mode selector */}
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setMode('widget')}
            className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
              mode === 'widget'
                ? 'bg-[#0E1A16] text-[#C8F169]'
                : 'border border-[#E4E2D9] bg-[#F6F5F0] text-[#3F4A45] hover:border-[#0E1A16]'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
            Живий віджет курсів (iframe)
          </button>
          <button
            type="button"
            onClick={() => setMode('button')}
            className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
              mode === 'button'
                ? 'bg-[#0E1A16] text-[#C8F169]'
                : 'border border-[#E4E2D9] bg-[#F6F5F0] text-[#3F4A45] hover:border-[#0E1A16]'
            }`}
          >
            <Link2 className="h-4 w-4" />
            HTML-кнопка у футер (1 рядок)
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-[#5A6560]">Місто</label>
            <select
              value={citySlug}
              onChange={(e) => setCitySlug(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E4E2D9] bg-[#F6F5F0] px-3.5 py-2.5 text-sm font-semibold text-[#0E1A16] outline-none focus:border-[#0E1A16]"
            >
              {cities.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.nameUk} ({c.branchCount} кас)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5A6560]">Тема оформлення</label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                  theme === 'dark'
                    ? 'bg-[#0E1A16] text-[#C8F169]'
                    : 'border border-[#E4E2D9] bg-[#F6F5F0] text-[#3F4A45] hover:border-[#0E1A16]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Темна
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                  theme === 'light'
                    ? 'bg-[#0E1A16] text-[#C8F169]'
                    : 'border border-[#E4E2D9] bg-[#F6F5F0] text-[#3F4A45] hover:border-[#0E1A16]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Світла
              </button>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0E1A16]">
              <Code2 className="h-4 w-4 text-[#0F4C3A]" />
              HTML-код для вставки на сайт
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0E1A16] px-3 py-1.5 text-xs font-bold text-[#C8F169] transition hover:bg-[#13231E]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Скопійовано!' : 'Копіювати код'}
            </button>
          </div>
          <pre className="mt-2 overflow-x-auto rounded-2xl border border-[#E4E2D9] bg-[#F6F5F0] p-4 font-mono text-xs leading-relaxed text-[#0E1A16]">
            <code>{htmlCode}</code>
          </pre>
        </div>
      </div>

      {/* Right: Live Preview */}
      <div className="flex flex-col justify-between rounded-3xl border border-[#E4E2D9] bg-white p-6 sm:p-8 lg:col-span-5">
        <div>
          <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0F4C3A]">
            Живий перегляд
          </span>
          <h2 className="mt-1 text-xl font-extrabold text-[#0E1A16]">
            {mode === 'widget' ? 'Так віджет виглядатиме на сайті' : 'Кнопка для футера без JS'}
          </h2>
          <p className="mt-1 text-xs text-[#5A6560]">
            {mode === 'widget'
              ? 'Дані оновлюються автоматично кожні 30 хвилин без навантаження на ваш сайт.'
              : 'Чистий HTML без скриптів і iframe — встановлюється на WordPress, Tilda чи будь-який сайт за 30 секунд.'}
          </p>
        </div>

        <div className="my-6 flex min-h-[240px] items-center justify-center rounded-2xl border border-dashed border-[#D8D5C9] bg-[#F6F5F0] p-5">
          {mode === 'widget' ? (
            <iframe
              key={embedPath}
              src={embedPath}
              width={320}
              height={232}
              className="max-w-full rounded-2xl border-0"
              title="Попередній перегляд інформера КурсРадар"
            />
          ) : (
            <span
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold ${
                theme === 'dark'
                  ? 'border-[#1E332B] bg-[#0E1A16] text-[#C8F169]'
                  : 'border-[#D8D5C9] bg-white text-[#0E1A16]'
              }`}
            >
              ● Курс валют {cityLocative} на КурсРадар
            </span>
          )}
        </div>

        <p className="text-[11px] leading-relaxed text-[#5A6560]">
          Інформер і кнопка повністю безкоштовні для обмінників, новинних порталів, блогів та
          міських сайтів.
        </p>
      </div>
    </div>
  );
}
