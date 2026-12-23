import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  doublePrecision,
  numeric,
  timestamp,
  jsonb,
  geometry,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface WorkingHoursSchedule {
  mon_fri: string; // e.g. "08:30-20:00"
  sat: string;     // e.g. "09:00-19:00"
  sun: string;     // e.g. "10:00-18:00" or "closed"
}

export interface BranchFeatures {
  wholesale?: boolean;
  new_bills?: boolean;
  old_bills?: boolean;
  generator?: boolean;
  no_commission?: boolean;
}

export const cities = pgTable('cities', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  nameUk: text('name_uk').notNull(),
  nameLocativeUk: text('name_locative_uk').notNull(), // "у Києві", "у Львові", "у Полтаві"
  centerLat: doublePrecision('center_lat').notNull(),
  centerLng: doublePrecision('center_lng').notNull(),
  defaultZoom: integer('default_zoom').notNull().default(12),
  population: integer('population').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const districts = pgTable(
  'districts',
  {
    id: serial('id').primaryKey(),
    cityId: integer('city_id')
      .notNull()
      .references(() => cities.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    nameUk: text('name_uk').notNull(),
    type: text('type').notNull().default('district'), // 'district' | 'metro'
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    location: geometry('location', { type: 'point', mode: 'xy', srid: 4326 }),
  },
  (table) => [
    uniqueIndex('districts_city_slug_idx').on(table.cityId, table.slug),
    index('districts_location_gist_idx').using('gist', table.location),
  ]
);

export const networks = pgTable('networks', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  legalEntity: text('legal_entity'),
  nbuLicense: text('nbu_license'),
  nbuRegistryVerified: boolean('nbu_registry_verified').notNull().default(false),
  nbuRegistryCheckedAt: timestamp('nbu_registry_checked_at', { withTimezone: true }),
  website: text('website'),
  scraperKey: text('scraper_key'),
  dataSourceType: text('data_source_type').notNull().default('scraper'), // 'scraper' | 'telegram' | 'manual' | 'api'
  isPartner: boolean('is_partner').notNull().default(false),
  partnerTier: text('partner_tier').notNull().default('free'), // 'free' | 'pro'
  planUntil: timestamp('plan_until', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const branches = pgTable(
  'branches',
  {
    id: serial('id').primaryKey(),
    networkId: integer('network_id')
      .notNull()
      .references(() => networks.id, { onDelete: 'cascade' }),
    cityId: integer('city_id')
      .notNull()
      .references(() => cities.id, { onDelete: 'cascade' }),
    districtId: integer('district_id').references(() => districts.id, {
      onDelete: 'set null',
    }),
    slug: text('slug').notNull().unique(),
    addressUk: text('address_uk').notNull(),
    landmarkUk: text('landmark_uk'),
    externalDeskId: integer('external_desk_id'),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    location: geometry('location', { type: 'point', mode: 'xy', srid: 4326 }),
    phone: text('phone'),
    workingHours: jsonb('working_hours').$type<WorkingHoursSchedule>().notNull(),
    features: jsonb('features').$type<BranchFeatures>().notNull().default({}),
    trustScore: integer('trust_score').notNull().default(85),
    isVerified: boolean('is_verified').notNull().default(false),
    isPinned: boolean('is_pinned').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('branches_city_idx').on(table.cityId),
    index('branches_district_idx').on(table.districtId),
    index('branches_network_idx').on(table.networkId),
    index('branches_location_gist_idx').using('gist', table.location),
  ]
);

export const currencies = pgTable('currencies', {
  code: text('code').primaryKey(), // USD, EUR, PLN, GBP, CHF
  nameUk: text('name_uk').notNull(),
  nameGenitiveUk: text('name_genitive_uk').notNull(), // "долара", "євро", "злотого"
  symbol: text('symbol').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const currentRates = pgTable(
  'current_rates',
  {
    id: serial('id').primaryKey(),
    branchId: integer('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'cascade' }),
    currencyCode: text('currency_code')
      .notNull()
      .references(() => currencies.code, { onDelete: 'cascade' }),
    buyRate: numeric('buy_rate', { precision: 10, scale: 4 }).notNull(),
    sellRate: numeric('sell_rate', { precision: 10, scale: 4 }).notNull(),
    wholesaleBuyRate: numeric('wholesale_buy_rate', { precision: 10, scale: 4 }),
    wholesaleSellRate: numeric('wholesale_sell_rate', { precision: 10, scale: 4 }),
    wholesaleMinAmount: integer('wholesale_min_amount').default(1000),
    source: text('source').notNull().default('scraper'), // 'scraper' | 'telegram' | 'admin'
    isQuarantined: boolean('is_quarantined').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    rateChangedAt: timestamp('rate_changed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('current_rates_branch_currency_idx').on(
      table.branchId,
      table.currencyCode
    ),
    index('current_rates_currency_idx').on(table.currencyCode),
  ]
);

export const benchmarkRates = pgTable(
  'benchmark_rates',
  {
    id: serial('id').primaryKey(),
    providerKey: text('provider_key').notNull(), // 'nbu' | 'privatbank' | 'privatbank_card' | 'monobank' | 'pumb' | 'raiffeisen' | 'raiffeisen_card' | 'otpbank'
    providerName: text('provider_name').notNull(),
    currencyCode: text('currency_code')
      .notNull()
      .references(() => currencies.code, { onDelete: 'cascade' }),
    buyRate: numeric('buy_rate', { precision: 10, scale: 4 }).notNull(),
    sellRate: numeric('sell_rate', { precision: 10, scale: 4 }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('benchmark_provider_currency_idx').on(
      table.providerKey,
      table.currencyCode
    ),
  ]
);

/**
 * Окрема таблиця офіційних відділень банків (ПриватБанк, ПУМБ, Райффайзен, ОТП).
 * Зберігається окремо від обмінників, щоб не спотворювати медіани та антифрод ринку готівки.
 */
export const bankBranches = pgTable(
  'bank_branches',
  {
    id: serial('id').primaryKey(),
    bankKey: text('bank_key').notNull(), // 'privatbank' | 'pumb' | 'raiffeisen' | 'otpbank'
    bankName: text('bank_name').notNull(),
    cityId: integer('city_id')
      .notNull()
      .references(() => cities.id, { onDelete: 'cascade' }),
    osmId: text('osm_id').notNull().unique(),
    addressUk: text('address_uk').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    workingHours: text('working_hours'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('bank_branches_city_idx').on(table.cityId),
    index('bank_branches_bank_key_idx').on(table.bankKey),
  ]
);

export const rateReports = pgTable(
  'rate_reports',
  {
    id: serial('id').primaryKey(),
    branchId: integer('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'cascade' }),
    currencyCode: text('currency_code').notNull(),
    reportType: text('report_type').notNull(), // 'mismatch' | 'closed' | 'no_cash' | 'confirmed'
    comment: text('comment'),
    ipHash: text('ip_hash').notNull(),
    status: text('status').notNull().default('new'), // 'new' | 'resolved' | 'dismissed'
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('rate_reports_branch_idx').on(table.branchId)]
);

export const syncLogs = pgTable('sync_logs', {
  id: serial('id').primaryKey(),
  adapterKey: text('adapter_key').notNull(),
  status: text('status').notNull(), // 'success' | 'partial' | 'error'
  updatedCount: integer('updated_count').notNull().default(0),
  quarantinedCount: integer('quarantined_count').notNull().default(0),
  message: text('message'),
  executedAt: timestamp('executed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('sync_logs_adapter_executed_idx').on(table.adapterKey, table.executedAt),
  ]
);

export const analyticsEvents = pgTable(
  'analytics_events',
  {
    id: serial('id').primaryKey(),
    branchId: integer('branch_id').references(() => branches.id, {
      onDelete: 'set null',
    }),
    eventType: text('event_type').notNull(), // 'open_route' | 'reveal_phone' | 'view_branch'
    citySlug: text('city_slug'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('analytics_events_created_idx').on(table.createdAt)]
);

export const rateAlerts = pgTable(
  'rate_alerts',
  {
    id: serial('id').primaryKey(),
    chatId: text('chat_id').notNull(),
    citySlug: text('city_slug').notNull(),
    currencyCode: text('currency_code').notNull(),
    operation: text('operation').notNull().default('buy'), // 'buy' (<= target) | 'sell' (>= target)
    targetRate: numeric('target_rate', { precision: 10, scale: 4 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    lastTriggeredAt: timestamp('last_triggered_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('rate_alerts_chat_idx').on(table.chatId)]
);

export const partnerUsers = pgTable(
  'partner_users',
  {
    id: serial('id').primaryKey(),
    networkId: integer('network_id')
      .notNull()
      .references(() => networks.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('partner_users_email_uq').on(table.email)]
);

export const partnerCashiers = pgTable(
  'partner_cashiers',
  {
    id: serial('id').primaryKey(),
    networkId: integer('network_id')
      .notNull()
      .references(() => networks.id, { onDelete: 'cascade' }),
    telegramId: text('telegram_id').notNull(),
    label: text('label').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('partner_cashiers_uq').on(table.networkId, table.telegramId)]
);

export const bookings = pgTable(
  'bookings',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull(),
    branchId: integer('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'cascade' }),
    currencyCode: text('currency_code').notNull(),
    operation: text('operation').notNull(), // 'buy' = клієнт купує валюту, 'sell' = клієнт продає
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    lockedRate: numeric('locked_rate', { precision: 10, scale: 4 }).notNull(),
    totalUah: numeric('total_uah', { precision: 14, scale: 2 }).notNull(),
    isWholesale: boolean('is_wholesale').notNull().default(false),
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    status: text('status').notNull().default('pending'), // pending | confirmed | declined | expired
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('bookings_code_uq').on(table.code),
    index('bookings_phone_idx').on(table.customerPhone),
    index('bookings_branch_idx').on(table.branchId),
  ]
);

export const rateHistory = pgTable(
  'rate_history',
  {
    id: serial('id').primaryKey(),
    citySlug: text('city_slug').notNull(),
    currencyCode: text('currency_code').notNull(),
    bestBuy: numeric('best_buy', { precision: 10, scale: 4 }).notNull(),
    bestSell: numeric('best_sell', { precision: 10, scale: 4 }).notNull(),
    avgBuy: numeric('avg_buy', { precision: 10, scale: 4 }).notNull(),
    avgSell: numeric('avg_sell', { precision: 10, scale: 4 }).notNull(),
    branchCount: integer('branch_count').notNull(),
    capturedAt: timestamp('captured_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('rate_history_lookup_idx').on(table.citySlug, table.currencyCode, table.capturedAt),
  ]
);

export const articles = pgTable(
  'articles',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    excerpt: text('excerpt').notNull(),
    content: text('content').notNull(),
    category: text('category').notNull().default('market'), // 'market' | 'nbu' | 'tips' | 'partners'
    citySlug: text('city_slug'),
    authorType: text('author_type').notNull().default('admin'), // 'admin' | 'partner'
    authorName: text('author_name').notNull(),
    networkId: integer('network_id').references(() => networks.id, {
      onDelete: 'set null',
    }),
    status: text('status').notNull().default('draft'), // 'draft' | 'pending_review' | 'published' | 'rejected'
    moderationNote: text('moderation_note'),
    sourceUrl: text('source_url'),
    sourceName: text('source_name'),
    imageUrl: text('image_url'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('articles_slug_uq').on(table.slug),
    uniqueIndex('articles_source_url_uq').on(table.sourceUrl),
    index('articles_status_pub_idx').on(table.status, table.publishedAt),
    index('articles_network_idx').on(table.networkId),
  ]
);

export const articleComments = pgTable(
  'article_comments',
  {
    id: serial('id').primaryKey(),
    articleId: integer('article_id')
      .notNull()
      .references(() => articles.id, { onDelete: 'cascade' }),
    authorName: text('author_name').notNull(),
    content: text('content').notNull(),
    status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
    ipHash: text('ip_hash'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    moderatedAt: timestamp('moderated_at', { withTimezone: true }),
  },
  (table) => [
    index('article_comments_article_status_idx').on(
      table.articleId,
      table.status,
      table.createdAt
    ),
    index('article_comments_status_idx').on(table.status, table.createdAt),
  ]
);

export const branchReviews = pgTable(
  'branch_reviews',
  {
    id: serial('id').primaryKey(),
    branchId: integer('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'cascade' }),
    authorName: text('author_name').notNull(),
    rating: integer('rating').notNull(), // 1..5
    rateMatched: boolean('rate_matched'),
    comment: text('comment').notNull(),
    status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
    ipHash: text('ip_hash'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    moderatedAt: timestamp('moderated_at', { withTimezone: true }),
  },
  (table) => [
    index('branch_reviews_branch_status_idx').on(
      table.branchId,
      table.status,
      table.createdAt
    ),
    index('branch_reviews_status_idx').on(table.status, table.createdAt),
  ]
);
