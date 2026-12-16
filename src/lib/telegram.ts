import { revalidatePath } from 'next/cache';
import { Bot } from 'grammy';
import { SEED_CITIES, type CurrencyCode } from '@/db/seed-data';
import { getBranchCashierIds, isCashierForBranch } from '@/lib/data/partners';
import {
  createRateAlert,
  deleteRateAlert,
  getBookingByCode,
  getBranchesForCity,
  getCities,
  getUserRateAlerts,
  respondToBooking,
  updateBranchRate,
  type BookingDTO,
  type TriggeredAlertDTO,
} from '@/lib/data/repository';

const VALID_CURRENCIES = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);
const VALID_CITIES = new Set(SEED_CITIES.map((c) => c.slug));

let cachedBot: Bot | null = null;

function getAllowedCashierIds(): Set<string> {
  const raw = process.env.TELEGRAM_CASHIER_IDS || '';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

function getBookingResponderIds(): Set<string> {
  const ids = getAllowedCashierIds();
  const admin = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();
  if (admin) ids.add(admin);
  return ids;
}

export function getTelegramBot(): Bot | null {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;

  if (!cachedBot) {
    const bot = new Bot(token);

    bot.command('start', async (ctx) => {
      await ctx.reply(
        [
          'Вітаємо у боті КурсРадар (kursradar.com.ua)!',
          '',
          '🔔 Сповіщення про вигідний курс (для всіх):',
          '• /alert <місто> <валюта> [buy|sell] <курс>',
          '  Приклади:',
          '  /alert kyiv USD buy 45.40 — коли купити $ можна дешевше 45.40 ₴',
          '  /alert lviv EUR sell 49.45 — коли здати € можна дорожче 49.45 ₴',
          '• /alerts — ваші активні сповіщення',
          '• /delalert <ID> — видалити сповіщення',
          '',
          '💼 Команди для партнерів і касирів:',
          '• /branches [місто] — список відділень та ID (напр. /branches kyiv)',
          '• /rate <ID> <ВАЛЮТА> <КУПІВЛЯ> <ПРОДАЖ> [ОПТ_КУПІВЛЯ ОПТ_ПРОДАЖ]',
          '• Запити клієнтів на підтвердження курсу приходять сюди з кнопками «Підтвердити / Відхилити»',
        ].join('\n')
      );
    });

    bot.command('alert', async (ctx) => {
      const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? '');
      if (!chatId) return;

      const args = (ctx.match || '').trim().split(/\s+/).filter(Boolean);
      if (args.length < 3) {
        await ctx.reply(
          [
            'Формат команди:',
            '/alert <місто> <валюта> [buy|sell] <курс>',
            '',
            'Доступні міста: kyiv, lviv, poltava',
            'Доступні валюти: USD, EUR, PLN, GBP, CHF',
            'Приклад: /alert kyiv USD buy 45.40',
          ].join('\n')
        );
        return;
      }

      const citySlug = args[0].toLowerCase();
      const currencyCode = args[1].toUpperCase() as CurrencyCode;

      let operation: 'buy' | 'sell' = 'buy';
      let rateRaw = args[2];
      if (args.length >= 4 && (args[2].toLowerCase() === 'buy' || args[2].toLowerCase() === 'sell')) {
        operation = args[2].toLowerCase() === 'sell' ? 'sell' : 'buy';
        rateRaw = args[3];
      }

      const targetRate = Number(rateRaw.replace(',', '.'));

      if (!VALID_CITIES.has(citySlug)) {
        await ctx.reply(
          `Невідоме місто. Приклади: kyiv, lviv, odesa, dnipro, kharkiv, poltava, vinnytsia (усього ${VALID_CITIES.size} міст на kursradar.com.ua/cities).`
        );
        return;
      }
      if (!VALID_CURRENCIES.has(currencyCode)) {
        await ctx.reply('Невідома валюта. Доступні: USD, EUR, PLN, GBP, CHF.');
        return;
      }
      if (!Number.isFinite(targetRate) || targetRate <= 0 || targetRate > 500) {
        await ctx.reply('Вкажіть коректний цільовий курс, наприклад: 45.40');
        return;
      }

      try {
        const created = await createRateAlert({
          chatId,
          citySlug,
          currencyCode,
          operation,
          targetRate,
        });

        const conditionText =
          operation === 'buy'
            ? `купити ${currencyCode} можна буде за ≤ ${targetRate.toFixed(2)} ₴`
            : `продати ${currencyCode} можна буде за ≥ ${targetRate.toFixed(2)} ₴`;

        await ctx.reply(
          `✅ Підписку #${created.id} створено!\nПовідомлю вас, щойно у місті ${citySlug} ${conditionText}.\n\nПереглянути всі: /alerts`
        );
      } catch (err) {
        await ctx.reply(
          `❌ ${err instanceof Error ? err.message : 'Не вдалося створити підписку'}`
        );
      }
    });

    bot.command('alerts', async (ctx) => {
      const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? '');
      if (!chatId) return;

      const list = await getUserRateAlerts(chatId);
      if (list.length === 0) {
        await ctx.reply(
          'У вас поки немає активних сповіщень.\nСтворіть перше: /alert kyiv USD buy 45.40'
        );
        return;
      }

      const lines = list.map((a) => {
        const sign = a.operation === 'buy' ? 'купівля ≤' : 'продаж ≥';
        return `#${a.id} — ${a.citySlug.toUpperCase()} ${a.currencyCode} (${sign} ${a.targetRate.toFixed(2)} ₴)`;
      });
      lines.push('', 'Щоб видалити: /delalert <ID>');
      await ctx.reply(lines.join('\n'));
    });

    bot.command('delalert', async (ctx) => {
      const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? '');
      const id = Number((ctx.match || '').trim());
      if (!chatId || !Number.isInteger(id) || id <= 0) {
        await ctx.reply('Вкажіть ID підписки: /delalert 1');
        return;
      }

      const ok = await deleteRateAlert(chatId, id);
      await ctx.reply(
        ok ? `🗑️ Підписку #${id} видалено.` : `Підписку #${id} не знайдено.`
      );
    });

    bot.command('branches', async (ctx) => {
      const senderId = String(ctx.from?.id ?? '');
      const allowed = getAllowedCashierIds();

      if (allowed.size > 0 && !allowed.has(senderId)) {
        await ctx.reply(
          `Ваш Telegram ID (${senderId}) ще не додано до списку авторизованих касирів.`
        );
        return;
      }

      const cityFilter = (ctx.match || '').trim().toLowerCase();
      const cities = await getCities();
      const targetCities = cityFilter
        ? cities.filter((c) => c.slug === cityFilter)
        : cities;

      if (targetCities.length === 0) {
        await ctx.reply('Місто не знайдено. Доступні: kyiv, lviv, poltava.');
        return;
      }

      const lines: string[] = [];
      for (const city of targetCities) {
        const list = await getBranchesForCity({ citySlug: city.slug });
        lines.push(`📍 ${city.nameUk} (${city.slug}):`);
        for (const b of list) {
          lines.push(`  #${b.id} — ${b.networkName}, ${b.addressUk}`);
        }
        lines.push('');
      }

      await ctx.reply(lines.join('\n').trim());
    });

    bot.command('rate', async (ctx) => {
      const senderId = String(ctx.from?.id ?? '');
      const allowed = getAllowedCashierIds();

      if (allowed.size > 0 && !allowed.has(senderId)) {
        await ctx.reply(
          `Ваш Telegram ID (${senderId}) ще не додано до списку авторизованих касирів. Зверніться до адміністратора.`
        );
        return;
      }

      const args = (ctx.match || '').trim().split(/\s+/);
      if (args.length < 4) {
        await ctx.reply(
          'Невірний формат. Приклад: /rate 1 USD 45.25 45.65 [45.32 45.55]'
        );
        return;
      }

      const branchId = Number(args[0]);
      const currencyCode = args[1].toUpperCase() as CurrencyCode;
      const buyRate = Number(args[2].replace(',', '.'));
      const sellRate = Number(args[3].replace(',', '.'));
      const wholesaleBuyRate = args[4] ? Number(args[4].replace(',', '.')) : null;
      const wholesaleSellRate = args[5] ? Number(args[5].replace(',', '.')) : null;

      if (!Number.isInteger(branchId) || !VALID_CURRENCIES.has(currencyCode)) {
        await ctx.reply(
          'Перевірте ID відділення (дивіться /branches) та код валюти (USD, EUR, PLN, GBP, CHF).'
        );
        return;
      }

      try {
        const result = await updateBranchRate({
          branchId,
          currencyCode,
          buyRate,
          sellRate,
          wholesaleBuyRate,
          wholesaleSellRate,
          source: 'telegram',
        });

        try {
          revalidatePath('/', 'layout');
        } catch {
          // Ignore when executed outside Next.js request lifecycle
        }

        if (result.quarantined) {
          await ctx.reply(
            `⚠️ Курс відправлено на перевірку (карантин): ${result.reason ?? 'аномальне відхилення'}.`
          );
          await sendAdminAlert(
            `🚨 Карантин курсу через Telegram\nВідділення #${branchId} (${currencyCode}): ${buyRate} / ${sellRate}\nПричина: ${result.reason}`
          );
          return;
        }

        await ctx.reply(
          `✅ Оновлено відділення #${branchId}: ${currencyCode} ${buyRate.toFixed(2)} / ${sellRate.toFixed(2)}`
        );
      } catch (err) {
        await ctx.reply(
          `❌ Помилка оновлення: ${err instanceof Error ? err.message : 'невідома помилка'}`
        );
      }
    });

    bot.command('myid', async (ctx) => {
      await ctx.reply(
        `Ваш Telegram ID: ${ctx.from?.id}\nПередайте його власнику мережі, щоб вас додали касиром у кабінеті партнера kursradar.com.ua/partner`
      );
    });

    bot.callbackQuery(/^bk:(c|d):(KR-[A-Z0-9]+)$/, async (ctx) => {
      const senderId = String(ctx.from?.id ?? '');
      const existing = await getBookingByCode(ctx.match[2]);
      const authorized =
        getBookingResponderIds().has(senderId) ||
        (existing != null && (await isCashierForBranch(senderId, existing.branchId)));

      if (!authorized) {
        await ctx.answerCallbackQuery({
          text: 'Ви не авторизовані для підтвердження запитів',
          show_alert: true,
        });
        return;
      }

      const decision = ctx.match[1] === 'c' ? 'confirmed' : 'declined';
      const result = await respondToBooking(ctx.match[2], decision);

      if (!result.changed || !result.booking) {
        await ctx.answerCallbackQuery({
          text: result.reason ?? 'Не вдалося оновити запит',
          show_alert: true,
        });
        return;
      }

      await ctx.answerCallbackQuery({
        text: decision === 'confirmed' ? 'Запит підтверджено' : 'Запит відхилено',
      });

      const stamp = decision === 'confirmed' ? '✅ ПІДТВЕРДЖЕНО' : '❌ ВІДХИЛЕНО';
      try {
        await ctx.editMessageText(`${formatBookingMessage(result.booking)}\n\n${stamp}`);
      } catch {
        // повідомлення могло не змінитися
      }
    });

    cachedBot = bot;
  }

  return cachedBot;
}

export async function sendTelegramMessage(chatId: string, text: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !chatId) return false;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch (err) {
    console.error('[Telegram Send Error]', err);
    return false;
  }
}

export async function sendAdminAlert(text: string): Promise<void> {
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!chatId) return;
  await sendTelegramMessage(chatId, text);
}

export async function sendChannelPost(text: string): Promise<{
  sent: boolean;
  reason?: string;
}> {
  const channelId = process.env.TELEGRAM_CHANNEL_ID?.trim();
  if (!channelId) {
    return {
      sent: false,
      reason: 'TELEGRAM_CHANNEL_ID не задано у змінних середовища Vercel',
    };
  }
  const ok = await sendTelegramMessage(channelId, text);
  return ok
    ? { sent: true }
    : { sent: false, reason: 'Не вдалося опублікувати пост (перевірте права бота в каналі)' };
}

export async function sendUserRateAlert(alert: TriggeredAlertDTO): Promise<boolean> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(
    /\/$/,
    ''
  );
  const actionLabel =
    alert.operation === 'buy'
      ? `Купити ${alert.currencyCode} можна за ${alert.bestRate.toFixed(2)} ₴ (ваша ціль ≤ ${alert.targetRate.toFixed(2)} ₴)`
      : `Продати ${alert.currencyCode} можна за ${alert.bestRate.toFixed(2)} ₴ (ваша ціль ≥ ${alert.targetRate.toFixed(2)} ₴)`;

  const message = [
    `🔔 КурсРадар — спрацювало сповіщення (#${alert.alertId})`,
    `📍 ${alert.cityNameUk}: ${actionLabel}`,
    `🏦 ${alert.bestBranchName} (${alert.bestBranchAddress})`,
    '',
    `👉 Відкрити відділення: ${siteUrl}/${alert.citySlug}/branch/${alert.bestBranchSlug}`,
    `Усі підписки: /alerts • Видалити: /delalert ${alert.alertId}`,
  ].join('\n');

  return sendTelegramMessage(alert.chatId, message);
}

function formatBookingMessage(b: BookingDTO): string {
  const action = b.operation === 'buy' ? 'Купує' : 'Продає';
  const until = new Date(b.expiresAt).toLocaleTimeString('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Kyiv',
  });

  return [
    `🧾 Запит на підтвердження курсу ${b.code}`,
    `🏦 ${b.branchName} — ${b.branchAddress}`,
    `👤 ${b.customerName}, ${b.customerPhone}`,
    `💱 ${action} ${b.amount} ${b.currencyCode} за курсом ${b.lockedRate.toFixed(2)} ₴${b.isWholesale ? ' (опт)' : ''}`,
    `💰 Разом: ${b.totalUah.toFixed(2)} ₴`,
    `⏳ Курс зафіксовано до ${until} (Київ)`,
  ].join('\n');
}

/**
 * Надсилає касирам (та адміну) запит на підтвердження бронювання з кнопками.
 * Повертає кількість успішно доставлених повідомлень.
 */
export async function sendBookingToCashiers(booking: BookingDTO): Promise<number> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return 0;

  const branchCashiers = await getBranchCashierIds(booking.branchId).catch(() => []);
  const admin = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();
  const recipients =
    branchCashiers.length > 0
      ? [...new Set([...branchCashiers, ...(admin ? [admin] : [])])]
      : [...getBookingResponderIds()];
  let delivered = 0;

  for (const chatId of recipients) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: formatBookingMessage(booking),
          reply_markup: {
            inline_keyboard: [
              [
                { text: '✅ Підтвердити', callback_data: `bk:c:${booking.code}` },
                { text: '❌ Відхилити', callback_data: `bk:d:${booking.code}` },
              ],
            ],
          },
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) delivered++;
    } catch (err) {
      console.error('[Telegram Booking Error]', err);
    }
  }

  return delivered;
}
