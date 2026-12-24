---
name: kursradar-digest
description: "Щоденний/регулярний дайджест KursRadar: зняття та аналіз даних Google Search Console, Google Analytics 4 (property 570917802), стану БД Supabase та працездатності продакшена."
---

# KursRadar Analytics & Console Digest

Використовуй цей runbook щоразу, коли користувач просить **«дайджест»**, **«перевір консоль і аналітику»**, **«як справи у видачі / GA4»** або подібний звіт по `kursradar.com.ua`.

> Примітка: не покладайся на Adspirer MCP для цього проєкту (користувач використовує прямі Google Service Account ключі у `.env.local` та на Vercel). Основна БД проєкту — **Supabase PostgreSQL** (`node-postgres`, див. `src/db/index.ts`), а не старий Neon.

## 1. Що витягнути (виконати паралельно)

1. **Google Search Console + GA4 Data API v1 (+ БД, якщо `DATABASE_URL` актуальний):**
   ```bash
   node scripts/analytics-digest.mjs
   ```
   Скрипт читає `.env.local` (ніколи не друкує секрети) і повертає JSON з:
   - **GSC (`https://kursradar.com.ua/`):** загальні `clicks`, `impressions`, `ctr`, `position` (28d), кількість унікальних запитів і сторінок, динаміка по днях (`daily`), розбивка по пристроях (`MOBILE` / `DESKTOP` / `TABLET`), статус `sitemap.xml` (`lastDownloaded`, `submitted`, `errors`), усі запити/сторінки з кліками, Топ-15 запитів і сторінок за показами, а також URL Inspection для ключових URL (`/`, `/converter/eur-to-uah`, `/converter/gbp-to-uah`, `/ivano-frankivsk/usd`).
   - **GA4 (`propertyId: 570917802`):** `activeUsers`, `newUsers`, `sessions`, `engagedSessions`, `screenPageViews`, `engagementRate`, `eventCount` (за 28d та 7d), `realtime`, щоденна динаміка за 14 днів (`daily14`), канали (`Organic Search`, `Direct`, `Referral`, `Unassigned`), пристрої, Топ-15 сторінок, події (`view_branch`, `open_route`, `reveal_phone`, `scroll`, `form_start` тощо) та міста.
   - **Supabase Postgres (`db`):** кількість міст, відділень, актуальних курсів, час останнього оновлення `current_rates`, кількість опублікованих статей, бронювань, алертів, подій `analytics_events` та зведення `sync_logs` за 24 години. *(Якщо в локальному `.env.local` досі старий `neon.tech`, звірся з Vercel `DATABASE_URL` — не ходи в старий Neon).*

2. **Швидка перевірка живого продакшена (за потреби):**
   - Перевірити HTTP-статус `https://kursradar.com.ua/kyiv/usd` та, за потреби, `https://kursradar.com.ua/api/cron/gsc-report?days=7&notify=0` з `Bearer $CRON_SECRET`.

## 2. На що звертати увагу при аналізі

- **GSC (враховуй ~2-денну затримку GSC):**
  - Динаміка показів/кліків по днях та ріст кількості унікальних запитів і сторінок.
  - Просідання CTR або застрягання конвертерів/міст на позиціях 8–13.
  - Розрив позицій між `MOBILE` та `DESKTOP`.
  - Залишкові редиректні URL у видачі (напр., `/{city}` замість `/{city}/usd`) або нові неіндексовані сторінки.
- **GA4:**
  - Чи росте `Organic Search` (і чи бачить GA4 мобільний пошуковий трафік через Consent Mode v2).
  - Відфільтруй у поясненні внутрішній/адмін-трафік (`Poltava`, `/admin`, `/kr-ops-*`), щоб не плутати власні перевірки з реальними користувачами.
  - Співвідношення `Direct` vs `Organic Search`, `engagementRate`, цільові події (`view_branch`, `open_route`, `reveal_phone`).
- **БД (Supabase) та крони:**
  - Свіжість `last_rate_update` у `current_rates` та статус `sync_logs` за останні 24 год (чи немає масових `error`).
  - Продуктова конверсія: динаміка `analytics_events`, `bookings`, `rate_alerts`.

## 3. Формат відповіді

Стислий, структурований дайджест українською мовою:
1. **Критичні алерти** (якщо є — напр., збій `sync-rates`, помилки БД/Sitemap, падіння прода).
2. **Google Search Console** (період, підсумки, динаміка за добу, індексація, лідери запитів/сторінок, пристрої).
3. **Google Analytics 4 + БД Supabase** (реальні користувачі vs власні заходи, канали, топ сторінок, події, realtime, свіжість курсів і метрики з Postgres).
4. **Короткий висновок і 1–3 конкретні рекомендації** (що робити / чи треба щось чіпати зараз).
