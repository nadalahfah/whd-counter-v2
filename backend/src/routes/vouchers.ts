
import { Elysia, t } from 'elysia';
import { eq, desc, and } from 'drizzle-orm';
import { db } from '../db';
import { vouchers, stockMovements } from '../db/schema';
import { authenticateUser, authorizeAdmin } from '../lib/auth';

const idValidation = t.Object({
  id: t.String({ pattern: '^[1-9][0-9]*$' }),
});

export const voucherRoutes = new Elysia({
  prefix: '/vouchers',
})

  // GET: Semua voucher
  .get('/', async ({ headers, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const data = await db.select().from(vouchers);

      return {
        status: 'success',
        message: 'Data voucher berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('GET vouchers error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal mengambil data voucher' };
    }
  })

  // GET: Detail voucher
  .get('/:id', async ({ headers, params, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const [data] = await db
        .select()
        .from(vouchers)
        .where(eq(vouchers.id, Number(params.id)));

      if (!data) {
        set.status = 404;
        return { status: 'error', message: 'Voucher tidak ditemukan' };
      }

      return {
        status: 'success',
        message: 'Detail voucher berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('GET voucher detail error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal mengambil detail voucher' };
    }
  }, {
    params: idValidation,
  })

  // POST: Tambah voucher (Admin)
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

      const productName = body.productName.trim();
      const provider = body.provider.trim();

      if (!productName || !provider) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Nama voucher dan provider tidak boleh kosong',
        };
      }

      if (
        body.expiryDate &&
        Number.isNaN(new Date(body.expiryDate).getTime())
      ) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Format tanggal kedaluwarsa tidak valid',
        };
      }

      const [data] = await db
        .insert(vouchers)
        .values({
          ...body,
          productName,
          provider,
          quota: body.quota?.trim() || undefined,
          expiryDate: body.expiryDate
            ? new Date(body.expiryDate)
            : null,
        })
        .returning();

      return {
        status: 'success',
        message: 'Voucher berhasil ditambahkan',
        data,
      };
    } catch (error) {
      console.error('POST voucher error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal menambahkan voucher' };
    }
  }, {
    body: t.Object({
      productName: t.String({ minLength: 1, maxLength: 150 }),
      provider: t.String({ minLength: 1, maxLength: 50 }),
      quota: t.Optional(t.String({ maxLength: 50 })),
      quantity: t.Optional(t.Integer({ minimum: 0 })),
      price: t.Optional(t.Integer({ minimum: 0 })),
      expiryDate: t.Optional(t.String()),
    }),
  })

  // PUT: Edit voucher (Admin)
  .put('/:id', async ({ headers, body, params, set }) => {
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

      const voucherId = Number(params.id);

      const [existing] = await db
        .select()
        .from(vouchers)
        .where(eq(vouchers.id, voucherId));

      if (!existing) {
        set.status = 404;
        return { status: 'error', message: 'Voucher tidak ditemukan' };
      }

      if (
        body.expiryDate &&
        Number.isNaN(new Date(body.expiryDate).getTime())
      ) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Format tanggal kedaluwarsa tidak valid',
        };
      }

      if (
        (body.productName !== undefined && !body.productName.trim()) ||
        (body.provider !== undefined && !body.provider.trim())
      ) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Nama voucher dan provider tidak boleh kosong',
        };
      }

      const [data] = await db
        .update(vouchers)
        .set({
          ...(body.productName !== undefined
            ? { productName: body.productName.trim() }
            : {}),
          ...(body.provider !== undefined
            ? { provider: body.provider.trim() }
            : {}),
          ...(body.quota !== undefined
            ? { quota: body.quota.trim() }
            : {}),
          ...(body.quantity !== undefined
            ? { quantity: body.quantity }
            : {}),
          ...(body.price !== undefined
            ? { price: body.price }
            : {}),
          ...(body.expiryDate !== undefined
            ? { expiryDate: body.expiryDate
                ? new Date(body.expiryDate)
                : null }
            : {}),
        })
        .where(eq(vouchers.id, voucherId))
        .returning();

      return {
        status: 'success',
        message: 'Voucher berhasil diperbarui',
        data,
      };
    } catch (error) {
      console.error('PUT voucher error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal memperbarui voucher' };
    }
  }, {
    params: idValidation,
    body: t.Object({
      productName: t.Optional(t.String({ minLength: 1, maxLength: 150 })),
      provider: t.Optional(t.String({ minLength: 1, maxLength: 50 })),
      quota: t.Optional(t.String({ maxLength: 50 })),
      quantity: t.Optional(t.Integer({ minimum: 0 })),
      price: t.Optional(t.Integer({ minimum: 0 })),
      expiryDate: t.Optional(t.String()),
    }),
  })

  // DELETE: Hapus voucher (Admin)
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

      const voucherId = Number(params.id);

      const [existing] = await db
        .select()
        .from(vouchers)
        .where(eq(vouchers.id, voucherId));

      if (!existing) {
        set.status = 404;
        return { status: 'error', message: 'Voucher tidak ditemukan' };
      }

      const history = await db
        .select()
        .from(stockMovements)
        .where(
          and(
            eq(stockMovements.productId, voucherId),
            eq(stockMovements.productType, 'VOUCHER'),
          ),
        );

      if (history.length > 0) {
        set.status = 409;
        return {
          status: 'error',
          message: 'Voucher memiliki riwayat stok dan tidak dapat dihapus.',
        };
      }

      await db
        .delete(vouchers)
        .where(eq(vouchers.id, voucherId));

      return {
        status: 'success',
        message: 'Voucher berhasil dihapus',
      };
    } catch (error) {
      console.error('DELETE voucher error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal menghapus voucher' };
    }
  }, {
    params: idValidation,
  })

  // POST: Penjualan voucher / pengurangan stok
  .post('/:id/sell', async ({ headers, body, params, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const voucherId = Number(params.id);
      const quantitySold = body.quantity;

      const result = await db.transaction(async (tx) => {
        const [voucher] = await tx
          .select()
          .from(vouchers)
          .where(eq(vouchers.id, voucherId))
          .for('update');

        if (!voucher) {
          return { error: 'Voucher tidak ditemukan', code: 404 as const };
        }

        if (
          voucher.expiryDate &&
          new Date(voucher.expiryDate).getTime() < Date.now()
        ) {
          return { error: 'Voucher sudah kedaluwarsa', code: 409 as const };
        }

        if (voucher.quantity < quantitySold) {
          return {
            error: 'Stok voucher tidak mencukupi',
            code: 409 as const,
          };
        }

        const remaining = voucher.quantity - quantitySold;

        const [updatedVoucher] = await tx
          .update(vouchers)
          .set({ quantity: remaining })
          .where(eq(vouchers.id, voucherId))
          .returning();

        await tx.insert(stockMovements).values({
          productType: 'VOUCHER',
          productId: voucherId,
          movementType: 'SALE',
          quantity: quantitySold,
          description: 'Penjualan voucher',
        });

        return { updatedVoucher };
      });

      if ('error' in result) {
        set.status = result.code;
        return { status: 'error', message: result.error };
      }

      return {
        status: 'success',
        message: 'Stok voucher berhasil dikurangi',
        data: result.updatedVoucher,
      };
    } catch (error) {
      console.error('POST sell voucher error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal menjual voucher' };
    }
  }, {
    params: idValidation,
    body: t.Object({
      quantity: t.Integer({ minimum: 1 }),
    }),
  })

  // GET: Riwayat pergerakan stok voucher
  .get('/:id/history', async ({ headers, params, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const voucherId = Number(params.id);

      const [voucher] = await db
        .select()
        .from(vouchers)
        .where(eq(vouchers.id, voucherId));

      if (!voucher) {
        set.status = 404;
        return { status: 'error', message: 'Voucher tidak ditemukan' };
      }

      const data = await db
        .select()
        .from(stockMovements)
        .where(
          and(
            eq(stockMovements.productId, voucherId),
            eq(stockMovements.productType, 'VOUCHER'),
          ),
        )
        .orderBy(desc(stockMovements.createdAt));

      return {
        status: 'success',
        message: 'Riwayat stok voucher berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('GET voucher history error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal mengambil riwayat voucher' };
    }
  }, {
    params: idValidation,
  });
