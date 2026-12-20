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
import { fetchXChangeRates } from './networks/x-change';
import { fetchCentroFinanceRates } from './networks/centro-finance';
import { fetchObmen24Rates } from './networks/obmen24';
import { fetchChangeKyivRates } from './networks/change-kyiv';
import { fetchSwapsRates } from './networks/swaps';
import { fetchExprivatRates } from './networks/exprivat';
import { fetchValutaDpRates } from './networks/valuta-dp';
import { fetchVkurseDpRates } from './networks/vkurse-dp';
import { fetchPidGradusnykomRates } from './networks/pid-gradusnykom';
import { fetchOpankyKharkivRates } from './networks/opanky-kharkiv';
import { fetchGoverlaRates } from './networks/goverla';
import { fetchTheBitokRates } from './networks/thebitok';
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

  // 6. Реальна мережа X-Change (Київ, Полтава)
  try {
    const xcRates = await fetchXChangeRates();
    const xcBranches = allBranches.filter((b) => b.networkSlug === 'x-change');
    let updated = 0;
    let quarantined = 0;

    for (const branch of xcBranches) {
      const cityRates = xcRates.filter((r) => r.citySlug === branch.citySlug);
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

    const msg = `Оновлено ${updated} курсів у ${xcBranches.length} відділеннях X-Change`;
    await recordSyncLog({
      adapterKey: 'x_change',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'x_change',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'x_change',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    await sendAdminAlert(`❌ Помилка адаптера X-Change: ${message}`);
    summaries.push({
      adapterKey: 'x_change',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 7. Реальна мережа Centro-Finance (Львів)
  try {
    const cfRates = await fetchCentroFinanceRates();
    const cfBranches = allBranches.filter((b) => b.networkSlug === 'centro-finance');
    let updated = 0;
    let quarantined = 0;

    for (const branch of cfBranches) {
      for (const rate of cfRates) {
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

    const msg = `Оновлено ${updated} курсів у ${cfBranches.length} відділеннях Centro-Finance`;
    await recordSyncLog({
      adapterKey: 'centro_finance',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'centro_finance',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'centro_finance',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    await sendAdminAlert(`❌ Помилка адаптера Centro-Finance: ${message}`);
    summaries.push({
      adapterKey: 'centro_finance',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 8. Реальна мережа Obmen24 (Харків, Київ, Одеса, Львів, Черкаси, Івано-Франківськ, Луцьк)
  try {
    const o24Rates = await fetchObmen24Rates();
    const o24Branches = allBranches.filter((b) => b.networkSlug === 'obmen24');
    let updated = 0;
    let quarantined = 0;

    for (const branch of o24Branches) {
      const cityRates = o24Rates.filter((r) => r.citySlug === branch.citySlug);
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

    const msg = `Оновлено ${updated} курсів у ${o24Branches.length} відділеннях Obmen24`;
    await recordSyncLog({
      adapterKey: 'obmen24',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'obmen24',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'obmen24',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    summaries.push({
      adapterKey: 'obmen24',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 9. Реальна мережа Change Kyiv (Київ)
  try {
    const chRates = await fetchChangeKyivRates();
    const chBranches = allBranches.filter((b) => b.networkSlug === 'change-kyiv');
    let updated = 0;
    let quarantined = 0;

    for (const branch of chBranches) {
      for (const rate of chRates) {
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

    const msg = `Оновлено ${updated} курсів у ${chBranches.length} відділеннях Change Kyiv`;
    await recordSyncLog({
      adapterKey: 'change_kyiv',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'change_kyiv',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'change_kyiv',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    summaries.push({
      adapterKey: 'change_kyiv',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 10. Реальна мережа Swaps (Київ, Харків — роздріб + опт)
  try {
    const swRates = await fetchSwapsRates();
    const swBranches = allBranches.filter((b) => b.networkSlug === 'swaps');
    let updated = 0;
    let quarantined = 0;

    for (const branch of swBranches) {
      const cityRates = swRates.filter((r) => r.citySlug === branch.citySlug);
      for (const rate of cityRates) {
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

    const msg = `Оновлено ${updated} курсів у ${swBranches.length} відділеннях Swaps`;
    await recordSyncLog({
      adapterKey: 'swaps',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'swaps',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'swaps',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    summaries.push({
      adapterKey: 'swaps',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 11. Реальна мережа Exprivat (Одеса — по відділеннях)
  try {
    const exRates = await fetchExprivatRates();
    const exBranches = allBranches.filter((b) => b.networkSlug === 'exprivat');
    let updated = 0;
    let quarantined = 0;

    for (const branch of exBranches) {
      const exact = exRates.filter((r) =>
        branch.addressUk.toLowerCase().includes(r.addressMatch.toLowerCase())
      );
      const fallback = exact.length > 0 ? exact : exRates;
      const seenCcy = new Set<string>();

      for (const rate of fallback) {
        if (seenCcy.has(rate.currencyCode)) continue;
        seenCcy.add(rate.currencyCode);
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

    const msg = `Оновлено ${updated} курсів у ${exBranches.length} відділеннях Exprivat`;
    await recordSyncLog({
      adapterKey: 'exprivat',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'exprivat',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'exprivat',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    summaries.push({
      adapterKey: 'exprivat',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 12. Реальний пункт обміну Valuta.dp.ua (Дніпро)
  try {
    const vdRates = await fetchValutaDpRates();
    const vdBranches = allBranches.filter((b) => b.networkSlug === 'valuta-dp');
    let updated = 0;
    let quarantined = 0;

    for (const branch of vdBranches) {
      for (const rate of vdRates) {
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

    const msg = `Оновлено ${updated} курсів у ${vdBranches.length} відділеннях Valuta.dp.ua`;
    await recordSyncLog({
      adapterKey: 'valuta_dp',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'valuta_dp',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'valuta_dp',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    summaries.push({
      adapterKey: 'valuta_dp',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 13. Реальний пункт обміну Vkurse.dp.ua (Дніпро)
  try {
    const vkRates = await fetchVkurseDpRates();
    const vkBranches = allBranches.filter((b) => b.networkSlug === 'vkurse-dp');
    let updated = 0;
    let quarantined = 0;

    for (const branch of vkBranches) {
      for (const rate of vkRates) {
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

    const msg = `Оновлено ${updated} курсів у ${vkBranches.length} відділеннях Vkurse.dp.ua`;
    await recordSyncLog({
      adapterKey: 'vkurse_dp',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'vkurse_dp',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'vkurse_dp',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    summaries.push({
      adapterKey: 'vkurse_dp',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 14. Реальний пункт обміну «Під Градусником» (Харків — роздріб + опт)
  try {
    const pgRates = await fetchPidGradusnykomRates();
    const pgBranches = allBranches.filter((b) => b.networkSlug === 'pid-gradusnykom');
    let updated = 0;
    let quarantined = 0;

    for (const branch of pgBranches) {
      for (const rate of pgRates) {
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

    const msg = `Оновлено ${updated} курсів у ${pgBranches.length} відділеннях Під Градусником`;
    await recordSyncLog({
      adapterKey: 'pid_gradusnykom',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'pid_gradusnykom',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'pid_gradusnykom',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    summaries.push({
      adapterKey: 'pid_gradusnykom',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 15. Реальний пункт обміну «Опаньки» (Харків)
  try {
    const opRates = await fetchOpankyKharkivRates();
    const opBranches = allBranches.filter((b) => b.networkSlug === 'opanky-kharkiv');
    let updated = 0;
    let quarantined = 0;

    for (const branch of opBranches) {
      for (const rate of opRates) {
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

    const msg = `Оновлено ${updated} курсів у ${opBranches.length} відділеннях Опаньки`;
    await recordSyncLog({
      adapterKey: 'opanky_kharkiv',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'opanky_kharkiv',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'opanky_kharkiv',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    summaries.push({
      adapterKey: 'opanky_kharkiv',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 16. Реальний пункт обміну «Говерла» (Луцьк — офіційний GraphQL API)
  try {
    const govRates = await fetchGoverlaRates();
    const govBranches = allBranches.filter((b) => b.networkSlug === 'goverla');
    let updated = 0;
    let quarantined = 0;

    for (const branch of govBranches) {
      for (const rate of govRates) {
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

    const msg = `Оновлено ${updated} курсів у ${govBranches.length} відділеннях Говерла`;
    await recordSyncLog({
      adapterKey: 'goverla',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'goverla',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'goverla',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    summaries.push({
      adapterKey: 'goverla',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  // 17. Реальна мережа TheBitok (Біла Церква)
  try {
    const tbRates = await fetchTheBitokRates();
    const tbBranches = allBranches.filter((b) => b.networkSlug === 'thebitok');
    let updated = 0;
    let quarantined = 0;

    for (const branch of tbBranches) {
      for (const rate of tbRates) {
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

    const msg = `Оновлено ${updated} курсів у ${tbBranches.length} відділеннях TheBitok`;
    await recordSyncLog({
      adapterKey: 'thebitok',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    summaries.push({
      adapterKey: 'thebitok',
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: 'thebitok',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    summaries.push({
      adapterKey: 'thebitok',
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
  }

  return summaries;
}
