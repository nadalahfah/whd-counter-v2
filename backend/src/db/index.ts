import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL tidak ditemukan di file .env');
}

const onVercel = Boolean(process.env.VERCEL);

const client = postgres(connectionString, {
  prepare: false,
  // Di Vercel: batasi jumlah koneksi per instance dan wajibkan SSL
  max: onVercel ? 3 : 10,
  ssl: onVercel ? 'require' : undefined,
});

export const db = drizzle(client, { schema });