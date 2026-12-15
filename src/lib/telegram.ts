import { revalidatePath } from 'next/cache';
import { Bot } from 'grammy';
import type { CurrencyCode } from '@/db/seed-data';
import {
  getBranchesForCity,
  getCities,
  updateBranchRate,
} from '@/lib/data/repository';

const VALID_CURRENCIES = new Set<CurrencyCode>(['USD', 'EUR', 'PLN', 'GBP', 'CHF']);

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

export function getTelegramBot(): Bot | null {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;

  if (!cachedBot) {
    const bot = new Bot(token);

    bot.command('start', async (ctx) => {
      await ctx.reply(
        [
          'Вітаємо у боті КурсРадар для касирів та партнерів!',
          '',
          'Команди:',
          '• /branches [kyiv|lviv|poltava] — список відділень та їхні ID',
          '• /rate <ID> <ВАЛЮТА> <КУПІВЛЯ> <ПРОДАЖ> [ОПТ_КУПІВЛЯ ОПТ_ПРОДАЖ]',
          '',
          'Приклад оновлення:',
          '/rate 1 USD 45.25 45.65 45.32 45.55',
        ].join('\n')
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

    cachedBot = bot;
  }

  return cachedBot;
}

export async function sendAdminAlert(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!token || !chatId) return;

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.error('[Telegram Admin Alert Error]', err);
  }
}
