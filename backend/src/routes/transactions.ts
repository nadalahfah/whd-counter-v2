import { Elysia, t } from 'elysia';
import { eq, desc } from 'drizzle-orm';
import { db } from '../db';
import {
  transactions,
  bankAccounts,
  balanceMovements,
  vouchers,
  physicalStocks,
  stockMovements,
  auditLogs,
} from '../db/schema';
import { authenticateUser, authorizeAdmin } from '../lib/auth';

const idValidation = t.Object({
  id: t.String({ pattern: '^[1-9][0-9]*$' }),
});

const transactionBody = t.Object({
  product: t.String({ minLength: 1, maxLength: 150 }),
  type: t.String({ minLength: 1, maxLength: 50 }),
  amount: t.Integer({ minimum: 0 }),
  status: t.Union([
    t.Literal('Selesai'),
    t.Literal('Pending'),
    t.Literal('Gagal'),
  ]),
  paymentMethod: t.Optional(t.String({ maxLength: 50 })),
  notes: t.Optional(t.String({ maxLength: 500 })),
  stockProductId: t.Optional(t.Integer({ minimum: 1 })),
  stockQuantity: t.Optional(t.Integer({ minimum: 1 })),
});

const adminFees: Record<string, number> = {
  Pulsa: 2000,
  Kuota: 3000,
  Voucher: 2000,
  'Top Up': 2000,
  Transfer: 2000,
  Fisik: 0,
};

function getBankName(type: string): string | null {
  if (['Pulsa', 'Kuota', 'Voucher'].includes(type)) return 'BRI';
  if (type === 'Top Up') return 'BCA';
  if (type === 'Transfer') return 'Mandiri';
  return null;
}

async function applyEffects(
  tx: any,
  transactionId: number,
  data: {
    product: string;
    type: string;
    amount: number;
    stockProductId?: number;
    stockQuantity?: number;
  },
) {
  const bankName = getBankName(data.type);

  if (bankName) {
    const [account] = await tx
      .select()
      .from(bankAccounts)
      .where(eq(bankAccounts.bankName, bankName))
      .limit(1)
      .for('update');

    if (!account) {
      throw new Error(`Rekening ${bankName} belum tersedia`);
    }

    if (account.balance < data.amount) {
      throw new Error(`Saldo ${bankName} tidak mencukupi`);
    }

    const balanceAfter = account.balance - data.amount;

    await tx
      .update(bankAccounts)
      .set({
        balance: balanceAfter,
        updatedAt: new Date(),
      })
      .where(eq(bankAccounts.id, account.id));

    await tx.insert(balanceMovements).values({
      bankAccountId: account.id,
      transactionId,
      type: 'TRANSACTION',
      amount: data.amount,
      balanceBefore: account.balance,
      balanceAfter,
      description: `Transaksi ${data.product}`,
    });
  }

  if (data.type === 'Voucher' || data.type === 'Fisik') {
    if (!data.stockProductId) {
      throw new Error('Produk stok harus dipilih');
    }

    const quantity = data.stockQuantity ?? 1;

    if (data.type === 'Voucher') {
      const [stock] = await tx
        .select()
        .from(vouchers)
        .where(eq(vouchers.id, data.stockProductId))
        .limit(1)
        .for('update');

      if (!stock || stock.quantity < quantity) {
        throw new Error('Stok voucher tidak tersedia atau tidak mencukupi');
      }

      await tx
        .update(vouchers)
        .set({ quantity: stock.quantity - quantity })
        .where(eq(vouchers.id, stock.id));

      await tx.insert(stockMovements).values({
        productType: 'VOUCHER',
        productId: stock.id,
        transactionId,
        movementType: 'SALE',
        quantity,
        description: `Penjualan voucher: ${data.product}`,
      });
    } else {
      const [stock] = await tx
        .select()
        .from(physicalStocks)
        .where(eq(physicalStocks.id, data.stockProductId))
        .limit(1)
        .for('update');

      if (!stock || stock.quantity < quantity) {
        throw new Error('Stok barang fisik tidak tersedia atau tidak mencukupi');
      }

      await tx
        .update(physicalStocks)
        .set({ quantity: stock.quantity - quantity })
        .where(eq(physicalStocks.id, stock.id));

      await tx.insert(stockMovements).values({
        productType: 'PHYSICAL',
        productId: stock.id,
        transactionId,
        movementType: 'SALE',
        quantity,
        description: `Penjualan barang fisik: ${data.product}`,
      });
    }
  }
}


async function reverseEffects(tx: any, old: any) {
  // Transaksi yang bukan "Selesai" tidak pernah memberikan efek saldo/stok,
  // jadi tidak ada yang perlu dibalikan.
  if (old.status !== 'Selesai') return;

  // 1. Balikkan efek saldo bank (hanya tipe yang menurunkan saldo bank;
  //    biaya admin tidak dikurangi dari saldo bank di applyEffects).
  const bankName = getBankName(old.type);

  if (bankName) {
    const [account] = await tx
      .select()
      .from(bankAccounts)
      .where(eq(bankAccounts.bankName, bankName))
      .limit(1)
      .for('update');

    if (!account) {
      throw new Error('Rekening untuk pembalikan saldo tidak ditemukan');
    }

    const balanceBefore = account.balance;
    const balanceAfter = balanceBefore + old.amount;

    await tx
      .update(bankAccounts)
      .set({
        balance: balanceAfter,
        updatedAt: new Date(),
      })
      .where(eq(bankAccounts.id, account.id));

    await tx.insert(balanceMovements).values({
      bankAccountId: account.id,
      transactionId: old.id,
      type: 'REVERSAL',
      amount: old.amount,
      balanceBefore,
      balanceAfter,
      description: `Pembalikan transaksi #${old.id}`,
    });
  }

  // 2. Balikkan efek stok fisik / voucher (Fisik tidak mengurangi saldo bank,
  //    hanya stok fisik yang berubah).
  if (old.type === 'Voucher' || old.type === 'Fisik') {
    const quantity = old.stockQuantity ?? 1;

    if (!old.stockProductId) {
      throw new Error('Produk stok untuk pembalikan tidak ditemukan');
    }

    if (old.type === 'Voucher') {
      const [stock] = await tx
        .select()
        .from(vouchers)
        .where(eq(vouchers.id, old.stockProductId))
        .limit(1)
        .for('update');

      if (!stock) throw new Error('Stok voucher tidak ditemukan');

      await tx
        .update(vouchers)
        .set({ quantity: stock.quantity + quantity })
        .where(eq(vouchers.id, stock.id));

      await tx.insert(stockMovements).values({
        productType: 'VOUCHER',
        productId: stock.id,
        transactionId: old.id,
        movementType: 'REVERSAL',
        quantity,
        description: `Pembalikan transaksi #${old.id}`,
      });
    } else {
      const [stock] = await tx
        .select()
        .from(physicalStocks)
        .where(eq(physicalStocks.id, old.stockProductId))
        .limit(1)
        .for('update');

      if (!stock) throw new Error('Stok barang fisik tidak ditemukan');

      await tx
        .update(physicalStocks)
        .set({ quantity: stock.quantity + quantity })
        .where(eq(physicalStocks.id, stock.id));

      await tx.insert(stockMovements).values({
        productType: 'PHYSICAL',
        productId: stock.id,
        transactionId: old.id,
        movementType: 'REVERSAL',
        quantity,
        description: `Pembalikan transaksi #${old.id}`,
      });
    }
  }
}


export const transactionRoutes = new Elysia({
  prefix: '/transactions',
})

  .get('/', async ({ headers, set }) => {
    const auth = await authenticateUser(headers.authorization);

    if (!auth.success) {
      set.status = 401;
      return { status: 'error', message: auth.message };
    }

    try {
      const data = authorizeAdmin(auth.user.role)
        ? await db.select().from(transactions).orderBy(desc(transactions.createdAt))
        : await db
            .select()
            .from(transactions)
            .where(eq(transactions.profileId, auth.user.id))
            .orderBy(desc(transactions.createdAt));

      return {
        status: 'success',
        message: 'Data transaksi berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('Get transactions error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal mengambil data transaksi' };
    }
  })

  .post('/', async ({ headers, body, set }) => {
    const auth = await authenticateUser(headers.authorization);

    if (!auth.success) {
      set.status = 401;
      return { status: 'error', message: auth.message };
    }

    const product = body.product.trim();
    const type = body.type.trim();

    if (!product || !(type in adminFees)) {
      set.status = 400;
      return { status: 'error', message: 'Produk atau jenis transaksi tidak valid' };
    }

    try {
      const data = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(transactions)
          .values({
            profileId: auth.user.id,
            product,
            type,
            amount: body.amount,
            adminFee: adminFees[type],
            status: body.status,
            paymentMethod: body.paymentMethod?.trim() || null,
            notes: body.notes?.trim() || null,
            stockProductId: body.stockProductId ?? null,
            stockProductType:
              type === 'Voucher' ? 'VOUCHER' :
              type === 'Fisik' ? 'PHYSICAL' : null,
            stockQuantity: body.stockQuantity ?? 1,
          })
          .returning();

        if (body.status === 'Selesai') {
          await applyEffects(tx, created.id, {
            product,
            type,
            amount: body.amount,
            stockProductId: body.stockProductId,
            stockQuantity: body.stockQuantity,
          });
        }

        return created;
      });

      return {
        status: 'success',
        message: 'Transaksi berhasil ditambahkan',
        data,
      };
    } catch (error) {
      console.error('Create transaction error:', error);
      set.status = 400;
      return {
        status: 'error',
        message: error instanceof Error ? error.message : 'Gagal menambahkan transaksi',
      };
    }
  }, { body: transactionBody })

  .put('/:id', async ({ headers, params, body, set }) => {
    const auth = await authenticateUser(headers.authorization);

    if (!auth.success) {
      set.status = 401;
      return { status: 'error', message: auth.message };
    }

    if (!authorizeAdmin(auth.user.role)) {
      set.status = 403;
      return { status: 'error', message: 'Akses khusus Admin' };
    }

    const adminId = auth.user.id;
    const product = body.product.trim();
    const type = body.type.trim();

    if (!product || !(type in adminFees)) {
      set.status = 400;
      return { status: 'error', message: 'Produk atau jenis transaksi tidak valid' };
    }

    try {
      const data = await db.transaction(async (tx) => {
        const [old] = await tx
          .select()
          .from(transactions)
          .where(eq(transactions.id, Number(params.id)))
          .limit(1)
          .for('update');

        if (!old) throw new Error('Transaksi tidak ditemukan');

        await reverseEffects(tx, old);

        const [updated] = await tx
          .update(transactions)
          .set({
            product,
            type,
            amount: body.amount,
            adminFee: adminFees[type],
            status: body.status,
            paymentMethod: body.paymentMethod?.trim() || null,
            notes: body.notes?.trim() || null,
            stockProductId: body.stockProductId ?? null,
            stockProductType:
              type === 'Voucher' ? 'VOUCHER' :
              type === 'Fisik' ? 'PHYSICAL' : null,
            stockQuantity: body.stockQuantity ?? 1,
          })
          .where(eq(transactions.id, old.id))
          .returning();

        if (body.status === 'Selesai') {
          await applyEffects(tx, updated.id, {
            product,
            type,
            amount: body.amount,
            stockProductId: body.stockProductId,
            stockQuantity: body.stockQuantity,
          });
        }

        // Catat siapa yang mengedit transaksi (audit trail).
        // Ada di dalam db.transaction yang sama: jika gagal, semuanya dibatalkan.
                await tx.insert(auditLogs).values({
          profileId: adminId,
          action: 'EDIT_TRANSAKSI',
          entity: 'transactions',
          description: (
            `Edit transaksi #${old.id}: ` +
            `status ${old.status} -> ${body.status}, ` +
            `nominal ${old.amount} -> ${body.amount}, ` +
            `jenis ${old.type} -> ${type}, ` +
            `produk "${old.product}" -> "${product}"`
          ).slice(0, 500),
        });

        return updated;
      });

      return {
        status: 'success',
        message: 'Transaksi berhasil diperbarui',
        data,
      };
    } catch (error) {
      console.error('Update transaction error:', error);
      set.status = 400;
      return {
        status: 'error',
        message: error instanceof Error ? error.message : 'Gagal memperbarui transaksi',
      };
    }
  }, {
    params: idValidation,
    body: transactionBody,
  })

  .delete('/:id', async ({ headers, params, set }) => {
    const auth = await authenticateUser(headers.authorization);

    if (!auth.success) {
      set.status = 401;
      return { status: 'error', message: auth.message };
    }

    if (!authorizeAdmin(auth.user.role)) {
      set.status = 403;
      return { status: 'error', message: 'Akses khusus Admin' };
    }

    const adminId = auth.user.id;

    try {
      const data = await db.transaction(async (tx) => {
        const [old] = await tx
          .select()
          .from(transactions)
          .where(eq(transactions.id, Number(params.id)))
          .limit(1)
          .for('update');

        if (!old) throw new Error('Transaksi tidak ditemukan');

        const movements = await tx
          .select()
          .from(balanceMovements)
          .where(eq(balanceMovements.transactionId, old.id));

        const stocks = await tx
          .select()
          .from(stockMovements)
          .where(eq(stockMovements.transactionId, old.id));

        if (movements.length > 0 || stocks.length > 0) {
          throw new Error(
            'Transaksi yang sudah memengaruhi saldo atau stok tidak boleh dihapus. Ubah status menjadi Gagal untuk membalikkan transaksi.',
          );
        }

        const [deleted] = await tx
          .delete(transactions)
          .where(eq(transactions.id, old.id))
          .returning();

        // Catat siapa yang menghapus dan apa isi transaksinya (audit trail).
        await tx.insert(auditLogs).values({
          profileId: adminId,
          action: 'HAPUS_TRANSAKSI',
          entity: 'transactions',
          description: (
            `Hapus transaksi #${old.id}: produk "${old.product}", ` +
            `jenis ${old.type}, nominal ${old.amount}, status ${old.status}`
          ).slice(0, 500),
        });

        return deleted;
      });

      return {
        status: 'success',
        message: 'Transaksi berhasil dihapus',
        data,
      };
    } catch (error) {
      console.error('Delete transaction error:', error);
      set.status = 400;
      return {
        status: 'error',
        message: error instanceof Error ? error.message : 'Gagal menghapus transaksi',
      };
    }
  }, { params: idValidation });