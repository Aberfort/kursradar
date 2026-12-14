import {
  getBranchesForCity,
  getCities,
  recordSyncLog,
  updateBranchRate,
  upsertBenchmarks,
} from '@/lib/data/repository';
import { fetchNbuOfficialRates } from './nbu';
import { fetchMonobankRates, fetchPrivatBankCashRates } from './banks';
import { fetchKytGroupRates } from './networks/kyt-group';
import { fetchNamomenteRates } from './networks/namomente';
import { sendAdminAlert } from '@/lib/telegram';

export interface SyncRunSummary {
  adapterKey: string;
  status: 'success' | 'error';
  updatedCount: number;
  quarantinedCount: number;
  message: string;
}

export async function runAllSyncAdapters(): Promise<SyncRunSummary[]> {
  const summaries: SyncRunSummary[] = [];

  // 1. Офіційний курс НБУ
  try {
    const nbuRates = await fetchNbuOfficialRates();
    await upsertBenchmarks(nbuRates);
    const msg = `Оновлено ${nbuRates.length} валют з API НБУ`;
    await recordSyncLog({
      adapterKey: 'nbu_official',
      status: 'success',
      updatedCount: nbuRates.length,
      quarantinedCount: 0,
      message: msg,
    });
    summaries.push({
      adapterKey: 'nbu_official',
      status: 'success',
      updatedCount: nbuRates.length,
      quarantinedCount: 0,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'nbu_official',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    await sendAdminAlert(`❌ Помилка синхронізації НБУ: ${message}`);
    summaries.push({
      adapterKey: 'nbu_official',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 2. Готівковий курс ПриватБанку
  try {
    const pbRates = await fetchPrivatBankCashRates();
    await upsertBenchmarks(pbRates);
    const msg = `Оновлено ${pbRates.length} валют ПриватБанку`;
    await recordSyncLog({
      adapterKey: 'privatbank_cash',
      status: 'success',
      updatedCount: pbRates.length,
      quarantinedCount: 0,
      message: msg,
    });
    summaries.push({
      adapterKey: 'privatbank_cash',
      status: 'success',
      updatedCount: pbRates.length,
      quarantinedCount: 0,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'privatbank_cash',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    summaries.push({
      adapterKey: 'privatbank_cash',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 3. Картковий курс Monobank
  try {
    const monoRates = await fetchMonobankRates();
    await upsertBenchmarks(monoRates);
    const msg = `Оновлено ${monoRates.length} валют Monobank`;
    await recordSyncLog({
      adapterKey: 'monobank_card',
      status: 'success',
      updatedCount: monoRates.length,
      quarantinedCount: 0,
      message: msg,
    });
    summaries.push({
      adapterKey: 'monobank_card',
      status: 'success',
      updatedCount: monoRates.length,
      quarantinedCount: 0,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'monobank_card',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    summaries.push({
      adapterKey: 'monobank_card',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // Завантажуємо всі активні відділення по містах для мапінгу курсів мереж
  const allCities = await getCities();
  const branchGroups = await Promise.all(
    allCities.map((c) => getBranchesForCity({ citySlug: c.slug }))
  );
  const allBranches = branchGroups.flat();

  // 4. Реальна мережа КИТ Group / Обмінка24 (Київ, Львів, Полтава)
  try {
    const kytRates = await fetchKytGroupRates();
    const kytBranches = allBranches.filter((b) => b.networkSlug === 'kyt-group');
    let updated = 0;
    let quarantined = 0;

    for (const branch of kytBranches) {
      const cityRates = kytRates.filter((r) => r.citySlug === branch.citySlug);
      const currenciesSeen = new Set<string>();

      // Спочатку шукаємо точний курс під конкретний deskID відділення, інакше беремо загальний курс міста (deskId === null)
      const specificRates = branch.externalDeskId
        ? cityRates.filter((r) => r.deskId === branch.externalDeskId)
        : [];
      const fallbackRates = cityRates.filter((r) => r.deskId === null);

      for (const rate of [...specificRates, ...fallbackRates]) {
        if (currenciesSeen.has(rate.currencyCode)) continue;
        currenciesSeen.add(rate.currencyCode);

        const res = await updateBranchRate({
          branchId: branch.id,
          currencyCode: rate.currencyCode,
          buyRate: rate.buyRate,
          sellRate: rate.sellRate,
          wholesaleBuyRate: rate.wholesaleBuyRate,
          wholesaleSellRate: rate.wholesaleSellRate,
          wholesaleMinAmount: rate.wholesaleMinAmount,
          source: 'scraper',
        });
        updated++;
        if (res.quarantined) quarantined++;
      }
    }

    const msg = `Оновлено ${updated} курсів у ${kytBranches.length} відділеннях КИТ Group`;
    await recordSyncLog({
      adapterKey: 'kyt_group',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'kyt_group',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'kyt_group',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    await sendAdminAlert(`❌ Помилка адаптера КИТ Group: ${message}`);
    summaries.push({
      adapterKey: 'kyt_group',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 5. Реальна мережа Namomente (Київ, Львів, Полтава)
  try {
    const nmRates = await fetchNamomenteRates();
    const nmBranches = allBranches.filter((b) => b.networkSlug === 'namomente');
    let updated = 0;
    let quarantined = 0;

    for (const branch of nmBranches) {
      const cityRates = nmRates.filter((r) => r.citySlug === branch.citySlug);
      for (const rate of cityRates) {
        const res = await updateBranchRate({
          branchId: branch.id,
          currencyCode: rate.currencyCode,
          buyRate: rate.buyRate,
          sellRate: rate.sellRate,
          source: 'scraper',
        });
        updated++;
        if (res.quarantined) quarantined++;
      }
    }

    const msg = `Оновлено ${updated} курсів у ${nmBranches.length} відділеннях Namomente`;
    await recordSyncLog({
      adapterKey: 'namomente',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'namomente',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'namomente',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    await sendAdminAlert(`❌ Помилка адаптера Namomente: ${message}`);
    summaries.push({
      adapterKey: 'namomente',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  return summaries;
}
