import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  serial,
  integer,
  boolean,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const profiles = pgTable('profiles', {
  id: uuid('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  role: varchar('role', { length: 20 }).notNull().default('KARYAWAN'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});
export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  profileId: uuid('profile_id')
    .references(() => profiles.id)
    .notNull(),
  product: varchar('product', { length: 150 }).notNull(),
  type: varchar('type', { length: 50 }).notNull(),
  amount: integer('amount').notNull(),
  adminFee: integer('admin_fee').notNull().default(0),
  stockProductId: integer('stock_product_id'),
  stockProductType: varchar('stock_product_type', { length: 50 }),
  stockQuantity: integer('stock_quantity').notNull().default(1),
  status: varchar('status', { length: 30 }).notNull(),
  paymentMethod: varchar('payment_method', { length: 50 }),
  notes: varchar('notes', { length: 500 }),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => [
  index('transactions_profile_created_idx').on(table.profileId, table.createdAt),
  index('transactions_created_at_idx').on(table.createdAt),
  index('transactions_status_idx').on(table.status),
]);
export const bankAccounts = pgTable('bank_accounts', {
  id: serial('id').primaryKey(),
  bankName: varchar('bank_name', { length: 50 }).notNull(),
  accountNumber: varchar('account_number', { length: 50 }),
  balance: integer('balance').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => [
  index('bank_accounts_bank_name_idx').on(table.bankName),
]);
export const balanceMovements = pgTable('balance_movements', {
  id: serial('id').primaryKey(),
  bankAccountId: integer('bank_account_id')
    .references(() => bankAccounts.id)
    .notNull(),
  transactionId: integer('transaction_id')
    .references(() => transactions.id),
  type: varchar('type', { length: 30 }).notNull(),
  amount: integer('amount').notNull(),
  balanceBefore: integer('balance_before').notNull(),
  balanceAfter: integer('balance_after').notNull(),
  description: varchar('description', { length: 255 }),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => [
  index('balance_movements_account_created_idx').on(table.bankAccountId, table.createdAt),
  index('balance_movements_transaction_idx').on(table.transactionId),
]);
export const vouchers = pgTable('vouchers', {
  id: serial('id').primaryKey(),
  productName: varchar('product_name', { length: 150 }).notNull(),
  provider: varchar('provider', { length: 50 }).notNull(),
  quota: varchar('quota', { length: 50 }),
  quantity: integer('quantity').notNull().default(0),
  price: integer('price').notNull().default(0),
  expiryDate: timestamp('expiry_date'),
  createdAt: timestamp('created_at').defaultNow(),
});
export const physicalStocks = pgTable('physical_stocks', {
  id: serial('id').primaryKey(),
  productName: varchar('product_name', { length: 150 }).notNull(),
  category: varchar('category', { length: 100 }),
  quantity: integer('quantity').notNull().default(0),
  purchasePrice: integer('purchase_price').notNull().default(0),
  sellingPrice: integer('selling_price').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
});
export const stockMovements = pgTable('stock_movements', {
  id: serial('id').primaryKey(),
  productType: varchar('product_type', { length: 50 }).notNull(),
  productId: integer('product_id').notNull(),
  transactionId: integer('transaction_id')
    .references(() => transactions.id),
  movementType: varchar('movement_type', { length: 30 }).notNull(),
  quantity: integer('quantity').notNull(),
  description: varchar('description', { length: 255 }),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => [
  index('stock_movements_product_idx').on(table.productType, table.productId),
  index('stock_movements_transaction_idx').on(table.transactionId),
]);
export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  profileId: uuid('profile_id')
    .references(() => profiles.id)
    .notNull(),
  title: varchar('title', { length: 150 }).notNull(),
  message: varchar('message', { length: 500 }).notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => [
  index('notifications_profile_created_idx').on(table.profileId, table.createdAt),
]);
export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  profileId: uuid('profile_id')
    .references(() => profiles.id),
  action: varchar('action', { length: 100 }).notNull(),
  entity: varchar('entity', { length: 100 }).notNull(),
  description: varchar('description', { length: 500 }),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => [
  index('audit_logs_created_at_idx').on(table.createdAt),
]);
// Pengajuan koreksi transaksi dari Karyawan.
// Status: Menunggu -> Disetujui -> Digunakan, atau Menunggu -> Ditolak.
export const correctionRequests = pgTable('correction_requests', {
  id: serial('id').primaryKey(),
  transactionId: integer('transaction_id')
    .references(() => transactions.id)
    .notNull(),
  requesterId: uuid('requester_id')
    .references(() => profiles.id)
    .notNull(),
  reason: varchar('reason', { length: 500 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('Menunggu'),
  reviewedBy: uuid('reviewed_by').references(() => profiles.id),
  createdAt: timestamp('created_at').defaultNow(),
  reviewedAt: timestamp('reviewed_at'),
  usedAt: timestamp('used_at'),
}, (table) => [
  index('correction_requests_requester_created_idx').on(table.requesterId, table.createdAt),
  index('correction_requests_status_idx').on(table.status),
  // Satu transaksi hanya boleh punya satu pengajuan yang masih berjalan
  uniqueIndex('correction_requests_open_unique')
    .on(table.transactionId)
    .where(sql`${table.status} in ('Menunggu', 'Disetujui')`),
]).enableRLS();