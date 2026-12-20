
import { Elysia, t } from 'elysia';
import { eq, desc } from 'drizzle-orm';
import { db } from '../db';
import { profiles } from '../db/schema';
import { authenticateUser, authorizeAdmin } from '../lib/auth';
import { supabaseAdmin } from '../lib/supabase';

const idValidation = t.Object({
  id: t.String({ format: 'uuid' }),
});

export const userRoutes = new Elysia({
  prefix: '/users',
})

  // GET: Daftar pengguna (Admin)
  .get('/', async ({ headers, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      if (!authorizeAdmin(auth.user.role)) {
        set.status = 403;
        return { status: 'error', message: 'Akses khusus Admin' };
      }

      const data = await db
        .select()
        .from(profiles)
        .orderBy(desc(profiles.createdAt));

      return {
        status: 'success',
        message: 'Daftar pengguna berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('Get users error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil daftar pengguna',
      };
    }
  })

  // GET: Detail pengguna (Admin)
  .get('/:id', async ({ headers, params, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      if (!authorizeAdmin(auth.user.role)) {
        set.status = 403;
        return { status: 'error', message: 'Akses khusus Admin' };
      }

      const [user] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.id, params.id));

      if (!user) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Pengguna tidak ditemukan',
        };
      }

      return {
        status: 'success',
        message: 'Detail pengguna berhasil diambil',
        data: user,
      };
    } catch (error) {
      console.error('Get user detail error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil detail pengguna',
      };
    }
  }, {
    params: idValidation,
  })

  // POST: Tambah pengguna Karyawan (Admin)
  .post('/', async ({ headers, body, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      if (!authorizeAdmin(auth.user.role)) {
        set.status = 403;
        return { status: 'error', message: 'Akses khusus Admin' };
      }

      const name = body.name.trim();
      const email = body.email.trim().toLowerCase();
      const password = body.password;

      if (!name || !email || !password.trim()) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Nama, email, dan password wajib diisi',
        };
      }

      let createdUserId: string | undefined;

      try {
        const { data: userData, error: userError } =
          await supabaseAdmin.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { name },
          });

        if (userError || !userData.user) {
          set.status = 400;
          return {
            status: 'error',
            message: userError?.message || 'Gagal membuat akun',
          };
        }

        createdUserId = userData.user.id;

        const [createdProfile] = await db
          .insert(profiles)
          .values({
            id: createdUserId,
            name,
            email,
            role: 'KARYAWAN',
            isActive: true,
          })
          .returning();

        set.status = 201;
        return {
          status: 'success',
          message: 'Akun Karyawan berhasil dibuat',
          data: createdProfile,
        };
      } catch (error) {
        if (createdUserId) {
          const { error: deleteError } =
            await supabaseAdmin.auth.admin.deleteUser(createdUserId);

          if (deleteError) {
            console.error('Rollback auth user error:', deleteError.message);
          }
        }

        throw error;
      }
    } catch (error) {
      console.error('Create user error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal menyimpan data pengguna',
      };
    }
  }, {
    body: t.Object({
      name: t.String({ minLength: 1, maxLength: 100 }),
      email: t.String({ format: 'email', maxLength: 255 }),
      password: t.String({ minLength: 6 }),
    }),
  })

  // PUT: Edit data Karyawan
  .put('/:id', async ({ headers, params, body, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      if (!authorizeAdmin(auth.user.role)) {
        set.status = 403;
        return { status: 'error', message: 'Akses khusus Admin' };
      }

      const name = body.name?.trim();
      const email = body.email?.trim().toLowerCase();

      if (
        (name !== undefined && !name) ||
        (email !== undefined && !email)
      ) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Nama dan email tidak boleh kosong',
        };
      }

      if (
        name === undefined &&
        email === undefined &&
        body.isActive === undefined
      ) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Tidak ada data yang diubah',
        };
      }

      const [existingUser] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.id, params.id));

      if (!existingUser) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Pengguna tidak ditemukan',
        };
      }

      if (existingUser.role !== 'KARYAWAN') {
        set.status = 403;
        return {
          status: 'error',
          message: 'Akun Admin tidak dapat diubah',
        };
      }

      const emailChanged =
        email !== undefined && email !== existingUser.email;

      if (emailChanged) {
        const { error } =
          await supabaseAdmin.auth.admin.updateUserById(
            params.id,
            {
              email,
              email_confirm: true,
            },
          );

        if (error) {
          set.status = 400;
          return {
            status: 'error',
            message: error.message,
          };
        }
      }

      try {
        const [updatedUser] = await db
          .update(profiles)
          .set({
            ...(name !== undefined ? { name } : {}),
            ...(email !== undefined ? { email } : {}),
            ...(body.isActive !== undefined
              ? { isActive: body.isActive }
              : {}),
          })
          .where(eq(profiles.id, params.id))
          .returning();

        return {
          status: 'success',
          message: 'Data pengguna berhasil diperbarui',
          data: updatedUser,
        };
      } catch (dbError) {
        if (emailChanged) {
          const { error: rollbackError } =
            await supabaseAdmin.auth.admin.updateUserById(
              params.id,
              {
                email: existingUser.email,
                email_confirm: true,
              },
            );

          if (rollbackError) {
            console.error('Email rollback error:', rollbackError.message);
          }
        }

        throw dbError;
      }
    } catch (error) {
      console.error('Update user error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal memperbarui data pengguna',
      };
    }
  }, {
    params: idValidation,
    body: t.Object({
      name: t.Optional(t.String({ minLength: 1, maxLength: 100 })),
      email: t.Optional(t.String({ format: 'email', maxLength: 255 })),
      isActive: t.Optional(t.Boolean()),
    }),
  })

  // DELETE: Nonaktifkan akun Karyawan
  .delete('/:id', async ({ headers, params, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      if (!authorizeAdmin(auth.user.role)) {
        set.status = 403;
        return { status: 'error', message: 'Akses khusus Admin' };
      }

      const [existingUser] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.id, params.id));

      if (!existingUser) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Pengguna tidak ditemukan',
        };
      }

      if (existingUser.role !== 'KARYAWAN') {
        set.status = 403;
        return {
          status: 'error',
          message: 'Akun Admin tidak dapat dinonaktifkan',
        };
      }

      if (!existingUser.isActive) {
        return {
          status: 'success',
          message: 'Akun Karyawan sudah dinonaktifkan',
          data: existingUser,
        };
      }

      const [updatedUser] = await db
        .update(profiles)
        .set({ isActive: false })
        .where(eq(profiles.id, params.id))
        .returning();

      return {
        status: 'success',
        message: 'Akun Karyawan berhasil dinonaktifkan',
        data: updatedUser,
      };
    } catch (error) {
      console.error('Deactivate user error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal menonaktifkan akun pengguna',
      };
    }
  }, {
    params: idValidation,
  });
