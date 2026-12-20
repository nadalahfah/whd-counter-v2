
import { Elysia, t } from 'elysia';
import { eq, desc, and } from 'drizzle-orm';
import { db } from '../db';
import { notifications, profiles } from '../db/schema';
import { authenticateUser, authorizeAdmin } from '../lib/auth';

const idValidation = t.Object({
  id: t.String({ pattern: '^[1-9][0-9]*$' }),
});

export const notificationRoutes = new Elysia({
  prefix: '/notifications',
})

  // GET: Semua notifikasi milik pengguna
  .get('/', async ({ headers, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const data = await db
        .select()
        .from(notifications)
        .where(eq(notifications.profileId, auth.user.id))
        .orderBy(desc(notifications.createdAt));

      return {
        status: 'success',
        message: 'Notifikasi berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('GET notifications error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil notifikasi',
      };
    }
  })

  // GET: Detail notifikasi milik pengguna
  .get('/:id', async ({ headers, params, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const [data] = await db
        .select()
        .from(notifications)
        .where(
          and(
            eq(notifications.id, Number(params.id)),
            eq(notifications.profileId, auth.user.id),
          ),
        );

      if (!data) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Notifikasi tidak ditemukan',
        };
      }

      return {
        status: 'success',
        message: 'Detail notifikasi berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('GET notification detail error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil detail notifikasi',
      };
    }
  }, {
    params: idValidation,
  })

  // POST: Membuat notifikasi (Admin)
  .post('/', async ({ headers, body, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      if (!authorizeAdmin(auth.user.role)) {
        set.status = 403;
        return {
          status: 'error',
          message: 'Akses khusus Admin',
        };
      }

      const title = body.title.trim();
      const message = body.message.trim();

      if (!title || !message) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Judul dan pesan notifikasi tidak boleh kosong',
        };
      }

      const [recipient] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.id, body.profileId));

      if (!recipient) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Pengguna penerima tidak ditemukan',
        };
      }

      if (!recipient.isActive) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Akun penerima sudah dinonaktifkan',
        };
      }

      const [data] = await db
        .insert(notifications)
        .values({
          profileId: body.profileId,
          title,
          message,
        })
        .returning();

      return {
        status: 'success',
        message: 'Notifikasi berhasil dibuat',
        data,
      };
    } catch (error) {
      console.error('POST notification error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal membuat notifikasi',
      };
    }
  }, {
    body: t.Object({
      profileId: t.String({ format: 'uuid' }),
      title: t.String({ minLength: 1, maxLength: 150 }),
      message: t.String({ minLength: 1, maxLength: 500 }),
    }),
  })

  // PUT: Menandai notifikasi sudah dibaca
  .put('/:id/read', async ({ headers, params, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const [data] = await db
        .update(notifications)
        .set({ isRead: true })
        .where(
          and(
            eq(notifications.id, Number(params.id)),
            eq(notifications.profileId, auth.user.id),
          ),
        )
        .returning();

      if (!data) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Notifikasi tidak ditemukan',
        };
      }

      return {
        status: 'success',
        message: 'Notifikasi berhasil ditandai sudah dibaca',
        data,
      };
    } catch (error) {
      console.error('PUT notification read error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal memperbarui status notifikasi',
      };
    }
  }, {
    params: idValidation,
  })

  // DELETE: Menghapus notifikasi milik pengguna
  .delete('/:id', async ({ headers, params, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const [data] = await db
        .delete(notifications)
        .where(
          and(
            eq(notifications.id, Number(params.id)),
            eq(notifications.profileId, auth.user.id),
          ),
        )
        .returning();

      if (!data) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Notifikasi tidak ditemukan',
        };
      }

      return {
        status: 'success',
        message: 'Notifikasi berhasil dihapus',
      };
    } catch (error) {
      console.error('DELETE notification error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal menghapus notifikasi',
      };
    }
  }, {
    params: idValidation,
  });
