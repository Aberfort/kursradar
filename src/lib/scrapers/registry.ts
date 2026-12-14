import { recordSyncLog, upsertBenchmarks } from '@/lib/data/repository';
import { fetchNbuOfficialRates } from './nbu';
import { fetchPrivatBankCashRates } from './banks';
import { sendAdminAlert } from '@/lib/telegram';

export interface SyncRunSummary {
  adapterKey: string;
  status: 'success' | 'error';
  updatedCount: number;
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
      message,
    });
  }

  // 2. Готівковий курс ПриватБанку (орієнтир ринку)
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
      message,
    });
  }

  return summaries;
}
