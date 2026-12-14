import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth';
import { createBranchAdmin, updateBranchFlagsAdmin } from '@/lib/data/repository';

const createBranchSchema = z.object({
  networkId: z.number().int().positive(),
  cityId: z.number().int().positive(),
  districtId: z.number().int().positive().nullable().optional(),
  addressUk: z.string().trim().min(3).max(160),
  landmarkUk: z.string().trim().max(160).nullable().optional(),
  lat: z.number().min(44).max(53),
  lng: z.number().min(22).max(41),
  phone: z.string().trim().max(40).nullable().optional(),
  monFriHours: z.string().trim().min(3).max(20).default('09:00-19:00'),
  satHours: z.string().trim().min(3).max(20).default('09:00-18:00'),
  sunHours: z.string().trim().min(3).max(20).default('10:00-17:00'),
  wholesale: z.boolean().default(true),
  newBills: z.boolean().default(true),
  generator: z.boolean().default(false),
  isVerified: z.boolean().default(true),
  initialUsdBuy: z.number().positive().nullable().optional(),
  initialUsdSell: z.number().positive().nullable().optional(),
});

const patchBranchSchema = z.object({
  branchId: z.number().int().positive(),
  isVerified: z.boolean().optional(),
  isPinned: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createBranchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Перевірте поля форми (координати в межах України, адреса, мережа)' },
      { status: 400 }
    );
  }

  const created = await createBranchAdmin({
    networkId: parsed.data.networkId,
    cityId: parsed.data.cityId,
    districtId: parsed.data.districtId ?? null,
    addressUk: parsed.data.addressUk,
    landmarkUk: parsed.data.landmarkUk ?? null,
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    phone: parsed.data.phone ?? null,
    workingHours: {
      mon_fri: parsed.data.monFriHours,
      sat: parsed.data.satHours,
      sun: parsed.data.sunHours,
    },
    features: {
      wholesale: parsed.data.wholesale,
      new_bills: parsed.data.newBills,
      generator: parsed.data.generator,
      no_commission: true,
    },
    isVerified: parsed.data.isVerified,
    initialUsdBuy: parsed.data.initialUsdBuy ?? null,
    initialUsdSell: parsed.data.initialUsdSell ?? null,
  });

  revalidatePath('/', 'layout');
  return NextResponse.json({ ok: true, branch: created });
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchBranchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Некоректні параметри' }, { status: 400 });
  }

  await updateBranchFlagsAdmin(parsed.data.branchId, {
    isVerified: parsed.data.isVerified,
    isPinned: parsed.data.isPinned,
    isActive: parsed.data.isActive,
  });

  revalidatePath('/', 'layout');
  return NextResponse.json({ ok: true });
}
