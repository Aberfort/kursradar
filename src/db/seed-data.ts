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
    centerLat: 50.4501,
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
  { id: 1, citySlug: 'kyiv', slug: 'khreshchatyk', nameUk: 'м. Хрещатик / Центр', type: 'metro', lat: 50.4472, lng: 30.5229 },
  { id: 2, citySlug: 'kyiv', slug: 'poznyaky', nameUk: 'м. Позняки', type: 'metro', lat: 50.3979, lng: 30.6333 },
  { id: 3, citySlug: 'kyiv', slug: 'obolon', nameUk: 'м. Оболонь', type: 'metro', lat: 50.5011, lng: 30.4981 },
  { id: 4, citySlug: 'kyiv', slug: 'pechersk', nameUk: 'Печерськ', type: 'district', lat: 50.4275, lng: 30.5388 },
  { id: 5, citySlug: 'kyiv', slug: 'vokzalna', nameUk: 'м. Вокзальна', type: 'metro', lat: 50.4418, lng: 30.4882 },
  // Львів
  { id: 6, citySlug: 'lviv', slug: 'tsentr', nameUk: 'Центр / пл. Ринок', type: 'district', lat: 49.8419, lng: 24.0315 },
  { id: 7, citySlug: 'lviv', slug: 'sykhiv', nameUk: 'Сихів', type: 'district', lat: 49.7924, lng: 24.0598 },
  { id: 8, citySlug: 'lviv', slug: 'frankivskyi', nameUk: 'Франківський р-н', type: 'district', lat: 49.8211, lng: 24.0021 },
  { id: 9, citySlug: 'lviv', slug: 'zaliznychnyi', nameUk: 'Залізничний / Вокзал', type: 'district', lat: 49.8398, lng: 23.9945 },
  // Полтава
  { id: 10, citySlug: 'poltava', slug: 'tsentr', nameUk: 'Центр / Корпусний сад', type: 'district', lat: 49.5896, lng: 34.5512 },
  { id: 11, citySlug: 'poltava', slug: 'almaznyi', nameUk: 'Алмазний', type: 'district', lat: 49.5754, lng: 34.5091 },
  { id: 12, citySlug: 'poltava', slug: 'podil', nameUk: 'Поділ', type: 'district', lat: 49.5802, lng: 34.5762 },
  { id: 13, citySlug: 'poltava', slug: 'levada', nameUk: 'Левада', type: 'district', lat: 49.5701, lng: 34.5741 },
];

export const SEED_NETWORKS: SeedNetwork[] = [
  {
    id: 1,
    slug: 'garant-fin',
    name: 'ФінГарант Обмін',
    legalEntity: 'ТОВ «ФК ФінГарант Плюс»',
    nbuLicense: 'НБУ №21/1428-рк',
    website: 'https://example.com/fingarant',
    scraperKey: 'sample_network_garant',
    dataSourceType: 'scraper',
    isPartner: true,
  },
  {
    id: 2,
    slug: 'kyt-obmin',
    name: 'Кит Валют',
    legalEntity: 'ТОВ «ФК Кит Фінанс Груп»',
    nbuLicense: 'НБУ №21/1109-рк',
    website: 'https://example.com/kytvalut',
    scraperKey: 'sample_network_kyt',
    dataSourceType: 'scraper',
    isPartner: true,
  },
  {
    id: 3,
    slug: 'svit-valut',
    name: 'Світ Валют 24',
    legalEntity: 'ТОВ «ФК Світ Обміну»',
    nbuLicense: 'НБУ №21/0984-рк',
    website: 'https://example.com/svitvalut',
    scraperKey: 'sample_network_svit',
    dataSourceType: 'telegram',
    isPartner: true,
  },
  {
    id: 4,
    slug: 'poltava-cash',
    name: 'Полтава Кеш Обмін',
    legalEntity: 'ТОВ «ФК Ворскла Фінанс»',
    nbuLicense: 'НБУ №21/1772-рк',
    website: 'https://example.com/poltavacash',
    scraperKey: 'sample_network_poltava',
    dataSourceType: 'telegram',
    isPartner: false,
  },
  {
    id: 5,
    slug: 'galych-change',
    name: 'Галич Валют',
    legalEntity: 'ТОВ «ФК Галицький Капітал»',
    nbuLicense: 'НБУ №21/1640-рк',
    website: 'https://example.com/galychchange',
    scraperKey: 'sample_network_galych',
    dataSourceType: 'scraper',
    isPartner: true,
  },
];

function makeRates(usdOffset: number, minutesAgo: number, source: 'scraper' | 'telegram' = 'scraper'): SeedRate[] {
  const usdBuy = Number((41.45 + usdOffset).toFixed(2));
  const usdSell = Number((41.80 + usdOffset).toFixed(2));
  const eurBuy = Number((44.65 + usdOffset * 1.1).toFixed(2));
  const eurSell = Number((45.10 + usdOffset * 1.1).toFixed(2));
  const plnBuy = Number((10.25 + usdOffset * 0.3).toFixed(2));
  const plnSell = Number((10.52 + usdOffset * 0.3).toFixed(2));
  const gbpBuy = Number((52.30 + usdOffset * 1.2).toFixed(2));
  const gbpSell = Number((53.15 + usdOffset * 1.2).toFixed(2));
  const chfBuy = Number((46.40 + usdOffset).toFixed(2));
  const chfSell = Number((47.20 + usdOffset).toFixed(2));

  return [
    {
      currencyCode: 'USD',
      buyRate: usdBuy,
      sellRate: usdSell,
      wholesaleBuyRate: Number((usdBuy + 0.08).toFixed(2)),
      wholesaleSellRate: Number((usdSell - 0.08).toFixed(2)),
      wholesaleMinAmount: 1000,
      minutesAgo,
      source,
    },
    {
      currencyCode: 'EUR',
      buyRate: eurBuy,
      sellRate: eurSell,
      wholesaleBuyRate: Number((eurBuy + 0.1).toFixed(2)),
      wholesaleSellRate: Number((eurSell - 0.1).toFixed(2)),
      wholesaleMinAmount: 1000,
      minutesAgo,
      source,
    },
    {
      currencyCode: 'PLN',
      buyRate: plnBuy,
      sellRate: plnSell,
      wholesaleBuyRate: Number((plnBuy + 0.05).toFixed(2)),
      wholesaleSellRate: Number((plnSell - 0.05).toFixed(2)),
      wholesaleMinAmount: 2000,
      minutesAgo,
      source,
    },
    {
      currencyCode: 'GBP',
      buyRate: gbpBuy,
      sellRate: gbpSell,
      wholesaleBuyRate: Number((gbpBuy + 0.15).toFixed(2)),
      wholesaleSellRate: Number((gbpSell - 0.15).toFixed(2)),
      wholesaleMinAmount: 1000,
      minutesAgo,
      source,
    },
    {
      currencyCode: 'CHF',
      buyRate: chfBuy,
      sellRate: chfSell,
      wholesaleBuyRate: Number((chfBuy + 0.12).toFixed(2)),
      wholesaleSellRate: Number((chfSell - 0.12).toFixed(2)),
      wholesaleMinAmount: 1000,
      minutesAgo,
      source,
    },
  ];
}

export const SEED_BRANCHES: SeedBranch[] = [
  // ================= КИЇВ (7 відділень) =================
  {
    id: 101,
    networkId: 1,
    citySlug: 'kyiv',
    districtSlug: 'khreshchatyk',
    slug: 'fingarant-kyiv-khreshchatyk-22',
    addressUk: 'вул. Хрещатик, 22',
    landmarkUk: '2 хв від м. Хрещатик, поруч із Головпоштамтом',
    lat: 50.4486,
    lng: 30.5218,
    phone: '+38 (067) 410-22-10',
    workingHours: { mon_fri: '08:00-21:00', sat: '09:00-20:00', sun: '09:00-19:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 97,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.04, 7, 'scraper'),
  },
  {
    id: 102,
    networkId: 2,
    citySlug: 'kyiv',
    districtSlug: 'poznyaky',
    slug: 'kyt-valut-kyiv-hryhorenka-28',
    addressUk: 'просп. Петра Григоренка, 28',
    landmarkUk: '4 хв пішки від м. Позняки',
    lat: 50.4024,
    lng: 30.6311,
    phone: '+38 (093) 512-44-01',
    workingHours: { mon_fri: '08:30-20:30', sat: '09:00-20:00', sun: '10:00-19:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 95,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.08, 12, 'scraper'),
  },
  {
    id: 103,
    networkId: 3,
    citySlug: 'kyiv',
    districtSlug: 'obolon',
    slug: 'svit-valut-kyiv-obolonskyi-14',
    addressUk: 'Оболонський проспект, 14',
    landmarkUk: 'Біля ТРЦ Dream Yellow, м. Оболонь',
    lat: 50.5048,
    lng: 30.4986,
    phone: '+38 (050) 809-14-14',
    workingHours: { mon_fri: '08:00-22:00', sat: '08:00-22:00', sun: '09:00-21:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 93,
    isVerified: true,
    isPinned: false,
    rates: makeRates(0.02, 5, 'telegram'),
  },
  {
    id: 104,
    networkId: 1,
    citySlug: 'kyiv',
    districtSlug: 'pechersk',
    slug: 'fingarant-kyiv-lesi-ukrainky-26',
    addressUk: 'бульв. Лесі Українки, 26',
    landmarkUk: 'Поруч із м. Печерська',
    lat: 50.4272,
    lng: 30.5389,
    phone: '+38 (067) 410-22-26',
    workingHours: { mon_fri: '08:30-20:00', sat: '09:30-19:00', sun: '10:00-18:00' },
    features: { wholesale: true, new_bills: true, generator: false, no_commission: true },
    trustScore: 91,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.02, 18, 'scraper'),
  },
  {
    id: 105,
    networkId: 2,
    citySlug: 'kyiv',
    districtSlug: 'vokzalna',
    slug: 'kyt-valut-kyiv-petliury-30',
    addressUk: 'вул. Симона Петлюри, 30',
    landmarkUk: '3 хв від Центрального залізничного вокзалу',
    lat: 50.4428,
    lng: 30.4919,
    phone: '+38 (093) 512-44-30',
    workingHours: { mon_fri: '07:30-22:00', sat: '08:00-22:00', sun: '08:00-21:00' },
    features: { wholesale: true, new_bills: false, generator: true, no_commission: true },
    trustScore: 87,
    isVerified: false,
    isPinned: false,
    rates: makeRates(0.06, 26, 'scraper'),
  },
  {
    id: 106,
    networkId: 3,
    citySlug: 'kyiv',
    districtSlug: 'poznyaky',
    slug: 'svit-valut-kyiv-mishuhy-4',
    addressUk: 'вул. Олександра Мишуги, 4',
    landmarkUk: 'ТЦ Піраміда, вихід до м. Позняки',
    lat: 50.3961,
    lng: 30.6345,
    phone: '+38 (050) 809-04-04',
    workingHours: { mon_fri: '09:00-21:00', sat: '09:00-21:00', sun: '10:00-20:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 94,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.06, 9, 'telegram'),
  },
  {
    id: 107,
    networkId: 1,
    citySlug: 'kyiv',
    districtSlug: 'khreshchatyk',
    slug: 'fingarant-kyiv-velyka-vasylkivska-18',
    addressUk: 'вул. Велика Васильківська, 18',
    landmarkUk: 'м. Площа Українських Героїв',
    lat: 50.4391,
    lng: 30.5169,
    phone: '+38 (067) 410-22-18',
    workingHours: { mon_fri: '08:30-20:30', sat: '09:00-19:30', sun: '10:00-18:30' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 96,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.10, 4, 'scraper'),
  },

  // ================= ЛЬВІВ (5 відділень) =================
  {
    id: 201,
    networkId: 5,
    citySlug: 'lviv',
    districtSlug: 'tsentr',
    slug: 'galych-valut-lviv-svobody-15',
    addressUk: 'просп. Свободи, 15',
    landmarkUk: 'Навпроти Оперного театру',
    lat: 49.8424,
    lng: 24.0265,
    phone: '+38 (068) 320-15-15',
    workingHours: { mon_fri: '08:30-20:30', sat: '09:00-20:00', sun: '10:00-19:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 96,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.07, 6, 'scraper'),
  },
  {
    id: 202,
    networkId: 2,
    citySlug: 'lviv',
    districtSlug: 'tsentr',
    slug: 'kyt-valut-lviv-shevchenka-7',
    addressUk: 'просп. Шевченка, 7',
    landmarkUk: '3 хв від пл. Галицької',
    lat: 49.8371,
    lng: 24.0329,
    phone: '+38 (093) 512-70-07',
    workingHours: { mon_fri: '08:30-20:00', sat: '09:00-19:00', sun: '10:00-18:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 94,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.05, 11, 'scraper'),
  },
  {
    id: 203,
    networkId: 5,
    citySlug: 'lviv',
    districtSlug: 'sykhiv',
    slug: 'galych-valut-lviv-chervonoi-kalyny-60',
    addressUk: 'просп. Червоної Калини, 60',
    landmarkUk: 'Біля ТЦ Іскра, Сихів',
    lat: 49.7945,
    lng: 24.0581,
    phone: '+38 (068) 320-60-60',
    workingHours: { mon_fri: '09:00-20:00', sat: '09:30-19:00', sun: '10:00-18:00' },
    features: { wholesale: true, new_bills: true, generator: false, no_commission: true },
    trustScore: 92,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.03, 15, 'scraper'),
  },
  {
    id: 204,
    networkId: 1,
    citySlug: 'lviv',
    districtSlug: 'frankivskyi',
    slug: 'fingarant-lviv-volodymyra-velykoho-59',
    addressUk: 'вул. Володимира Великого, 59',
    landmarkUk: 'Район ТРЦ Victoria Gardens',
    lat: 49.8112,
    lng: 23.9896,
    phone: '+38 (067) 410-59-59',
    workingHours: { mon_fri: '09:00-21:00', sat: '09:00-20:00', sun: '10:00-19:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 95,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.09, 8, 'scraper'),
  },
  {
    id: 205,
    networkId: 3,
    citySlug: 'lviv',
    districtSlug: 'zaliznychnyi',
    slug: 'svit-valut-lviv-horodotska-120',
    addressUk: 'вул. Городоцька, 120',
    landmarkUk: '5 хв від Приміського вокзалу',
    lat: 49.8391,
    lng: 24.0008,
    phone: '+38 (050) 809-12-00',
    workingHours: { mon_fri: '08:00-21:00', sat: '08:30-20:00', sun: '09:00-19:00' },
    features: { wholesale: false, new_bills: true, generator: true, no_commission: true },
    trustScore: 88,
    isVerified: false,
    isPinned: false,
    rates: makeRates(0.04, 22, 'telegram'),
  },

  // ================= ПОЛТАВА (4 відділення) =================
  {
    id: 301,
    networkId: 4,
    citySlug: 'poltava',
    districtSlug: 'tsentr',
    slug: 'poltava-cash-sobornosti-31',
    addressUk: 'вул. Соборності, 31',
    landmarkUk: 'Поруч із Корпусним садом та ЦУМом',
    lat: 49.5892,
    lng: 34.5529,
    phone: '+38 (066) 714-31-31',
    workingHours: { mon_fri: '08:30-20:00', sat: '09:00-19:00', sun: '09:30-18:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 95,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.06, 5, 'telegram'),
  },
  {
    id: 302,
    networkId: 2,
    citySlug: 'poltava',
    districtSlug: 'tsentr',
    slug: 'kyt-valut-poltava-evropeiska-21',
    addressUk: 'вул. Європейська, 21',
    landmarkUk: 'Біля зупинки «Центр»',
    lat: 49.5858,
    lng: 34.5457,
    phone: '+38 (093) 512-21-21',
    workingHours: { mon_fri: '08:30-19:30', sat: '09:00-18:30', sun: '10:00-17:30' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 93,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.04, 14, 'scraper'),
  },
  {
    id: 303,
    networkId: 4,
    citySlug: 'poltava',
    districtSlug: 'almaznyi',
    slug: 'poltava-cash-ivana-mazepy-45',
    addressUk: 'вул. Івана Мазепи, 45',
    landmarkUk: 'Мікрорайон Алмазний, біля ринку',
    lat: 49.5759,
    lng: 34.5112,
    phone: '+38 (066) 714-45-45',
    workingHours: { mon_fri: '08:30-19:00', sat: '09:00-18:00', sun: '09:00-17:00' },
    features: { wholesale: true, new_bills: false, generator: true, no_commission: true },
    trustScore: 90,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.01, 19, 'telegram'),
  },
  {
    id: 304,
    networkId: 1,
    citySlug: 'poltava',
    districtSlug: 'levada',
    slug: 'fingarant-poltava-myru-30',
    addressUk: 'просп. Миру, 30А',
    landmarkUk: 'ТРЦ Мир, мікрорайон Левада',
    lat: 49.5715,
    lng: 34.5734,
    phone: '+38 (067) 410-30-30',
    workingHours: { mon_fri: '09:00-20:00', sat: '09:00-19:00', sun: '10:00-18:00' },
    features: { wholesale: true, new_bills: true, generator: true, no_commission: true },
    trustScore: 94,
    isVerified: true,
    isPinned: false,
    rates: makeRates(-0.08, 10, 'scraper'),
  },
];

export const SEED_BENCHMARKS: SeedBenchmark[] = [
  { providerKey: 'nbu', providerName: 'НБУ (офіційний)', currencyCode: 'USD', buyRate: 41.38, sellRate: 41.38 },
  { providerKey: 'nbu', providerName: 'НБУ (офіційний)', currencyCode: 'EUR', buyRate: 44.58, sellRate: 44.58 },
  { providerKey: 'nbu', providerName: 'НБУ (офіційний)', currencyCode: 'PLN', buyRate: 10.22, sellRate: 10.22 },
  { providerKey: 'nbu', providerName: 'НБУ (офіційний)', currencyCode: 'GBP', buyRate: 52.15, sellRate: 52.15 },
  { providerKey: 'nbu', providerName: 'НБУ (офіційний)', currencyCode: 'CHF', buyRate: 46.25, sellRate: 46.25 },
  { providerKey: 'privatbank', providerName: 'ПриватБанк (готівка)', currencyCode: 'USD', buyRate: 41.25, sellRate: 41.85 },
  { providerKey: 'privatbank', providerName: 'ПриватБанк (готівка)', currencyCode: 'EUR', buyRate: 44.40, sellRate: 45.25 },
  { providerKey: 'monobank', providerName: 'Monobank (картковий)', currencyCode: 'USD', buyRate: 41.30, sellRate: 41.78 },
  { providerKey: 'monobank', providerName: 'Monobank (картковий)', currencyCode: 'EUR', buyRate: 44.50, sellRate: 45.15 },
];
