
import { Elysia, t } from 'elysia';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { profiles } from '../db/schema';
import { authenticateUser } from '../lib/auth';

export const profileRoutes = new Elysia({
  prefix: '/profile',
})

  // GET: Profil pengguna sendiri
  .get('/me', async ({ headers, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return {
          status: 'error',
          message: auth.message,
        };
      }

      const [data] = await db
        .select({
          id: profiles.id,
          name: profiles.name,
          email: profiles.email,
          role: profiles.role,
          isActive: profiles.isActive,
          createdAt: profiles.createdAt,
        })
        .from(profiles)
        .where(eq(profiles.id, auth.user.id))
        .limit(1);

      if (!data) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Profil tidak ditemukan',
        };
      }

      return {
        status: 'success',
        message: 'Profil berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('Get profile error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil profil',
      };
    }
  })

  // PUT: Mengubah nama sendiri
  .put('/me', async ({ headers, body, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return {
          status: 'error',
          message: auth.message,
        };
      }

      const name = body.name.trim();

      if (!name) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Nama tidak boleh kosong',
        };
      }

      const [data] = await db
        .update(profiles)
        .set({ name })
        .where(eq(profiles.id, auth.user.id))
        .returning({
          id: profiles.id,
          name: profiles.name,
          email: profiles.email,
          role: profiles.role,
          isActive: profiles.isActive,
        });

      if (!data) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Profil tidak ditemukan',
        };
      }

      return {
        status: 'success',
        message: 'Profil berhasil diperbarui',
        data,
      };
    } catch (error) {
      console.error('Update profile error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal memperbarui profil',
      };
    }
  }, {
    body: t.Object({
      name: t.String({
        minLength: 1,
        maxLength: 100,
      }),
    }),
  });
