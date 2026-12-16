import crypto from 'node:crypto';

/**
 * Computes a non-reversible, monthly-rotated HMAC-SHA256 hash of a client IP.
 * Monthly key rotation + server secret prevents offline IPv4 rainbow/brute-force attacks
 * while still allowing short-term anti-spam rate limiting and deduplication.
 */
export function hashClientIp(forwardedHeader: string | null | undefined): string {
  const ip = (forwardedHeader || '127.0.0.1').split(',')[0].trim() || '127.0.0.1';
  const now = new Date();
  const yearMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const secret = `${process.env.ADMIN_SESSION_SECRET || 'kursradar-ip-hmac-key'}:${yearMonth}`;

  return crypto.createHmac('sha256', secret).update(ip).digest('hex').slice(0, 20);
}
