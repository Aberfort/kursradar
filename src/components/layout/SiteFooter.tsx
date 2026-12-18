import Link from 'next/link';
import type { CityDTO } from '@/lib/data/repository';
import { KursRadarLogo } from '@/components/brand/KursRadarLogo';

interface SiteFooterProps {
  cities: CityDTO[];
}

export function SiteFooter({ cities }: SiteFooterProps) {
  return (
    <footer className="mt-20 border-t border-[#1F302A] bg-[#0E1A16] text-[#C9D2CE]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <KursRadarLogo className="h-9 w-9 ring-1 ring-white/10 rounded-[11px]" />
              <div>
                <span className="block text-base font-extrabold tracking-tight text-white">
                  КурсРадар
                </span>
                <span className="block font-mono text-[11px] text-[#C8F169]">
                  kursradar.com.ua
                </span>
              </div>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#9BA8A2]">
              Незалежний радар готівкових курсів валют в Україні. Порівнюйте реальні
              роздрібні та оптові курси в ліцензованих обмінниках (НФУ) поруч із вами на
              карті.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
              <a
                href="https://t.me/kursradar_ua"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-[#C8F169]/30 bg-[#C8F169]/10 px-3 py-1.5 text-[#C8F169] transition hover:bg-[#C8F169] hover:text-[#0E1A16]"
              >
                Telegram @kursradar_ua
              </a>
              <a
                href="https://www.threads.net/@kursradar_ua"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-[#E6ECE9] transition hover:border-[#C8F169] hover:text-[#C8F169]"
              >
                Threads @kursradar_ua
              </a>
              <a
                href="https://t.me/kursradar_ua_bot"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-[#E6ECE9] transition hover:border-[#C8F169] hover:text-[#C8F169]"
              >
                Бот алертів
              </a>
            </div>
          </div>

          <div className="md:col-span-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#C8F169]">
              Міста та валюти
            </p>
            <ul className="mt-4 space-y-2 text-sm">
              {[...cities]
                .sort((a, b) => b.branchCount - a.branchCount || b.population - a.population)
                .slice(0, 6)
                .map((city) => (
                  <li key={city.slug} className="flex items-center gap-3">
                    <Link
                      href={`/${city.slug}/usd`}
                      className="text-[#E6ECE9] transition hover:text-[#C8F169]"
                    >
                      Долар {city.nameLocativeUk}
                    </Link>
                    <span className="text-[#3C4F48]">•</span>
                    <Link
                      href={`/${city.slug}/eur`}
                      className="text-[#9BA8A2] transition hover:text-[#C8F169]"
                    >
                      Євро
                    </Link>
                  </li>
                ))}
            </ul>
            <Link
              href="/cities"
              className="mt-3 inline-block text-xs font-bold text-[#C8F169] underline-offset-4 hover:underline"
            >
              Усі міста України ({cities.length}) →
            </Link>
          </div>

          <div className="md:col-span-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#C8F169]">
              Правовий статус
            </p>
            <p className="mt-4 text-xs leading-relaxed text-[#8C9A94]">
              Сервіс має інформаційно-довідковий характер, не є фінансовою установою та не
              здійснює валютно-обмінних операцій. Курси встановлюються безпосередньо
              ліцензованими НБУ установами та можуть змінюватися протягом дня.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-[#8C9A94]">
          <span>© {new Date().getFullYear()} КурсРадар — Моніторинг обмінників України</span>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/news" className="transition hover:text-white">
              Новини
            </Link>
            <Link href="/converter" className="transition hover:text-white">
              Конвертер
            </Link>
            <Link href="/cross-rates" className="transition hover:text-white">
              Крос-курси
            </Link>
            <Link href="/old-dollars" className="transition hover:text-white">
              Старі купюри
            </Link>
            <Link href="/border-exchange" className="transition hover:text-white">
              Курс на кордоні
            </Link>
            <Link href="/informer" className="transition hover:text-white">
              Інформер
            </Link>
            <Link href="/for-exchanges" className="transition hover:text-white">
              Для обмінників
            </Link>
            <Link href="/about" className="transition hover:text-white">
              Про сервіс
            </Link>
            <Link href="/terms" className="transition hover:text-white">
              Умови використання
            </Link>
            <Link href="/privacy" className="transition hover:text-white">
              Конфіденційність
            </Link>
            <Link href="/sitemap.xml" className="transition hover:text-white">
              Sitemap
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
