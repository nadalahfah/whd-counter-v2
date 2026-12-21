import { Elysia, t } from 'elysia';
import { supabase } from '../lib/supabase';
import { authenticateUser } from '../lib/auth';

// Alamat frontend tempat pengguna kembali setelah login Google.
// Bisa diganti lewat FRONTEND_URL di file .env (bukan data rahasia).
const frontendUrl = (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(
  /\/+$/,
  '',
);

export const googleAuthRoutes = new Elysia({
  prefix: '/auth/google',
})

  // GET: Membuat alamat (URL) login Google
  .get('/', async ({ set }) => {
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: frontendUrl,
          skipBrowserRedirect: true,
          // Selalu tampilkan pilihan akun Google
          queryParams: { prompt: 'select_account' },
        },
      });

      if (error || !data.url) {
        console.error('Google OAuth URL error:', error?.message);
        set.status = 500;
        return {
          status: 'error',
          message: 'Gagal menyiapkan login Google',
        };
      }

      return {
        status: 'success',
        message: 'URL login Google berhasil dibuat',
        url: data.url,
      };
    } catch (error) {
      console.error('Google OAuth URL error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal menyiapkan login Google',
      };
    }
  })

  // POST: Memeriksa hasil login Google.
  // Hanya akun yang sudah punya profil (didaftarkan Admin) yang boleh masuk.
  // Role diambil dari tabel profiles, bukan dari Google.
  .post('/session', async ({ body, set }) => {
    try {
      const auth = await authenticateUser(`Bearer ${body.accessToken}`);

      if (!auth.success) {
        if (auth.message === 'Profil pengguna tidak ditemukan') {
          set.status = 403;
          return {
            status: 'error',
            message:
              'Akun Google ini belum terdaftar di WHD Counter. Hubungi Admin untuk didaftarkan.',
          };
        }

        const forbidden = [
          'Akun sudah dinonaktifkan',
          'Role pengguna tidak valid',
        ];

        set.status = forbidden.includes(auth.message) ? 403 : 401;
        return { status: 'error', message: auth.message };
      }

      return {
        status: 'success',
        message: 'Login Google berhasil',
        user: auth.user,
      };
    } catch (error) {
      console.error('Google session error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Terjadi kesalahan saat login Google',
      };
    }
  }, {
    body: t.Object({
      accessToken: t.String({ minLength: 20, maxLength: 4096 }),
    }),
  });