import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  serial,
  integer,
  boolean,
} from 'drizzle-orm/pg-core';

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
});
export const bankAccounts = pgTable('bank_accounts', {
  id: serial('id').primaryKey(),
  bankName: varchar('bank_name', { length: 50 }).notNull(),
  accountNumber: varchar('account_number', { length: 50 }),
  balance: integer('balance').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow(),
});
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
});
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
});
export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  profileId: uuid('profile_id')
    .references(() => profiles.id)
    .notNull(),
  title: varchar('title', { length: 150 }).notNull(),
  message: varchar('message', { length: 500 }).notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
});
export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  profileId: uuid('profile_id')
    .references(() => profiles.id),
  action: varchar('action', { length: 100 }).notNull(),
  entity: varchar('entity', { length: 100 }).notNull(),
  description: varchar('description', { length: 500 }),
  createdAt: timestamp('created_at').defaultNow(),
});