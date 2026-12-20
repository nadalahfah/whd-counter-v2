import { Elysia, t } from 'elysia';
import { eq, desc, and } from 'drizzle-orm';
import { db } from '../db';
import { physicalStocks, stockMovements, auditLogs } from '../db/schema';
import { authenticateUser, authorizeAdmin } from '../lib/auth';

const idValidation = t.Object({
  id: t.String({ pattern: '^[1-9][0-9]*$' }),
});

export const physicalStockRoutes = new Elysia({
  prefix: '/physical-stocks',
})

  // GET: Semua barang fisik
  .get('/', async ({ headers, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const data = await db.select().from(physicalStocks);

      return {
        status: 'success',
        message: 'Data barang fisik berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('GET physical stocks error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil data barang fisik',
      };
    }
  })

  // GET: Detail barang fisik
  .get('/:id', async ({ headers, params, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const [data] = await db
        .select()
        .from(physicalStocks)
        .where(eq(physicalStocks.id, Number(params.id)));

      if (!data) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Barang fisik tidak ditemukan',
        };
      }

      return {
        status: 'success',
        message: 'Detail barang fisik berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('GET physical stock detail error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil detail barang fisik',
      };
    }
  }, {
    params: idValidation,
  })

  // POST: Tambah barang fisik (Admin)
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

      if (!productName) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Nama barang tidak boleh kosong',
        };
      }

      const [data] = await db
        .insert(physicalStocks)
        .values({
          ...body,
          productName,
          category: body.category?.trim() || undefined,
        })
        .returning();

      return {
        status: 'success',
        message: 'Barang fisik berhasil ditambahkan',
        data,
      };
    } catch (error) {
      console.error('POST physical stock error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal menambahkan barang fisik',
      };
    }
  }, {
    body: t.Object({
      productName: t.String({ minLength: 1, maxLength: 150 }),
      category: t.Optional(t.String({ maxLength: 100 })),
      quantity: t.Optional(t.Integer({ minimum: 0 })),
      purchasePrice: t.Optional(t.Integer({ minimum: 0 })),
      sellingPrice: t.Optional(t.Integer({ minimum: 0 })),
    }),
  })

  // PUT: Edit barang fisik (Admin)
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

      if (Object.keys(body).length === 0) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Minimal satu data harus diisi untuk diperbarui',
        };
      }

      if (
        body.productName !== undefined &&
        !body.productName.trim()
      ) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Nama barang tidak boleh kosong',
        };
      }

      const productId = Number(params.id);

      const [existing] = await db
        .select()
        .from(physicalStocks)
        .where(eq(physicalStocks.id, productId));

      if (!existing) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Barang fisik tidak ditemukan',
        };
      }

      const adminId = auth.user.id;

      const data = await db.transaction(async (tx) => {
        // Kunci baris supaya stok tidak berubah di tengah proses
        const [current] = await tx
          .select()
          .from(physicalStocks)
          .where(eq(physicalStocks.id, productId))
          .for('update');

        if (!current) return null;

        const [updated] = await tx
          .update(physicalStocks)
          .set({
            ...(body.productName !== undefined
              ? { productName: body.productName.trim() }
              : {}),
            ...(body.category !== undefined
              ? { category: body.category.trim() }
              : {}),
            ...(body.quantity !== undefined
              ? { quantity: body.quantity }
              : {}),
            ...(body.purchasePrice !== undefined
              ? { purchasePrice: body.purchasePrice }
              : {}),
            ...(body.sellingPrice !== undefined
              ? { sellingPrice: body.sellingPrice }
              : {}),
          })
          .where(eq(physicalStocks.id, productId))
          .returning();

        // Jika jumlah stok diubah langsung, catat sebagai koreksi (audit trail)
        if (body.quantity !== undefined && body.quantity !== current.quantity) {
          const diff = body.quantity - current.quantity;

          await tx.insert(stockMovements).values({
            productType: 'PHYSICAL',
            productId,
            movementType: diff > 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT',
            quantity: Math.abs(diff),
            description: `Koreksi stok manual: ${current.quantity} menjadi ${body.quantity}`,
          });

          await tx.insert(auditLogs).values({
            profileId: adminId,
            action: 'KOREKSI_STOK',
            entity: 'physical_stocks',
            description: (
              `Koreksi stok barang fisik #${productId} "${current.productName}": ` +
              `${current.quantity} menjadi ${body.quantity}`
            ).slice(0, 500),
          });
        }

        return updated;
      });

      if (!data) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Barang fisik tidak ditemukan',
        };
      }

      return {
        status: 'success',
        message: 'Barang fisik berhasil diperbarui',
        data,
      };
    } catch (error) {
      console.error('PUT physical stock error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal memperbarui barang fisik',
      };
    }
  }, {
    params: idValidation,
    body: t.Object({
      productName: t.Optional(
        t.String({ minLength: 1, maxLength: 150 }),
      ),
      category: t.Optional(t.String({ maxLength: 100 })),
      quantity: t.Optional(t.Integer({ minimum: 0 })),
      purchasePrice: t.Optional(t.Integer({ minimum: 0 })),
      sellingPrice: t.Optional(t.Integer({ minimum: 0 })),
    }),
  })

  // DELETE: Hapus barang fisik (Admin)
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

      const productId = Number(params.id);

      const [existing] = await db
        .select()
        .from(physicalStocks)
        .where(eq(physicalStocks.id, productId));

      if (!existing) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Barang fisik tidak ditemukan',
        };
      }

      const history = await db
        .select()
        .from(stockMovements)
        .where(
          and(
            eq(stockMovements.productId, productId),
            eq(stockMovements.productType, 'PHYSICAL'),
          ),
        );

      if (history.length > 0) {
        set.status = 409;
        return {
          status: 'error',
          message: 'Barang memiliki riwayat stok dan tidak dapat dihapus.',
        };
      }

      await db
        .delete(physicalStocks)
        .where(eq(physicalStocks.id, productId));

      return {
        status: 'success',
        message: 'Barang fisik berhasil dihapus',
      };
    } catch (error) {
      console.error('DELETE physical stock error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal menghapus barang fisik',
      };
    }
  }, {
    params: idValidation,
  })

  // POST: Penjualan barang fisik / pengurangan stok
  // DINONAKTIFKAN: penjualan harus lewat POST /transactions supaya saldo bank,
  // admin fee, dan riwayat transaksi tercatat dengan benar.
  // Jalur ini dulu mengurangi stok tanpa transaksi dan bisa dipakai Karyawan.
  .post('/:id/sell', async ({ headers, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      set.status = 410;
      return {
        status: 'error',
        message:
          'Endpoint ini sudah tidak dipakai. Catat penjualan lewat POST /transactions (jenis Fisik, status Selesai).',
      };
    } catch (error) {
      console.error('POST sell (dinonaktifkan) error:', error);
      set.status = 500;
      return { status: 'error', message: 'Terjadi kesalahan' };
    }
  }, {
    params: idValidation,
  })

  // GET: Riwayat pergerakan stok barang fisik
  .get('/:id/history', async ({ headers, params, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const productId = Number(params.id);

      const [product] = await db
        .select()
        .from(physicalStocks)
        .where(eq(physicalStocks.id, productId));

      if (!product) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Barang fisik tidak ditemukan',
        };
      }

      const data = await db
        .select()
        .from(stockMovements)
        .where(
          and(
            eq(stockMovements.productId, productId),
            eq(stockMovements.productType, 'PHYSICAL'),
          ),
        )
        .orderBy(desc(stockMovements.createdAt));

      return {
        status: 'success',
        message: 'Riwayat stok barang fisik berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('GET physical stock history error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil riwayat stok barang fisik',
      };
    }
  }, {
    params: idValidation,
  });