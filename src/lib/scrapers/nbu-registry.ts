import zlib from 'node:zlib';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { networks } from '@/db/schema';

const NBU_REE_POV_PAGE = 'https://bank.gov.ua/ua/supervision/ree-pov';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Minimal zero-dependency ZIP entry extractor for reading `xl/sharedStrings.xml`
 * from the official NBU `ree_pov_YYYYMMDD.xlsx` file.
 */
function extractZipEntry(buf: Buffer, targetName: string): Buffer | null {
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return null;

  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const cdEntries = buf.readUInt16LE(eocdOffset + 10);

  let pos = cdOffset;
  for (let i = 0; i < cdEntries; i++) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== 0x02014b50) break;
    const compressionMethod = buf.readUInt16LE(pos + 10);
    const compressedSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);

    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;

    if (name !== targetName) continue;

    if (buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) return null;
    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compressed = buf.subarray(dataStart, dataStart + compressedSize);

    if (compressionMethod === 0) return compressed;
    if (compressionMethod === 8) return zlib.inflateRawSync(compressed);
    return null;
  }

  return null;
}

function normalizeUkName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[«»"'`’\-–—.,()]/g, ' ')
    .replace(/товариство з обмеженою відповідальністю/g, ' ')
    .replace(/акціонерне товариство/g, ' ')
    .replace(/фінансова компанія/g, ' ')
    .replace(/(?:^|\s)(тов|ат|фк|пат|прат)(?=\s|$)/g, ' ')
    .replace(/\s+/g, '')
    .trim();
}

export interface NbuRegistrySyncResult {
  checked: boolean;
  skipped?: boolean;
  sourceUrl?: string;
  verifiedCount: number;
  totalNetworks: number;
  checkedAt?: string;
  error?: string;
}

/**
 * Verifies all networks against the official NBU Registry of Currency Exchange Points
 * (https://bank.gov.ua/ua/supervision/ree-pov). Skips if already verified within 24h unless forced.
 */
export async function syncNbuRegistryIfStale(force = false): Promise<NbuRegistrySyncResult> {
  const db = getDb();
  if (!db) {
    return { checked: false, verifiedCount: 0, totalNetworks: 0, error: 'DB unavailable' };
  }

  const allNetworks = await db.select().from(networks);
  if (allNetworks.length === 0) {
    return { checked: false, verifiedCount: 0, totalNetworks: 0 };
  }

  const now = Date.now();
  const isFresh =
    !force &&
    allNetworks.every(
      (n) => n.nbuRegistryCheckedAt && now - n.nbuRegistryCheckedAt.getTime() < ONE_DAY_MS
    );

  if (isFresh) {
    return {
      checked: false,
      skipped: true,
      verifiedCount: allNetworks.filter((n) => n.nbuRegistryVerified).length,
      totalNetworks: allNetworks.length,
    };
  }

  try {
    const pageRes = await fetch(NBU_REE_POV_PAGE, {
      headers: { 'User-Agent': 'KursRadarBot/1.0 (+https://kursradar.com.ua)' },
      signal: AbortSignal.timeout(12_000),
    });
    if (!pageRes.ok) {
      throw new Error(`NBU page HTTP ${pageRes.status}`);
    }
    const html = await pageRes.text();
    const matches = Array.from(
      new Set(html.match(/\/files\/[^"'<>]*ree_pov[^"'<>]*\.xlsx/gi) ?? [])
    ).sort();

    if (matches.length === 0) {
      throw new Error('No ree_pov xlsx link found on bank.gov.ua');
    }

    const latestUrl = `https://bank.gov.ua${matches[matches.length - 1]}`;
    const xlsxRes = await fetch(latestUrl, {
      headers: { 'User-Agent': 'KursRadarBot/1.0 (+https://kursradar.com.ua)' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!xlsxRes.ok) {
      throw new Error(`NBU xlsx HTTP ${xlsxRes.status}`);
    }

    const xlsxBuf = Buffer.from(await xlsxRes.arrayBuffer());
    const sharedStringsBuf = extractZipEntry(xlsxBuf, 'xl/sharedStrings.xml');
    if (!sharedStringsBuf) {
      throw new Error('Could not extract xl/sharedStrings.xml from NBU xlsx');
    }

    const xml = sharedStringsBuf.toString('utf8');
    const normalizedRegistryBlob = normalizeUkName(
      xml.replace(/<[^>]+>/g, ' ')
    );

    const checkedAt = new Date();
    let verifiedCount = 0;

    for (const net of allNetworks) {
      const candidate = net.legalEntity ? normalizeUkName(net.legalEntity) : '';
      const isVerified = candidate.length >= 5 && normalizedRegistryBlob.includes(candidate);
      if (isVerified) verifiedCount++;

      await db
        .update(networks)
        .set({
          nbuRegistryVerified: isVerified,
          nbuRegistryCheckedAt: checkedAt,
        })
        .where(eq(networks.id, net.id));
    }

    return {
      checked: true,
      sourceUrl: latestUrl,
      verifiedCount,
      totalNetworks: allNetworks.length,
      checkedAt: checkedAt.toISOString(),
    };
  } catch (err) {
    return {
      checked: false,
      verifiedCount: allNetworks.filter((n) => n.nbuRegistryVerified).length,
      totalNetworks: allNetworks.length,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
