import { Elysia, t } from 'elysia';
import { supabase, supabaseAdmin } from './src/lib/supabase';

import { transactionRoutes } from './src/routes/transactions';
import { balanceRoutes } from './src/routes/balances';
import { voucherRoutes } from './src/routes/vouchers';
import { physicalStockRoutes } from './src/routes/physical-stocks';
import { notificationRoutes } from './src/routes/notifications';
import { reportRoutes } from './src/routes/reports';
import { userRoutes } from './src/routes/users';
import { profileRoutes } from './src/routes/profile';
import { googleAuthRoutes } from './src/routes/auth-google';
import { correctionRoutes } from './src/routes/corrections';

const app = new Elysia()
  .use(transactionRoutes)
  .use(balanceRoutes)
  .use(voucherRoutes)
  .use(physicalStockRoutes)
  .use(notificationRoutes)
  .use(reportRoutes)
  .use(userRoutes)
  .use(profileRoutes)
  .use(googleAuthRoutes)
  .use(correctionRoutes)

  // Cek koneksi API
  .get('/', () => ({
    status: 'success',
    message: 'WHD Counter V2 API is running!',
  }))

  // Login
  .post('/auth/login', async ({ body, set }) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: body.email.trim().toLowerCase(),
        password: body.password,
      });

      if (error || !data.user || !data.session) {
        set.status = 401;
        return {
          status: 'error',
          message: 'Email atau password salah',
        };
      }

      // Profil dibaca dengan hak server, tidak bergantung pada aturan RLS
      const { data: profile, error: profileError } = await supabaseAdmin
        .from('profiles')
        .select('name, role, is_active')
        .eq('id', data.user.id)
        .single();

      if (profileError || !profile) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Profil pengguna tidak ditemukan',
        };
      }

      if (!profile.is_active) {
        set.status = 403;
        return {
          status: 'error',
          message: 'Akun sudah dinonaktifkan',
        };
      }

      if (!['ADMIN', 'KARYAWAN'].includes(profile.role)) {
        set.status = 403;
        return {
          status: '403',
          message: 'Role pengguna tidak valid',
        };
      }

      return {
        status: 'success',
        message: 'Login berhasil',
        user: {
          id: data.user.id,
          name: profile.name,
          email: data.user.email,
          role: profile.role,
        },
        session: data.session,
      };
    } catch (error) {
      console.error('Login error:', error);
      set.status = 500;

      return {
        status: 'error',
        message: 'Terjadi kesalahan saat login',
      };
    }
  }, {
    body: t.Object({
      email: t.String({
        format: 'email',
        maxLength: 255,
      }),
      password: t.String({
        minLength: 1,
      }),
    }),
  });

console.log(
  app.routes.map((route) => `${route.method} ${route.path}`),
);

app.listen(3000);

console.log(
  `Backend running at ${app.server?.hostname}:${app.server?.port}`,
);