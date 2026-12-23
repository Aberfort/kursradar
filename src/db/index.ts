import { Pool, type PoolConfig } from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

let cachedDb: NodePgDatabase<typeof schema> | null = null;

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function createPgPool(connectionString: string): Pool {
  const isBuild = process.env.NEXT_PHASE === 'phase-production-build';
  const baseOptions: PoolConfig = {
    max: isBuild ? 2 : 5,
    idleTimeoutMillis: isBuild ? 5_000 : 20_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
  };

  // Акуратний парсинг без жорсткого decodeURIComponent на випадок сирого '%' у паролі
  const match = connectionString.match(
    /^postgres(?:ql)?:\/\/([^:]+):(.+)@([^:/?]+)(?::(\d+))?\/([^?]+)/
  );
  if (match) {
    const [, rawUser, rawPass, host, portStr, rawDb] = match;
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    return new Pool({
      ...baseOptions,
      host,
      port: portStr ? Number(portStr) : 5432,
      database: safeDecode(rawDb) || 'postgres',
      user: safeDecode(rawUser),
      password: safeDecode(rawPass),
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }

  return new Pool({
    ...baseOptions,
    connectionString,
    ssl: { rejectUnauthorized: false },
  });
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export function getDb(): NodePgDatabase<typeof schema> | null {
  if (!isDatabaseConfigured()) {
    return null;
  }

  if (!cachedDb) {
    const pool = createPgPool(process.env.DATABASE_URL!);
    cachedDb = drizzle(pool, { schema });
  }

  return cachedDb;
}
