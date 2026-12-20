
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabasePublishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

// Validasi konfigurasi
if (!supabaseUrl) {
  throw new Error('SUPABASE_URL tidak ditemukan di file .env');
}

if (!supabasePublishableKey) {
  throw new Error('SUPABASE_PUBLISHABLE_KEY tidak ditemukan di file .env');
}

if (!supabaseSecretKey) {
  throw new Error('SUPABASE_SECRET_KEY tidak ditemukan di file .env');
}

// Client biasa untuk autentikasi pengguna
export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

// Client khusus operasi admin
export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseSecretKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);
