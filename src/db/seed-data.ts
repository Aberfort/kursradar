import type { BranchFeatures, WorkingHoursSchedule } from './schema';

export type CurrencyCode = 'USD' | 'EUR' | 'PLN' | 'GBP' | 'CHF';

export interface SeedCity {
  id: number;
  slug: string;
  nameUk: string;
  nameLocativeUk: string;
  centerLat: number;
  centerLng: number;
  defaultZoom: number;
  population: number;
}

export interface SeedDistrict {
  id: number;
  citySlug: string;
  slug: string;
  nameUk: string;
  type: 'district' | 'metro';
  lat: number;
  lng: number;
}

export interface SeedCurrency {
  code: CurrencyCode;
  nameUk: string;
  nameGenitiveUk: string;
  symbol: string;
  sortOrder: number;
}

export interface SeedNetwork {
  id: number;
  slug: string;
  name: string;
  legalEntity: string;
  nbuLicense: string;
  website: string;
  scraperKey: string;
  dataSourceType: 'scraper' | 'telegram' | 'manual' | 'api';
  isPartner: boolean;
}

export interface SeedRate {
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
  wholesaleBuyRate?: number;
  wholesaleSellRate?: number;
  wholesaleMinAmount?: number;
  minutesAgo: number;
  source: 'scraper' | 'telegram' | 'admin';
}

export interface SeedBranch {
  id: number;
  networkId: number;
  citySlug: string;
  districtSlug: string;
  slug: string;
  addressUk: string;
  landmarkUk: string;
  externalDeskId?: number | null;
  lat: number;
  lng: number;
  phone: string;
  workingHours: WorkingHoursSchedule;
  features: BranchFeatures;
  trustScore: number;
  isVerified: boolean;
  isPinned: boolean;
  rates: SeedRate[];
}

export interface SeedBenchmark {
  providerKey: 'nbu' | 'privatbank' | 'monobank';
  providerName: string;
  currencyCode: CurrencyCode;
  buyRate: number;
  sellRate: number;
}

export const SEED_CURRENCIES: SeedCurrency[] = [
  { code: 'USD', nameUk: 'Долар США', nameGenitiveUk: 'долара', symbol: '$', sortOrder: 1 },
  { code: 'EUR', nameUk: 'Євро', nameGenitiveUk: 'євро', symbol: '€', sortOrder: 2 },
  { code: 'PLN', nameUk: 'Польський злотий', nameGenitiveUk: 'злотого', symbol: 'zł', sortOrder: 3 },
  { code: 'GBP', nameUk: 'Фунт стерлінгів', nameGenitiveUk: 'фунта', symbol: '£', sortOrder: 4 },
  { code: 'CHF', nameUk: 'Швейцарський франк', nameGenitiveUk: 'франка', symbol: '₣', sortOrder: 5 },
];

export const SEED_CITIES: SeedCity[] = [
  {
    id: 1,
    slug: 'kyiv',
    nameUk: 'Київ',
    nameLocativeUk: 'у Києві',
    centerLat: 50.4401,
    centerLng: 30.5234,
    defaultZoom: 12,
    population: 2952000,
  },
  {
    id: 2,
    slug: 'lviv',
    nameUk: 'Львів',
    nameLocativeUk: 'у Львові',
    centerLat: 49.8397,
    centerLng: 24.0297,
    defaultZoom: 13,
    population: 717000,
  },
  {
    id: 3,
    slug: 'poltava',
    nameUk: 'Полтава',
    nameLocativeUk: 'у Полтаві',
    centerLat: 49.5883,
    centerLng: 34.5514,
    defaultZoom: 13,
    population: 279000,
  },
];

export const SEED_DISTRICTS: SeedDistrict[] = [
  // Київ
  { id: 1, citySlug: 'kyiv', slug: 'tsentr', nameUk: 'Центр / Хрещатик', type: 'metro', lat: 50.4417, lng: 30.5216 },
  { id: 2, citySlug: 'kyiv', slug: 'poznyaky', nameUk: 'м. Позняки', type: 'metro', lat: 50.3979, lng: 30.6333 },
  { id: 3, citySlug: 'kyiv', slug: 'podil', nameUk: 'Поділ / м. Контрактова', type: 'metro', lat: 50.4709, lng: 30.5162 },
  { id: 4, citySlug: 'kyiv', slug: 'lybidska', nameUk: 'м. Либідська / Палац Україна', type: 'metro', lat: 50.4166, lng: 30.5230 },
  { id: 5, citySlug: 'kyiv', slug: 'lukyanivska', nameUk: 'м. Лукʼянівська', type: 'metro', lat: 50.4557, lng: 30.4878 },
  { id: 6, citySlug: 'kyiv', slug: 'holosiivo', nameUk: 'Голосіївський р-н', type: 'district', lat: 50.3937, lng: 30.4733 },
  // Львів
  { id: 7, citySlug: 'lviv', slug: 'tsentr', nameUk: 'Центр / пл. Міцкевича', type: 'district', lat: 49.8419, lng: 24.0315 },
  { id: 8, citySlug: 'lviv', slug: 'sykhiv', nameUk: 'Сихів', type: 'district', lat: 49.7945, lng: 24.0581 },
  { id: 9, citySlug: 'lviv', slug: 'pid-dubom', nameUk: 'ТРЦ Forum / вул. Під Дубом', type: 'district', lat: 49.8506, lng: 24.0225 },
  { id: 10, citySlug: 'lviv', slug: 'chornovola', nameUk: 'просп. Чорновола', type: 'district', lat: 49.8614, lng: 24.0172 },
  // Полтава
  { id: 11, citySlug: 'poltava', slug: 'tsentr', nameUk: 'Центр / вул. Соборності', type: 'district', lat: 49.5896, lng: 34.5512 },
  { id: 12, citySlug: 'poltava', slug: 'almaznyi', nameUk: 'Алмазний / б-р Коновальця', type: 'district', lat: 49.5742, lng: 34.5071 },
  { id: 13, citySlug: 'poltava', slug: 'levada', nameUk: 'Левада / ТЦ Мир', type: 'district', lat: 49.5713, lng: 34.5853 },
  { id: 14, citySlug: 'poltava', slug: 'kievskyi', nameUk: 'Київський р-н / ТЦ Овал', type: 'district', lat: 49.6190, lng: 34.4613 },
];

export const SEED_NETWORKS: SeedNetwork[] = [
  {
    id: 1,
    slug: 'kyt-group',
    name: 'КИТ Group (Обмінка24)',
    legalEntity: 'ТОВ «ФК КИТ ГРУП»',
    nbuLicense: 'НБУ №21/1428-рк',
    website: 'https://obmenka24.kiev.ua',
    scraperKey: 'kyt_group',
    dataSourceType: 'scraper',
    isPartner: true,
  },
  {
    id: 2,
    slug: 'namomente',
    name: 'Namomente',
    legalEntity: 'ТОВ «ФК Намоменті Фінанс»',
    nbuLicense: 'НБУ №21/1640-рк',
    website: 'https://namomente.ua',
    scraperKey: 'namomente',
    dataSourceType: 'scraper',
    isPartner: true,
  },
  {
    id: 3,
    slug: 'garant-money',
    name: 'Garant Money',
    legalEntity: 'ТОВ «ФК Гарант Капітал»',
    nbuLicense: 'НБУ №21/1109-рк',
    website: 'https://garant.money',
    scraperKey: 'manual',
    dataSourceType: 'telegram',
    isPartner: false,
  },
  {
    id: 4,
    slug: 'money24',
    name: 'Money24/7',
    legalEntity: 'ТОВ «ФК Мані 24/7»',
    nbuLicense: 'НБУ №21/0984-рк',
    website: 'https://money24.lviv.ua',
    scraperKey: 'manual',
    dataSourceType: 'telegram',
    isPartner: false,
  },
];

function makeBaselineRates(params: {
  usdBuy: number;
  usdSell: number;
  eurBuy: number;
  eurSell: number;
  plnBuy: number;
  plnSell: number;
  gbpBuy: number;
  gbpSell: number;
  chfBuy: number;
  chfSell: number;
  wholesaleMinAmount?: number;
  minutesAgo: number;
  source: 'scraper' | 'telegram' | 'admin';
}): SeedRate[] {
  const minAmt = params.wholesaleMinAmount ?? 500;
  return [
    {
      currencyCode: 'USD',
      buyRate: params.usdBuy,
      sellRate: params.usdSell,
      wholesaleBuyRate: Number((params.usdBuy + 0.1).toFixed(2)),
      wholesaleSellRate: Number((params.usdSell - 0.12).toFixed(2)),
      wholesaleMinAmount: minAmt,
      minutesAgo: params.minutesAgo,
      source: params.source,
    },
    {
      currencyCode: 'EUR',
      buyRate: params.eurBuy,
      sellRate: params.eurSell,
      wholesaleBuyRate: Number((params.eurBuy + 0.12).toFixed(2)),
      wholesaleSellRate: Number((params.eurSell - 0.12).toFixed(2)),
      wholesaleMinAmount: minAmt,
      minutesAgo: params.minutesAgo,
      source: params.source,
    },
    {
      currencyCode: 'PLN',
      buyRate: params.plnBuy,
      sellRate: params.plnSell,
      wholesaleBuyRate: Number((params.plnBuy + 0.06).toFixed(2)),
      wholesaleSellRate: Number((params.plnSell - 0.05).toFixed(2)),
      wholesaleMinAmount: minAmt,
      minutesAgo: params.minutesAgo,
      source: params.source,
    },
    {
      currencyCode: 'GBP',
      buyRate: params.gbpBuy,
      sellRate: params.gbpSell,
      wholesaleBuyRate: Number((params.gbpBuy + 0.15).toFixed(2)),
      wholesaleSellRate: Number((params.gbpSell - 0.15).toFixed(2)),
      wholesaleMinAmount: minAmt,
      minutesAgo: params.minutesAgo,
      source: params.source,
    },
    {
      currencyCode: 'CHF',
      buyRate: params.chfBuy,
      sellRate: params.chfSell,
      wholesaleBuyRate: Number((params.chfBuy + 0.15).toFixed(2)),
      wholesaleSellRate: Number((params.chfSell - 0.15).toFixed(2)),
      wholesaleMinAmount: minAmt,
      minutesAgo: params.minutesAgo,
      source: params.source,
    },
  ];
}

export const SEED_BRANCHES: SeedBranch[] = [
  // ================= КИЇВ (реальні адреси мереж КИТ Group, Namomente, Garant) =================
  {
    id: 101,
    networkId: 1,
    citySlug: 'kyiv',
    districtSlug: 'podil',
    slug: 'kyt-kyiv-yaroslavska-47',
    addressUk: 'вул. Ярославська, 47/29',
    landmarkUk: 'Поділ, поруч із м. Контрактова площа',
    externalDeskId: 133,
    lat: 50.4709548,
    lng: 30.5162537,
    phone: '0800 330 687',
    workingHours: { mon_fri: '09:00-19:00', sat: '09:00-19:00', sun: '09:00-19:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 96,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 44.8, usdSell: 45.8,
      eurBuy: 48.7, eurSell: 50.0,
      plnBuy: 10.5, plnSell: 11.5,
      gbpBuy: 58.0, gbpSell: 59.2,
      chfBuy: 52.0, chfSell: 53.3,
      minutesAgo: 6, source: 'scraper',
    }),
  },
  {
    id: 102,
    networkId: 1,
    citySlug: 'kyiv',
    districtSlug: 'lybidska',
    slug: 'kyt-kyiv-vasylkivska-132',
    addressUk: 'вул. Велика Васильківська, 132',
    landmarkUk: '3 хв від м. Либідська',
    externalDeskId: 22,
    lat: 50.4165578,
    lng: 30.5230289,
    phone: '0800 335 809',
    workingHours: { mon_fri: '09:00-19:00', sat: '09:00-19:00', sun: '09:00-19:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 95,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 44.8, usdSell: 45.8,
      eurBuy: 48.7, eurSell: 50.0,
      plnBuy: 10.5, plnSell: 11.5,
      gbpBuy: 58.0, gbpSell: 59.2,
      chfBuy: 52.0, chfSell: 53.3,
      minutesAgo: 6, source: 'scraper',
    }),
  },
  {
    id: 103,
    networkId: 1,
    citySlug: 'kyiv',
    districtSlug: 'poznyaky',
    slug: 'kyt-kyiv-akhmatovoi-46a',
    addressUk: 'вул. Анни Ахматової, 46А',
    landmarkUk: 'Позняки, поруч із пр. Григоренка',
    externalDeskId: 61,
    lat: 50.4064970,
    lng: 30.6179792,
    phone: '0800 330 687',
    workingHours: { mon_fri: '09:00-19:00', sat: '09:00-19:00', sun: '09:00-19:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 94,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 44.8, usdSell: 45.8,
      eurBuy: 48.7, eurSell: 50.0,
      plnBuy: 10.5, plnSell: 11.5,
      gbpBuy: 58.0, gbpSell: 59.2,
      chfBuy: 52.0, chfSell: 53.3,
      minutesAgo: 8, source: 'scraper',
    }),
  },
  {
    id: 104,
    networkId: 1,
    citySlug: 'kyiv',
    districtSlug: 'lukyanivska',
    slug: 'kyt-kyiv-dmytrivska-92',
    addressUk: 'вул. Дмитрівська, 92-94',
    landmarkUk: 'Поруч із м. Лукʼянівська',
    externalDeskId: 23,
    lat: 50.4556837,
    lng: 30.4878008,
    phone: '0800 330 687',
    workingHours: { mon_fri: '09:00-19:00', sat: '09:00-19:00', sun: '09:00-19:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 94,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 44.8, usdSell: 45.8,
      eurBuy: 48.7, eurSell: 50.0,
      plnBuy: 10.5, plnSell: 11.5,
      gbpBuy: 58.0, gbpSell: 59.2,
      chfBuy: 52.0, chfSell: 53.3,
      minutesAgo: 9, source: 'scraper',
    }),
  },
  {
    id: 105,
    networkId: 2,
    citySlug: 'kyiv',
    districtSlug: 'tsentr',
    slug: 'namomente-kyiv-baseina-2',
    addressUk: 'вул. Басейна, 2',
    landmarkUk: 'Відділення №57 «Арена», м. Палац Спорту',
    lat: 50.4416754,
    lng: 30.5215942,
    phone: '+38 (067) 210-57-57',
    workingHours: { mon_fri: '09:00-20:00', sat: '09:00-20:00', sun: '09:00-20:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 95,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.37, usdSell: 45.43,
      eurBuy: 49.37, eurSell: 49.55,
      plnBuy: 11.0, plnSell: 11.15,
      gbpBuy: 58.5, gbpSell: 59.0,
      chfBuy: 52.1, chfSell: 52.9,
      wholesaleMinAmount: 1000,
      minutesAgo: 5, source: 'scraper',
    }),
  },
  {
    id: 106,
    networkId: 2,
    citySlug: 'kyiv',
    districtSlug: 'poznyaky',
    slug: 'namomente-kyiv-hryshka-8',
    addressUk: 'вул. Михайла Гришка, 8',
    landmarkUk: 'Відділення №58 «Позняки», поруч із м. Позняки',
    lat: 50.3954198,
    lng: 30.6314708,
    phone: '+38 (067) 210-58-58',
    workingHours: { mon_fri: '09:00-19:00', sat: '09:00-17:00', sun: '09:00-17:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 93,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.37, usdSell: 45.43,
      eurBuy: 49.37, eurSell: 49.55,
      plnBuy: 11.0, plnSell: 11.15,
      gbpBuy: 58.5, gbpSell: 59.0,
      chfBuy: 52.1, chfSell: 52.9,
      wholesaleMinAmount: 1000,
      minutesAgo: 5, source: 'scraper',
    }),
  },
  {
    id: 107,
    networkId: 2,
    citySlug: 'kyiv',
    districtSlug: 'holosiivo',
    slug: 'namomente-kyiv-maksymovycha-26b',
    addressUk: 'вул. Михайла Максимовича, 26-Б',
    landmarkUk: 'ЖК «Нова Англія», м. Васильківська',
    lat: 50.3936525,
    lng: 30.4732883,
    phone: '+38 (067) 210-61-61',
    workingHours: { mon_fri: '09:00-20:00', sat: '09:00-20:00', sun: '09:00-20:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 92,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.37, usdSell: 45.43,
      eurBuy: 49.37, eurSell: 49.55,
      plnBuy: 11.0, plnSell: 11.15,
      gbpBuy: 58.5, gbpSell: 59.0,
      chfBuy: 52.1, chfSell: 52.9,
      wholesaleMinAmount: 1000,
      minutesAgo: 5, source: 'scraper',
    }),
  },
  {
    id: 108,
    networkId: 3,
    citySlug: 'kyiv',
    districtSlug: 'lukyanivska',
    slug: 'garant-kyiv-chornovola-37',
    addressUk: 'вул. Вʼячеслава Чорновола, 37/1',
    landmarkUk: 'Район м. Лукʼянівська',
    lat: 50.4539,
    lng: 30.4832,
    phone: '+38 (067) 550-37-01',
    workingHours: { mon_fri: '09:00-20:00', sat: '09:30-19:00', sun: '10:00-18:00' },
    features: { wholesale: true, new_bills: true, generator: false, no_commission: true },
    trustScore: 89,
    isVerified: false,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.25, usdSell: 45.6,
      eurBuy: 49.15, eurSell: 49.7,
      plnBuy: 10.9, plnSell: 11.2,
      gbpBuy: 58.2, gbpSell: 59.3,
      chfBuy: 51.9, chfSell: 53.0,
      wholesaleMinAmount: 1000,
      minutesAgo: 22, source: 'telegram',
    }),
  },

  // ================= ЛЬВІВ (реальні адреси КИТ Group, Namomente, Money24) =================
  {
    id: 201,
    networkId: 1,
    citySlug: 'lviv',
    districtSlug: 'pid-dubom',
    slug: 'kyt-lviv-pid-dubom-12',
    addressUk: 'вул. Під Дубом, 12',
    landmarkUk: 'Поруч із ТРЦ Forum Lviv',
    externalDeskId: 50,
    lat: 49.8506125,
    lng: 24.0224648,
    phone: '0800 330 741',
    workingHours: { mon_fri: '09:00-18:00', sat: '09:00-18:00', sun: '09:00-18:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 96,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.2, usdSell: 45.8,
      eurBuy: 49.2, eurSell: 49.65,
      plnBuy: 10.9, plnSell: 11.2,
      gbpBuy: 58.0, gbpSell: 59.2,
      chfBuy: 52.0, chfSell: 53.2,
      minutesAgo: 7, source: 'scraper',
    }),
  },
  {
    id: 202,
    networkId: 1,
    citySlug: 'lviv',
    districtSlug: 'pid-dubom',
    slug: 'kyt-lviv-hazova-12',
    addressUk: 'вул. Газова, 12',
    landmarkUk: '3 хв від вул. Під Дубом / ТРЦ Forum',
    externalDeskId: 135,
    lat: 49.8484027,
    lng: 24.0228104,
    phone: '0800 330 741',
    workingHours: { mon_fri: '09:00-18:00', sat: '09:00-18:00', sun: '09:00-18:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 95,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.2, usdSell: 45.8,
      eurBuy: 49.2, eurSell: 49.65,
      plnBuy: 10.9, plnSell: 11.2,
      gbpBuy: 58.0, gbpSell: 59.2,
      chfBuy: 52.0, chfSell: 53.2,
      minutesAgo: 7, source: 'scraper',
    }),
  },
  {
    id: 203,
    networkId: 2,
    citySlug: 'lviv',
    districtSlug: 'tsentr',
    slug: 'namomente-lviv-mitskevycha-5',
    addressUk: 'пл. Міцкевича, 5',
    landmarkUk: 'Відділення №307, центр Львова',
    lat: 49.8389129,
    lng: 24.0291650,
    phone: '+38 (068) 307-05-05',
    workingHours: { mon_fri: '10:00-20:00', sat: '10:00-19:00', sun: '10:00-19:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 95,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.4, usdSell: 45.6,
      eurBuy: 49.35, eurSell: 49.6,
      plnBuy: 11.0, plnSell: 11.18,
      gbpBuy: 58.4, gbpSell: 59.1,
      chfBuy: 52.1, chfSell: 52.95,
      wholesaleMinAmount: 1000,
      minutesAgo: 5, source: 'scraper',
    }),
  },
  {
    id: 204,
    networkId: 2,
    citySlug: 'lviv',
    districtSlug: 'chornovola',
    slug: 'namomente-lviv-chornovola-67g',
    addressUk: 'просп. Вʼячеслава Чорновола, 67-Г',
    landmarkUk: 'Відділення №302, ТЦ «InterCity»',
    lat: 49.8614276,
    lng: 24.0171721,
    phone: '+38 (068) 302-67-67',
    workingHours: { mon_fri: '10:00-20:00', sat: '10:00-19:00', sun: '10:00-19:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 94,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.4, usdSell: 45.6,
      eurBuy: 49.35, eurSell: 49.6,
      plnBuy: 11.0, plnSell: 11.18,
      gbpBuy: 58.4, gbpSell: 59.1,
      chfBuy: 52.1, chfSell: 52.95,
      wholesaleMinAmount: 1000,
      minutesAgo: 5, source: 'scraper',
    }),
  },
  {
    id: 205,
    networkId: 2,
    citySlug: 'lviv',
    districtSlug: 'sykhiv',
    slug: 'namomente-lviv-kalyny-62a',
    addressUk: 'просп. Червоної Калини, 62-А',
    landmarkUk: 'Відділення №305, «InterCity Сихів»',
    lat: 49.7945,
    lng: 24.0581,
    phone: '+38 (068) 305-62-62',
    workingHours: { mon_fri: '10:00-20:00', sat: '10:00-19:00', sun: '10:00-19:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 93,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.4, usdSell: 45.6,
      eurBuy: 49.35, eurSell: 49.6,
      plnBuy: 11.0, plnSell: 11.18,
      gbpBuy: 58.4, gbpSell: 59.1,
      chfBuy: 52.1, chfSell: 52.95,
      wholesaleMinAmount: 1000,
      minutesAgo: 5, source: 'scraper',
    }),
  },
  {
    id: 206,
    networkId: 4,
    citySlug: 'lviv',
    districtSlug: 'tsentr',
    slug: 'money24-lviv-shpytalna-30',
    addressUk: 'вул. Шпитальна, 30',
    landmarkUk: 'Район Краківського ринку',
    lat: 49.8458,
    lng: 24.0221,
    phone: '+38 (066) 000-00-01',
    workingHours: { mon_fri: '09:00-18:00', sat: '09:00-17:00', sun: 'closed' },
    features: { wholesale: true, new_bills: true, generator: false, no_commission: true },
    trustScore: 88,
    isVerified: false,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.15, usdSell: 45.75,
      eurBuy: 49.1, eurSell: 49.75,
      plnBuy: 10.95, plnSell: 11.22,
      gbpBuy: 58.1, gbpSell: 59.3,
      chfBuy: 51.85, chfSell: 53.05,
      wholesaleMinAmount: 1000,
      minutesAgo: 28, source: 'telegram',
    }),
  },

  // ================= ПОЛТАВА (реальні адреси КИТ Group, Namomente, Money24) =================
  {
    id: 301,
    networkId: 1,
    citySlug: 'poltava',
    districtSlug: 'tsentr',
    slug: 'kyt-poltava-sobornosti-46',
    addressUk: 'вул. Соборності, 46',
    landmarkUk: 'Центр, поруч із ЦУМом та Корпусним садом',
    externalDeskId: 36,
    lat: 49.5925548,
    lng: 34.5454520,
    phone: '0800 330 831',
    workingHours: { mon_fri: '09:00-18:00', sat: '09:00-18:00', sun: '09:00-18:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 96,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.25, usdSell: 45.8,
      eurBuy: 49.2, eurSell: 49.65,
      plnBuy: 10.95, plnSell: 11.15,
      gbpBuy: 58.3, gbpSell: 59.5,
      chfBuy: 52.0, chfSell: 53.2,
      minutesAgo: 6, source: 'scraper',
    }),
  },
  {
    id: 302,
    networkId: 1,
    citySlug: 'poltava',
    districtSlug: 'almaznyi',
    slug: 'kyt-poltava-konovaltsia',
    addressUk: 'бульвар Євгена Коновальця',
    landmarkUk: 'Мікрорайон Алмазний',
    externalDeskId: 145,
    lat: 49.5741525,
    lng: 34.5070984,
    phone: '0800 330 831',
    workingHours: { mon_fri: '09:00-19:00', sat: '09:00-19:00', sun: '09:00-19:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 94,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.2, usdSell: 45.8,
      eurBuy: 49.1, eurSell: 49.65,
      plnBuy: 11.0, plnSell: 11.2,
      gbpBuy: 58.3, gbpSell: 59.5,
      chfBuy: 52.0, chfSell: 53.2,
      minutesAgo: 6, source: 'scraper',
    }),
  },
  {
    id: 303,
    networkId: 2,
    citySlug: 'poltava',
    districtSlug: 'tsentr',
    slug: 'namomente-poltava-shevchenka-44',
    addressUk: 'вул. Шевченка, 44',
    landmarkUk: 'Відділення №423, район Центрального ринку',
    lat: 49.5841597,
    lng: 34.5476545,
    phone: '+38 (066) 423-44-44',
    workingHours: { mon_fri: '08:00-19:00', sat: '08:00-19:00', sun: '08:00-17:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 95,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.3, usdSell: 45.55,
      eurBuy: 49.25, eurSell: 49.55,
      plnBuy: 10.98, plnSell: 11.14,
      gbpBuy: 58.4, gbpSell: 59.1,
      chfBuy: 52.1, chfSell: 52.95,
      wholesaleMinAmount: 1000,
      minutesAgo: 4, source: 'scraper',
    }),
  },
  {
    id: 304,
    networkId: 2,
    citySlug: 'poltava',
    districtSlug: 'levada',
    slug: 'namomente-poltava-myru-30a',
    addressUk: 'просп. Миру, 30-А',
    landmarkUk: 'Відділення №421, ТЦ «Мир» (Левада)',
    lat: 49.5712869,
    lng: 34.5853142,
    phone: '+38 (066) 421-30-30',
    workingHours: { mon_fri: '08:00-20:00', sat: '08:00-20:00', sun: '08:00-20:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 94,
    isVerified: true,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.3, usdSell: 45.55,
      eurBuy: 49.25, eurSell: 49.55,
      plnBuy: 10.98, plnSell: 11.14,
      gbpBuy: 58.4, gbpSell: 59.1,
      chfBuy: 52.1, chfSell: 52.95,
      wholesaleMinAmount: 1000,
      minutesAgo: 4, source: 'scraper',
    }),
  },
  {
    id: 305,
    networkId: 4,
    citySlug: 'poltava',
    districtSlug: 'tsentr',
    slug: 'money24-poltava-evropeiska-35',
    addressUk: 'вул. Європейська, 35',
    landmarkUk: 'Поруч із зупинкою «Центр»',
    lat: 49.5836,
    lng: 34.5441,
    phone: '+38 (066) 000-00-01',
    workingHours: { mon_fri: '09:00-19:00', sat: '09:00-19:00', sun: 'closed' },
    features: { wholesale: true, new_bills: true, generator: false, no_commission: true },
    trustScore: 89,
    isVerified: false,
    isPinned: false,
    rates: makeBaselineRates({
      usdBuy: 45.15, usdSell: 45.7,
      eurBuy: 49.1, eurSell: 49.7,
      plnBuy: 10.92, plnSell: 11.18,
      gbpBuy: 58.2, gbpSell: 59.4,
      chfBuy: 51.9, chfSell: 53.1,
      wholesaleMinAmount: 1000,
      minutesAgo: 25, source: 'telegram',
    }),
  },
];

export const SEED_BENCHMARKS: SeedBenchmark[] = [
  { providerKey: 'nbu', providerName: 'НБУ (офіційний)', currencyCode: 'USD', buyRate: 45.3354, sellRate: 45.3354 },
  { providerKey: 'nbu', providerName: 'НБУ (офіційний)', currencyCode: 'EUR', buyRate: 48.785, sellRate: 48.785 },
  { providerKey: 'nbu', providerName: 'НБУ (офіційний)', currencyCode: 'PLN', buyRate: 10.9248, sellRate: 10.9248 },
  { providerKey: 'nbu', providerName: 'НБУ (офіційний)', currencyCode: 'GBP', buyRate: 58.4116, sellRate: 58.4116 },
  { providerKey: 'nbu', providerName: 'НБУ (офіційний)', currencyCode: 'CHF', buyRate: 52.4255, sellRate: 52.4255 },
  { providerKey: 'privatbank', providerName: 'ПриватБанк (готівка)', currencyCode: 'USD', buyRate: 45.0, sellRate: 45.6 },
  { providerKey: 'privatbank', providerName: 'ПриватБанк (готівка)', currencyCode: 'EUR', buyRate: 48.5, sellRate: 49.5 },
  { providerKey: 'monobank', providerName: 'Monobank (картковий)', currencyCode: 'USD', buyRate: 45.19, sellRate: 45.5996 },
  { providerKey: 'monobank', providerName: 'Monobank (картковий)', currencyCode: 'EUR', buyRate: 48.63, sellRate: 49.3291 },
];
