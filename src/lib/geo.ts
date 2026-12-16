import type { WorkingHoursSchedule } from '@/db/schema';

const EARTH_RADIUS_M = 6_371_000;

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  return Math.round(2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function formatDistance(meters: number | null | undefined): string | null {
  if (meters == null || Number.isNaN(meters)) return null;
  if (meters < 1000) {
    return `${Math.max(50, Math.round(meters / 10) * 10)} м`;
  }
  return `${(meters / 1000).toFixed(1)} км`;
}

export function getKyivNowParts(now: Date = new Date()): {
  dayOfWeek: number; // 0 = Sun, 1 = Mon ... 6 = Sat
  minutesFromMidnight: number;
} {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Kyiv',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const weekdayStr = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  return {
    dayOfWeek: dayMap[weekdayStr] ?? 1,
    minutesFromMidnight: (hour % 24) * 60 + minute,
  };
}

export function getTodayScheduleString(
  schedule: WorkingHoursSchedule,
  now: Date = new Date()
): string {
  const { dayOfWeek } = getKyivNowParts(now);
  if (dayOfWeek === 0) return schedule.sun;
  if (dayOfWeek === 6) return schedule.sat;
  return schedule.mon_fri;
}

export function isBranchOpenNow(
  schedule: WorkingHoursSchedule,
  now: Date = new Date()
): { isOpen: boolean; todayHours: string; closesAt: string | null } {
  const todayHours = getTodayScheduleString(schedule, now);
  if (!todayHours || todayHours.toLowerCase() === 'closed') {
    return { isOpen: false, todayHours: 'Вихідний', closesAt: null };
  }

  const match = todayHours.match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
  if (!match) {
    return { isOpen: true, todayHours, closesAt: null };
  }

  const startMin = Number(match[1]) * 60 + Number(match[2]);
  const endMin = Number(match[3]) * 60 + Number(match[4]);
  const { minutesFromMidnight } = getKyivNowParts(now);

  return {
    isOpen: minutesFromMidnight >= startMin && minutesFromMidnight < endMin,
    todayHours,
    closesAt: `${match[3].padStart(2, '0')}:${match[4]}`,
  };
}

export function formatFreshnessUk(updatedAtIso: string, nowMs: number = Date.now()): {
  label: string;
  tier: 'fresh' | 'normal' | 'stale';
  minutesAgo: number;
} {
  const updatedMs = new Date(updatedAtIso).getTime();
  const minutesAgo = Math.max(0, Math.floor((nowMs - updatedMs) / 60_000));

  if (minutesAgo < 2) {
    return { label: 'Щойно оновлено', tier: 'fresh', minutesAgo };
  }
  if (minutesAgo < 60) {
    return { label: `Перевірено ${minutesAgo} хв тому`, tier: minutesAgo <= 30 ? 'fresh' : 'normal', minutesAgo };
  }

  const hoursAgo = Math.floor(minutesAgo / 60);
  if (hoursAgo < 24) {
    return {
      label: `Перевірено ${hoursAgo} год тому`,
      tier: hoursAgo <= 6 ? 'normal' : 'stale',
      minutesAgo,
    };
  }

  const daysAgo = Math.floor(hoursAgo / 24);
  return { label: `Перевірено ${daysAgo} дн. тому`, tier: 'stale', minutesAgo };
}

/**
 * Оптимальний скоринг: оцінює чисту вигоду в гривнях на вказану суму
 * з урахуванням умовної вартості дороги (~18 грн за кожен км).
 */
export function calculateOptimalScore(params: {
  operation: 'buy' | 'sell';
  effectiveRate: number;
  amount: number;
  distanceMeters: number | null;
  trustScore: number;
}): number {
  const amount = Math.max(100, params.amount || 500);
  const travelCostUah = params.distanceMeters != null ? (params.distanceMeters / 1000) * 18 : 0;
  const trustBonus = (params.trustScore - 80) * 1.5;

  if (params.operation === 'buy') {
    // Користувач купує валюту -> чим менше витрачає грн, тим вищий бал
    return -(params.effectiveRate * amount + travelCostUah) + trustBonus;
  }
  // Користувач продає валюту -> чим більше отримує грн, тим вищий бал
  return params.effectiveRate * amount - travelCostUah + trustBonus;
}
