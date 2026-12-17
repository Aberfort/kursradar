import crypto from 'node:crypto';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'kr_partner_session';
const TTL_SECONDS = 60 * 60 * 24 * 7;
const DEV_FALLBACK_SECRET = 'local-dev-session-secret-not-for-production';

function getPartnerSecret(): string | null {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV !== 'production') {
    return DEV_FALLBACK_SECRET;
  }
  return null;
}

function sign(payload: string, secretValue: string): string {
  return crypto
    .createHmac('sha256', `partner:${secretValue}`)
    .update(payload)
    .digest('base64url');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('base64url');
  const hash = crypto.scryptSync(password, salt, 64).toString('base64url');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash);
  const actual = Buffer.from(crypto.scryptSync(password, salt, 64).toString('base64url'));
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

export interface PartnerSession {
  partnerId: number;
  networkId: number;
}

function createToken(session: PartnerSession): string {
  const secretValue = getPartnerSecret();
  if (!secretValue) {
    throw new Error('ADMIN_SESSION_SECRET не налаштовано у продакшені (мін. 16 символів)');
  }
  const exp = Math.floor(Date.now() / 1000) + TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ ...session, exp })).toString('base64url');
  return `${payload}.${sign(payload, secretValue)}`;
}

function verifyToken(token: string | undefined): PartnerSession | null {
  if (!token) return null;
  const secretValue = getPartnerSecret();
  if (!secretValue) return null;

  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const expected = sign(payload, secretValue);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      partnerId?: number;
      networkId?: number;
      exp?: number;
    };
    if (!d.partnerId || !d.networkId || !d.exp || d.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { partnerId: d.partnerId, networkId: d.networkId };
  } catch {
    return null;
  }
}

export async function getPartnerSession(): Promise<PartnerSession | null> {
  const store = await cookies();
  return verifyToken(store.get(COOKIE_NAME)?.value);
}

export async function setPartnerSessionCookie(session: PartnerSession): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, createToken(session), {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: TTL_SECONDS,
  });
}

export async function clearPartnerSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
