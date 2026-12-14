# КурсРадар — Моніторинг обмінників та курсів валют України (MVP)

Вебсервіс-агрегатор легальних пунктів обміну валют в Україні з фокусом на геолокацію, інтерактивну карту, чесні роздрібні/оптові курси та індекс довіри.

Спроєктовано під **$0/міс. serverless-архітектуру** для соло-розробки та швидкого виходу на SEO-трафік у пілотних містах: **Київ, Львів, Полтава**.

## Стек технологій

- **Framework:** Next.js 15 (App Router, TypeScript, SSR/ISR)
- **UI:** Tailwind CSS v4 + Lucide Icons (Mobile-first)
- **Карти:** MapLibre GL JS + OpenFreeMap (100% безкоштовні векторні тайли без API-ключа)
- **База даних:** PostgreSQL + PostGIS через Drizzle ORM (Neon Free / Supabase Free)
- **i18n:** `next-intl` (українська за замовчуванням, готово до `/ru` або `/en`)
- **Оновлення курсів:** Cron-ендпоінт `/api/cron/sync-rates` (GitHub Actions / Cloudflare Cron) + адаптери НБУ та ПриватБанку + детектор аномалій (±4%)
- **Telegram-бот:** `grammY` у Webhook-режимі (`/api/telegram/webhook`) для оновлення курсів касирами та сповіщень адміну
- **Адмінка:** Вбудована `/admin` із підписаною cookie-сесією (HMAC-SHA256)

## Швидкий старт локально (без БД — 1 хвилина)

Проєкт одразу працює на вбудованих пілотних даних Києва, Львова та Полтави, навіть якщо `DATABASE_URL` ще не налаштовано:

```bash
pnpm install
pnpm dev
```

Відкрийте [http://localhost:3000](http://localhost:3000).
- Приклади SEO-сторінок: `/kyiv/usd`, `/kyiv/usd/poznyaky`, `/lviv/eur`, `/poltava/usd`
- Панель адміністратора: `/admin` (локально за замовчуванням: `admin@kursradar.com.ua` / `admin123`)

## Підключення безкоштовної БД (Neon / Supabase PostgreSQL + PostGIS)

1. Створіть безкоштовний проєкт на [Neon](https://neon.tech) або [Supabase](https://supabase.com).
2. Скопіюйте `.env.example` у `.env.local` та вставте `DATABASE_URL`.
3. Накатіть міграцію (вона автоматично увімкне `PostGIS`) та заповніть пілотні міста:

```bash
pnpm db:migrate
pnpm db:seed
```

## Налаштування Telegram-бота (Webhook)

1. Створіть бота через `@BotFather` та додайте `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_ADMIN_CHAT_ID` у `.env.local`.
2. Після деплою зареєструйте webhook:

```bash
curl -X POST "https://api.telegram.org/bot<TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://<YOUR_DOMAIN>/api/telegram/webhook","secret_token":"<TELEGRAM_WEBHOOK_SECRET>"}'
```

Команда для касира:
```text
/rate 101 USD 41.45 41.80 41.52 41.72
```

## Автоматичне оновлення курсів ($0 Cron)

У репозиторії вже є готовий GitHub Actions workflow `.github/workflows/sync-rates.yml`, який кожні 30 хвилин у робочий час викликає `POST /api/cron/sync-rates`. Додайте секрети `SITE_URL` та `CRON_SECRET` у налаштуваннях GitHub-репозиторію.
