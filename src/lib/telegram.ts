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
      const payload = (ctx.match || '').trim();
      const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? '');

      // Deep-link активація алерту в 1 клік: t.me/kursradar_ua_bot?start=alert_kyiv_USD_buy_45_25
      const alertMatch = payload.match(
        /^alert_([a-z-]+)_([A-Za-z]{3})_(buy|sell)_(\d+(?:[._]\d+)?)$/
      );
      if (alertMatch && chatId) {
        const citySlug = alertMatch[1].toLowerCase();
        const currencyCode = alertMatch[2].toUpperCase() as CurrencyCode;
        const operation = alertMatch[3].toLowerCase() as 'buy' | 'sell';
        const targetRate = Number(alertMatch[4].replace('_', '.'));

        if (
          VALID_CITIES.has(citySlug) &&
          VALID_CURRENCIES.has(currencyCode) &&
          Number.isFinite(targetRate) &&
          targetRate > 0 &&
          targetRate <= 500
        ) {
          try {
            const created = await createRateAlert({
              chatId,
              citySlug,
              currencyCode,
              operation,
              targetRate,
            });
            await ctx.reply(
              [
                `✅ Сповіщення #${created.id} активовано в 1 клік!`,
                `Місто: ${citySlug} • Валюта: ${currencyCode}`,
                operation === 'buy'
                  ? `Повідомимо, щойно продаж (купівля для вас) опуститься до ≤ ${targetRate.toFixed(2)} ₴`
                  : `Повідомимо, щойно купівля (здача для вас) підніметься до ≥ ${targetRate.toFixed(2)} ₴`,
                '',
                'Переглянути всі алерти: /alerts',
              ].join('\n')
            );
            return;
          } catch {
            // Fall through to standard welcome message on error
          }
        }
      }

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

export function escapeTelegramHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
  options?: {
    parseMode?: 'HTML';
    disableWebPagePreview?: boolean;
    button?: { text: string; url: string };
  }
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !chatId) return false;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        ...(options?.parseMode ? { parse_mode: options.parseMode } : {}),
        ...(options?.disableWebPagePreview != null
          ? { link_preview_options: { is_disabled: options.disableWebPagePreview } }
          : {}),
        ...(options?.button
          ? {
              reply_markup: {
                inline_keyboard: [[{ text: options.button.text, url: options.button.url }]],
              },
            }
          : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch (err) {
    console.error('[Telegram Send Error]', err);
    return false;
  }
}

export async function sendTelegramPhoto(
  chatId: string,
  photoUrl: string,
  caption: string,
  options?: {
    parseMode?: 'HTML';
    button?: { text: string; url: string };
  }
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !chatId || !photoUrl) return false;

  const replyMarkup = options?.button
    ? {
        inline_keyboard: [[{ text: options.button.text, url: options.button.url }]],
      }
    : undefined;

  // 1) Спроба передати URL напряму (найшвидше для публічних CDN)
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        photo: photoUrl,
        caption,
        ...(options?.parseMode ? { parse_mode: options.parseMode } : {}),
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (res.ok) return true;
    const errText = await res.text().catch(() => '');
    console.warn('[Telegram Photo URL fallback to upload]', res.status, errText);
  } catch (err) {
    console.warn('[Telegram Photo URL Error]', err);
  }

  // 2) Фолбек: завантажуємо картинку першоджерела на сервері й передаємо файлом (обходить hotlink-захист)
  try {
    const imgRes = await fetch(photoUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    });
    if (!imgRes.ok) return false;

    const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
    if (!contentType.toLowerCase().startsWith('image/')) return false;

    const arrayBuf = await imgRes.arrayBuffer();
    if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 9 * 1024 * 1024) {
      return false;
    }

    const ext = contentType.includes('png')
      ? 'png'
      : contentType.includes('webp')
        ? 'webp'
        : 'jpg';
    const form = new FormData();
    form.append('chat_id', chatId);
    form.append('photo', new Blob([arrayBuf], { type: contentType }), `source.${ext}`);
    form.append('caption', caption);
    if (options?.parseMode) form.append('parse_mode', options.parseMode);
    if (replyMarkup) form.append('reply_markup', JSON.stringify(replyMarkup));

    const uploadRes = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => '');
      console.error('[Telegram Photo Upload HTTP Error]', uploadRes.status, errText);
    }
    return uploadRes.ok;
  } catch (err) {
    console.error('[Telegram Photo Upload Error]', err);
    return false;
  }
}

export async function sendChannelPhoto(
  photoUrl: string,
  caption: string,
  options?: {
    parseMode?: 'HTML';
    button?: { text: string; url: string };
  }
): Promise<{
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
  const ok = await sendTelegramPhoto(channelId, photoUrl, caption, options);
  return ok
    ? { sent: true }
    : { sent: false, reason: 'Не вдалося опублікувати фото-пост у Telegram-канал' };
}

export async function sendAdminAlert(text: string): Promise<void> {
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!chatId) return;
  await sendTelegramMessage(chatId, text);
}

export async function sendChannelPost(
  text: string,
  options?: {
    parseMode?: 'HTML';
    disableWebPagePreview?: boolean;
    button?: { text: string; url: string };
  }
): Promise<{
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
  const ok = await sendTelegramMessage(channelId, text, options);
  return ok
    ? { sent: true }
    : { sent: false, reason: 'Не вдалося опублікувати пост (перевірте права бота в каналі)' };
}

function extractArticleHighlights(content: string, maxBullets = 3): string[] {
  const lines = content
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const explicitBullets = lines
    .filter((l) => l.startsWith('- '))
    .map((l) => l.replace(/^-\s+/, '').trim())
    .filter((l) => l.length >= 20 && l.length <= 180);

  if (explicitBullets.length >= 2) {
    return explicitBullets.slice(0, maxBullets);
  }

  const paragraphs = lines.filter(
    (l) => !l.startsWith('## ') && !l.startsWith('За матеріалами') && l.length >= 45
  );
  const bullets: string[] = [];
  for (const p of paragraphs) {
    const firstSentence = p.split(/(?<=[.!?])\s+/)[0]?.trim();
    if (firstSentence && firstSentence.length >= 30 && firstSentence.length <= 190) {
      bullets.push(firstSentence);
    }
    if (bullets.length >= maxBullets) break;
  }
  return bullets;
}

/**
 * Публікує повноцінний медіа-пост статті у Telegram-канал із картинкою з першоджерела (якщо є),
 * ключовими тезами та кнопкою переходу на повний текст (із надійним фолбеком на sendMessage).
 */
export async function sendChannelArticlePost(article: {
  title: string;
  excerpt: string;
  content?: string;
  slug: string;
  imageUrl?: string | null;
  highlights?: string[];
  marketLine?: string | null;
}): Promise<{ sent: boolean; withPhoto?: boolean; reason?: string }> {
  const channelId = process.env.TELEGRAM_CHANNEL_ID?.trim();
  if (!channelId) {
    return {
      sent: false,
      reason: 'TELEGRAM_CHANNEL_ID не задано у змінних середовища Vercel',
    };
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kursradar.com.ua').replace(
    /\/$/,
    ''
  );
  const articleUrl = `${siteUrl}/news/${article.slug}`;
  const coverPhotoUrl = article.imageUrl?.trim() || null;

  const bullets =
    article.highlights && article.highlights.length > 0
      ? article.highlights.slice(0, 3)
      : article.content
        ? extractArticleHighlights(article.content, 2)
        : [];

  const titleHtml = `<b>📰 ${escapeTelegramHtml(article.title.slice(0, 160))}</b>`;
  const excerptHtml = escapeTelegramHtml(article.excerpt.slice(0, 280));
  const bulletsHtml =
    bullets.length > 0
      ? bullets.map((b) => `• ${escapeTelegramHtml(b.slice(0, 150))}`).join('\n')
      : '';
  const marketHtml = article.marketLine
    ? `💱 <i>${escapeTelegramHtml(article.marketLine.slice(0, 140))}</i>`
    : '';
  const footerHtml = `👉 <a href="${articleUrl}">Читати повністю на КурсРадар</a>`;

  const captionParts = [titleHtml, '', excerptHtml];
  if (bulletsHtml) captionParts.push('', bulletsHtml);
  if (marketHtml) captionParts.push('', marketHtml);
  captionParts.push('', footerHtml);

  let caption = captionParts.join('\n');
  if (caption.length > 990) {
    caption = [titleHtml, '', excerptHtml, ...(marketHtml ? ['', marketHtml] : []), '', footerHtml]
      .join('\n')
      .slice(0, 1000);
  }

  const button = { text: '📖 Читати статтю повністю', url: articleUrl };

  if (coverPhotoUrl) {
    const photoSent = await sendTelegramPhoto(channelId, coverPhotoUrl, caption, {
      parseMode: 'HTML',
      button,
    });
    if (photoSent) {
      return { sent: true, withPhoto: true };
    }
  }

  const textFallback = await sendTelegramMessage(channelId, caption, {
    parseMode: 'HTML',
    disableWebPagePreview: false,
    button,
  });
  return textFallback
    ? { sent: true, withPhoto: false }
    : { sent: false, reason: 'Не вдалося опублікувати статтю в Telegram-канал' };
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
