import {
  batchUpdateBranchRates,
  getAllActiveBranchesWithRates,
  recordSyncLog,
  updateBranchRate,
  upsertBenchmarks,
} from '@/lib/data/repository';
type CurrencyCode = Parameters<typeof updateBranchRate>[0]['currencyCode'];
type BenchmarkRates = Parameters<typeof upsertBenchmarks>[0];
import { fetchNbuOfficialRates } from './nbu';
import {
  fetchMonobankRates,
  fetchOtpBankCashRates,
  fetchPrivatBankCardRates,
  fetchPrivatBankCashRates,
  fetchPumbCashRates,
  fetchRaiffeisenRates,
} from './banks';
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
import { fetchGarantMoneyRates } from './networks/garant-money';
import { fetchMoney24Rates } from './networks/money24';
import { sendAdminAlert } from '@/lib/telegram';

export interface SyncRunSummary {
  adapterKey: string;
  status: 'success' | 'error';
  updatedCount: number;
  quarantinedCount: number;
  message: string;
}

interface BranchRateUpdateTask {
  branchId: number;
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
  wholesaleBuyRate?: number | null;
  wholesaleSellRate?: number | null;
  wholesaleMinAmount?: number | null;
}

/**
 * Простий лімітер паралельності (semaphore) для обмеження кількості одночасних записів у БД,
 * щоб паралельна синхронізація 14 мереж була швидкою (8–18 с), але не перевантажувала Neon.
 */
function createConcurrencyLimiter(maxConcurrent: number) {
  let active = 0;
  const queue: Array<() => void> = [];

  return async function limit<T>(fn: () => Promise<T>): Promise<T> {
    if (active >= maxConcurrent) {
      await new Promise<void>((resolve) => queue.push(resolve));
    }
    active++;
    try {
      return await fn();
    } finally {
      active--;
      const next = queue.shift();
      if (next) next();
    }
  };
}

async function runBenchmarkAdapter(params: {
  adapterKey: string;
  label: string;
  alertOnError?: boolean;
  fetchFn: () => Promise<BenchmarkRates>;
}): Promise<SyncRunSummary> {
  try {
    const rates = await params.fetchFn();
    await upsertBenchmarks(rates);
    const msg = `Оновлено ${rates.length} валют ${params.label}`;
    await recordSyncLog({
      adapterKey: params.adapterKey,
      status: 'success',
      updatedCount: rates.length,
      quarantinedCount: 0,
      message: msg,
    });
    return {
      adapterKey: params.adapterKey,
      status: 'success',
      updatedCount: rates.length,
      quarantinedCount: 0,
      message: msg,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: params.adapterKey,
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    if (params.alertOnError) {
      await sendAdminAlert(`❌ Помилка синхронізації ${params.label}: ${message}`);
    }
    return {
      adapterKey: params.adapterKey,
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    };
  }
}

async function runNetworkAdapter(params: {
  adapterKey: string;
  label: string;
  branchCount: number;
  alertOnError?: boolean;
  dbLimit: ReturnType<typeof createConcurrencyLimiter>;
  collectTasks: () => Promise<BranchRateUpdateTask[]>;
}): Promise<SyncRunSummary> {
  try {
    const tasks = await params.collectTasks();
    const results = await params.dbLimit(() =>
      batchUpdateBranchRates(
        tasks.map((task) => ({
          branchId: task.branchId,
          currencyCode: task.currencyCode,
          buyRate: task.buyRate,
          sellRate: task.sellRate,
          wholesaleBuyRate: task.wholesaleBuyRate,
          wholesaleSellRate: task.wholesaleSellRate,
          wholesaleMinAmount: task.wholesaleMinAmount,
          source: 'scraper' as const,
        }))
      )
    );

    const updated = results.length;
    const quarantined = results.filter((r) => r.quarantined).length;
    const msg = `Оновлено ${updated} курсів у ${params.branchCount} відділеннях ${params.label}`;
    await recordSyncLog({
      adapterKey: params.adapterKey,
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    });
    return {
      adapterKey: params.adapterKey,
      status: 'success',
      updatedCount: updated,
      quarantinedCount: quarantined,
      message: msg,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await recordSyncLog({
      adapterKey: params.adapterKey,
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    });
    if (params.alertOnError) {
      await sendAdminAlert(`❌ Помилка адаптера ${params.label}: ${message}`);
    }
    return {
      adapterKey: params.adapterKey,
      status: 'error',
      updatedCount: 0,
      quarantinedCount: 0,
      message,
    };
  }
}

export async function runAllSyncAdapters(): Promise<SyncRunSummary[]> {
  // Фаза 1: Бенчмарки та офіційні банки (НБУ, ПриватБанк, Monobank, ПУМБ, Райффайзен, ОТП) паралельно
  const benchmarkSummaries = await Promise.all([
    runBenchmarkAdapter({
      adapterKey: 'nbu_official',
      label: 'з API НБУ',
      alertOnError: true,
      fetchFn: fetchNbuOfficialRates,
    }),
    runBenchmarkAdapter({
      adapterKey: 'privatbank_cash',
      label: 'ПриватБанку (готівка)',
      fetchFn: fetchPrivatBankCashRates,
    }),
    runBenchmarkAdapter({
      adapterKey: 'privatbank_card',
      label: 'ПриватБанку (картка)',
      fetchFn: fetchPrivatBankCardRates,
    }),
    runBenchmarkAdapter({
      adapterKey: 'monobank_card',
      label: 'Monobank',
      fetchFn: fetchMonobankRates,
    }),
    runBenchmarkAdapter({
      adapterKey: 'pumb_cash',
      label: 'ПУМБ (готівка)',
      fetchFn: fetchPumbCashRates,
    }),
    // raiffeisen.ua гео-блокує IP датацентру Vercel (iad1) кодом HTTP 403;
    // запускаємо адаптер локально або коли явно дозволено через ENABLE_RAIFFEISEN_SCRAPER=1.
    ...(process.env.VERCEL !== '1' || process.env.ENABLE_RAIFFEISEN_SCRAPER === '1'
      ? [
          runBenchmarkAdapter({
            adapterKey: 'raiffeisen_bank',
            label: 'Райффайзен Банку',
            fetchFn: fetchRaiffeisenRates,
          }),
        ]
      : []),
    runBenchmarkAdapter({
      adapterKey: 'otpbank_cash',
      label: 'ОТП Банку (готівка)',
      fetchFn: fetchOtpBankCashRates,
    }),
  ]);

  // Завантажуємо всі активні відділення одним батч-запитом для мапінгу курсів мереж
  const allBranches = await getAllActiveBranchesWithRates();

  // Спільний лімітер на одночасні записи у Neon (оптимально для serverless HTTP)
  const dbLimit = createConcurrencyLimiter(20);

  const byNetwork = (slug: string) => allBranches.filter((b) => b.networkSlug === slug);

  // Фаза 2: Усі 14 мереж обмінників запускаються паралельно
  const kytBranches = byNetwork('kyt-group');
  const nmBranches = byNetwork('namomente');
  const xcBranches = byNetwork('x-change');
  const cfBranches = byNetwork('centro-finance');
  const o24Branches = byNetwork('obmen24');
  const chBranches = byNetwork('change-kyiv');
  const swBranches = byNetwork('swaps');
  const exBranches = byNetwork('exprivat');
  const vdBranches = byNetwork('valuta-dp');
  const vkBranches = byNetwork('vkurse-dp');
  const pgBranches = byNetwork('pid-gradusnykom');
  const opBranches = byNetwork('opanky-kharkiv');
  const govBranches = byNetwork('goverla');
  const tbBranches = byNetwork('thebitok');
  const gmBranches = byNetwork('garant-money');
  const m24Branches = byNetwork('money24');

  const networkSummaries = await Promise.all([
    // 4. КИТ Group / Обмінка24
    runNetworkAdapter({
      adapterKey: 'kyt_group',
      label: 'КИТ Group',
      branchCount: kytBranches.length,
      alertOnError: true,
      dbLimit,
      collectTasks: async () => {
        const kytRates = await fetchKytGroupRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of kytBranches) {
          const cityRates = kytRates.filter((r) => r.citySlug === branch.citySlug);
          const currenciesSeen = new Set<string>();
          const specificRates = branch.externalDeskId
            ? cityRates.filter((r) => r.deskId === branch.externalDeskId)
            : [];
          const fallbackRates = cityRates.filter((r) => r.deskId === null);

          for (const rate of [...specificRates, ...fallbackRates]) {
            if (currenciesSeen.has(rate.currencyCode)) continue;
            currenciesSeen.add(rate.currencyCode);
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
              wholesaleBuyRate: rate.wholesaleBuyRate,
              wholesaleSellRate: rate.wholesaleSellRate,
              wholesaleMinAmount: rate.wholesaleMinAmount,
            });
          }
        }
        return tasks;
      },
    }),

    // 5. Namomente
    runNetworkAdapter({
      adapterKey: 'namomente',
      label: 'Namomente',
      branchCount: nmBranches.length,
      alertOnError: true,
      dbLimit,
      collectTasks: async () => {
        const nmRates = await fetchNamomenteRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of nmBranches) {
          for (const rate of nmRates.filter((r) => r.citySlug === branch.citySlug)) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
            });
          }
        }
        return tasks;
      },
    }),

    // 6. X-Change
    runNetworkAdapter({
      adapterKey: 'x_change',
      label: 'X-Change',
      branchCount: xcBranches.length,
      alertOnError: true,
      dbLimit,
      collectTasks: async () => {
        const xcRates = await fetchXChangeRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of xcBranches) {
          for (const rate of xcRates.filter((r) => r.citySlug === branch.citySlug)) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
            });
          }
        }
        return tasks;
      },
    }),

    // 7. Centro-Finance
    runNetworkAdapter({
      adapterKey: 'centro_finance',
      label: 'Centro-Finance',
      branchCount: cfBranches.length,
      alertOnError: true,
      dbLimit,
      collectTasks: async () => {
        const cfRates = await fetchCentroFinanceRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of cfBranches) {
          for (const rate of cfRates) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
            });
          }
        }
        return tasks;
      },
    }),

    // 8. Obmen24
    runNetworkAdapter({
      adapterKey: 'obmen24',
      label: 'Obmen24',
      branchCount: o24Branches.length,
      dbLimit,
      collectTasks: async () => {
        const o24Rates = await fetchObmen24Rates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of o24Branches) {
          for (const rate of o24Rates.filter((r) => r.citySlug === branch.citySlug)) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
            });
          }
        }
        return tasks;
      },
    }),

    // 9. Change Kyiv
    runNetworkAdapter({
      adapterKey: 'change_kyiv',
      label: 'Change Kyiv',
      branchCount: chBranches.length,
      dbLimit,
      collectTasks: async () => {
        const chRates = await fetchChangeKyivRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of chBranches) {
          for (const rate of chRates) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
            });
          }
        }
        return tasks;
      },
    }),

    // 10. Swaps
    runNetworkAdapter({
      adapterKey: 'swaps',
      label: 'Swaps',
      branchCount: swBranches.length,
      dbLimit,
      collectTasks: async () => {
        const swRates = await fetchSwapsRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of swBranches) {
          for (const rate of swRates.filter((r) => r.citySlug === branch.citySlug)) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
              wholesaleBuyRate: rate.wholesaleBuyRate,
              wholesaleSellRate: rate.wholesaleSellRate,
              wholesaleMinAmount: rate.wholesaleMinAmount,
            });
          }
        }
        return tasks;
      },
    }),

    // 11. Exprivat (Одеса)
    runNetworkAdapter({
      adapterKey: 'exprivat',
      label: 'Exprivat',
      branchCount: exBranches.length,
      dbLimit,
      collectTasks: async () => {
        const exRates = await fetchExprivatRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of exBranches) {
          const exact = exRates.filter((r) =>
            branch.addressUk.toLowerCase().includes(r.addressMatch.toLowerCase())
          );
          const fallback = exact.length > 0 ? exact : exRates;
          const seenCcy = new Set<string>();
          for (const rate of fallback) {
            if (seenCcy.has(rate.currencyCode)) continue;
            seenCcy.add(rate.currencyCode);
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
            });
          }
        }
        return tasks;
      },
    }),

    // 12. Valuta.dp.ua (Дніпро)
    runNetworkAdapter({
      adapterKey: 'valuta_dp',
      label: 'Valuta.dp.ua',
      branchCount: vdBranches.length,
      dbLimit,
      collectTasks: async () => {
        const vdRates = await fetchValutaDpRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of vdBranches) {
          for (const rate of vdRates) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
            });
          }
        }
        return tasks;
      },
    }),

    // 13. Vkurse.dp.ua (Дніпро)
    runNetworkAdapter({
      adapterKey: 'vkurse_dp',
      label: 'Vkurse.dp.ua',
      branchCount: vkBranches.length,
      dbLimit,
      collectTasks: async () => {
        const vkRates = await fetchVkurseDpRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of vkBranches) {
          for (const rate of vkRates) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
            });
          }
        }
        return tasks;
      },
    }),

    // 14. Під Градусником (Харків)
    runNetworkAdapter({
      adapterKey: 'pid_gradusnykom',
      label: 'Під Градусником',
      branchCount: pgBranches.length,
      dbLimit,
      collectTasks: async () => {
        const pgRates = await fetchPidGradusnykomRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of pgBranches) {
          for (const rate of pgRates) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
              wholesaleBuyRate: rate.wholesaleBuyRate,
              wholesaleSellRate: rate.wholesaleSellRate,
              wholesaleMinAmount: rate.wholesaleMinAmount,
            });
          }
        }
        return tasks;
      },
    }),

    // 15. Опаньки (Харків)
    runNetworkAdapter({
      adapterKey: 'opanky_kharkiv',
      label: 'Опаньки',
      branchCount: opBranches.length,
      dbLimit,
      collectTasks: async () => {
        const opRates = await fetchOpankyKharkivRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of opBranches) {
          for (const rate of opRates) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
            });
          }
        }
        return tasks;
      },
    }),

    // 16. Говерла (Луцьк)
    runNetworkAdapter({
      adapterKey: 'goverla',
      label: 'Говерла',
      branchCount: govBranches.length,
      dbLimit,
      collectTasks: async () => {
        const govRates = await fetchGoverlaRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of govBranches) {
          for (const rate of govRates) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
            });
          }
        }
        return tasks;
      },
    }),

    // 17. TheBitok (Біла Церква)
    runNetworkAdapter({
      adapterKey: 'thebitok',
      label: 'TheBitok',
      branchCount: tbBranches.length,
      dbLimit,
      collectTasks: async () => {
        const tbRates = await fetchTheBitokRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of tbBranches) {
          for (const rate of tbRates) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
            });
          }
        }
        return tasks;
      },
    }),

    // 18. Garant Money (Київ, Ірпінь — роздріб + опт)
    runNetworkAdapter({
      adapterKey: 'garant_money',
      label: 'Garant Money',
      branchCount: gmBranches.length,
      dbLimit,
      collectTasks: async () => {
        const gmRates = await fetchGarantMoneyRates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of gmBranches) {
          for (const rate of gmRates.filter((r) => r.citySlug === branch.citySlug)) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
              wholesaleBuyRate: rate.wholesaleBuyRate,
              wholesaleSellRate: rate.wholesaleSellRate,
              wholesaleMinAmount: rate.wholesaleMinAmount,
            });
          }
        }
        return tasks;
      },
    }),

    // 19. Money24 (Ужгород, Мукачево, Луцьк — офіційний REST API)
    runNetworkAdapter({
      adapterKey: 'money24',
      label: 'Money24',
      branchCount: m24Branches.length,
      dbLimit,
      collectTasks: async () => {
        const m24Rates = await fetchMoney24Rates();
        const tasks: BranchRateUpdateTask[] = [];
        for (const branch of m24Branches) {
          for (const rate of m24Rates.filter((r) => r.citySlug === branch.citySlug)) {
            tasks.push({
              branchId: branch.id,
              currencyCode: rate.currencyCode,
              buyRate: rate.buyRate,
              sellRate: rate.sellRate,
            });
          }
        }
        return tasks;
      },
    }),
  ]);

  return [...benchmarkSummaries, ...networkSummaries];
}
