import Link from 'next/link';
import { Radar } from 'lucide-react';
import type { CityDTO } from '@/lib/data/repository';

interface SiteFooterProps {
  cities: CityDTO[];
}

export function SiteFooter({ cities }: SiteFooterProps) {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Radar className="h-4 w-4" />
              </div>
              <span className="text-base font-bold text-slate-900">КурсРадар</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Інформаційний агрегатор пунктів обміну валют в Україні. Порівнюйте актуальні
              готівкові курси, знаходьте найближчі легальні обмінники та перевіряйте індекс довіри.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Популярні сторінки міст
            </h3>
            <ul className="mt-3 grid grid-cols-2 gap-2 text-sm">
              {cities.map((city) => (
                <li key={city.slug}>
                  <Link
                    href={`/${city.slug}/usd`}
                    className="text-slate-600 transition hover:text-emerald-700"
                  >
                    Долар {city.nameLocativeUk}
                  </Link>
                </li>
              ))}
              {cities.map((city) => (
                <li key={`${city.slug}-eur`}>
                  <Link
                    href={`/${city.slug}/eur`}
                    className="text-slate-600 transition hover:text-emerald-700"
                  >
                    Євро {city.nameLocativeUk}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Правова інформація
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Сервіс не є фінансовою установою та не здійснює валютно-обмінні операції. Уся
              інформація має довідковий характер. Курси валют встановлюються безпосередньо
              ліцензованими НБУ фінансовими установами та можуть змінюватися протягом дня.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} КурсРадар — Моніторинг обмінників України</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/about" className="hover:text-slate-800">
              Про сервіс
            </Link>
            <Link href="/terms" className="hover:text-slate-800">
              Умови використання
            </Link>
            <Link href="/privacy" className="hover:text-slate-800">
              Конфіденційність
            </Link>
            <Link href="/admin" className="hover:text-slate-800">
              Адмінка
            </Link>
            <Link href="/sitemap.xml" className="hover:text-slate-800">
              Sitemap
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
