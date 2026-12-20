import { Elysia } from 'elysia';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from '../db';
import {
  transactions,
  balanceMovements,
  bankAccounts,
  stockMovements,
} from '../db/schema';
import { authenticateUser, authorizeAdmin } from '../lib/auth';

// Jenis transaksi yang memakai saldo bank (Fisik tidak memakai saldo bank)
const BANK_TYPES = ['Pulsa', 'Kuota', 'Voucher', 'Top Up', 'Transfer'];

// Arah uang pada tabel balanceMovements (kolom amount selalu positif).
// ADJUSTMENT (koreksi) bisa menambah atau mengurangi, jadi arahnya
// dilihat dari selisih saldo sesudah dan sebelum.
function getDirection(
  type: string,
  balanceBefore: number,
  balanceAfter: number,
): 'IN' | 'OUT' | 'UNKNOWN' {
  if (type === 'TOP_UP' || type === 'REVERSAL') return 'IN';
  if (type === 'TRANSACTION') return 'OUT';
  if (type === 'ADJUSTMENT') {
    if (balanceAfter > balanceBefore) return 'IN';
    if (balanceAfter < balanceBefore) return 'OUT';
  }
  return 'UNKNOWN';
}

export const reportRoutes = new Elysia({
  prefix: '/reports',
})

  // GET: Ringkasan laporan (Admin)
  .get('/summary', async ({ headers, set }) => {
    const auth = await authenticateUser(headers.authorization);

    if (!auth.success) {
      set.status = 401;
      return { status: 'error', message: auth.message };
    }

    if (!authorizeAdmin(auth.user.role)) {
      set.status = 403;
      return { status: 'error', message: 'Akses khusus Admin' };
    }

    try {
      // Hitung di database (SQL), bukan di JavaScript.
      // Hasilnya hanya beberapa baris: satu baris per kombinasi jenis + status.
      const [rows, capitalResult] = await Promise.all([
        db
          .select({
            type: transactions.type,
            status: transactions.status,
            count: sql<number>`count(*)::int`,
            totalAmount: sql<string>`coalesce(sum(${transactions.amount}), 0)::bigint`,
            totalAdminFee: sql<string>`coalesce(sum(${transactions.adminFee}), 0)::bigint`,
          })
          .from(transactions)
          .groupBy(transactions.type, transactions.status),

        // Total top-up dan total koreksi bersih (bisa positif atau negatif)
        db
          .select({
            topUp: sql<string>`coalesce(sum(case when ${balanceMovements.type} = 'TOP_UP' then ${balanceMovements.amount} else 0 end), 0)::bigint`,
            adjustment: sql<string>`coalesce(sum(case when ${balanceMovements.type} = 'ADJUSTMENT' then ${balanceMovements.balanceAfter} - ${balanceMovements.balanceBefore} else 0 end), 0)::bigint`,
          })
          .from(balanceMovements),
      ]);

      let totalTransactions = 0;
      let completedTransactions = 0;
      let pendingTransactions = 0;
      let failedTransactions = 0;
      let totalNominal = 0;
      let totalAdminFee = 0;
      let totalBankCapitalUsed = 0;
      const categories: Record<string, number> = {};

      for (const row of rows) {
        const count = Number(row.count);
        totalTransactions += count;

        if (row.status === 'Pending') pendingTransactions += count;
        if (row.status === 'Gagal') failedTransactions += count;

        // Hanya transaksi Selesai yang dihitung
        if (row.status === 'Selesai') {
          const amount = Number(row.totalAmount);
          completedTransactions += count;
          totalNominal += amount;
          totalAdminFee += Number(row.totalAdminFee);
          categories[row.type] = (categories[row.type] || 0) + count;

          // Modal saldo bank yang terpakai (Fisik tidak memakai saldo bank)
          if (BANK_TYPES.includes(row.type)) {
            totalBankCapitalUsed += amount;
          }
        }
      }

      // Uang tunai dari pelanggan = nominal + admin fee
      const totalCashReceived = totalNominal + totalAdminFee;

      const topUpOnly = Number(capitalResult[0]?.topUp ?? 0);
      const totalAdjustment = Number(capitalResult[0]?.adjustment ?? 0);

      // Modal yang ditambahkan = top-up + koreksi bersih.
      // Dengan begitu top-up yang salah lalu dikoreksi tidak membuat laporan keliru.
      const totalModalTopUp = topUpOnly + totalAdjustment;

      return {
        status: 'success',
        message: 'Ringkasan laporan berhasil diambil',
        data: {
          totalTransactions,
          completedTransactions,
          pendingTransactions,
          failedTransactions,
          // totalIncome dipertahankan agar frontend lama tidak rusak.
          // Nilainya sama dengan totalCashReceived (uang tunai masuk).
          totalIncome: totalCashReceived,
          totalNominal,
          totalAdminFee,
          totalCashReceived,
          totalBankCapitalUsed,
          totalModalTopUp,
          totalAdjustment,
          categories,
        },
      };
    } catch (error) {
      console.error('Report summary error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil ringkasan laporan',
      };
    }
  })

  // GET: Laporan transaksi (Admin)
  .get('/transactions', async ({ headers, set }) => {
    const auth = await authenticateUser(headers.authorization);

    if (!auth.success) {
      set.status = 401;
      return { status: 'error', message: auth.message };
    }

    if (!authorizeAdmin(auth.user.role)) {
      set.status = 403;
      return { status: 'error', message: 'Akses khusus Admin' };
    }

    try {
      const data = await db
        .select()
        .from(transactions)
        .orderBy(desc(transactions.createdAt));

      return {
        status: 'success',
        message: 'Laporan transaksi berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('Report transactions error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil laporan transaksi',
      };
    }
  })

  // GET: Riwayat perubahan saldo (Admin)
  .get('/balances', async ({ headers, set }) => {
    const auth = await authenticateUser(headers.authorization);

    if (!auth.success) {
      set.status = 401;
      return { status: 'error', message: auth.message };
    }

    if (!authorizeAdmin(auth.user.role)) {
      set.status = 403;
      return { status: 'error', message: 'Akses khusus Admin' };
    }

    try {
      const rows = await db
        .select({
          id: balanceMovements.id,
          bankAccountId: balanceMovements.bankAccountId,
          bankName: bankAccounts.bankName,
          type: balanceMovements.type,
          amount: balanceMovements.amount,
          balanceBefore: balanceMovements.balanceBefore,
          balanceAfter: balanceMovements.balanceAfter,
          description: balanceMovements.description,
          createdAt: balanceMovements.createdAt,
        })
        .from(balanceMovements)
        .innerJoin(
          bankAccounts,
          eq(balanceMovements.bankAccountId, bankAccounts.id),
        )
        .orderBy(desc(balanceMovements.createdAt));

      // Tambah field "direction" (IN = saldo masuk, OUT = saldo keluar)
      const data = rows.map((row) => ({
        ...row,
        direction: getDirection(row.type, row.balanceBefore, row.balanceAfter),
      }));

      return {
        status: 'success',
        message: 'Laporan perubahan saldo berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('Report balances error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil laporan perubahan saldo',
      };
    }
  })

  // GET: Riwayat pergerakan stok (Admin)
  .get('/stocks', async ({ headers, set }) => {
    const auth = await authenticateUser(headers.authorization);

    if (!auth.success) {
      set.status = 401;
      return { status: 'error', message: auth.message };
    }

    if (!authorizeAdmin(auth.user.role)) {
      set.status = 403;
      return { status: 'error', message: 'Akses khusus Admin' };
    }

    try {
      const data = await db
        .select()
        .from(stockMovements)
        .orderBy(desc(stockMovements.createdAt));

      return {
        status: 'success',
        message: 'Laporan pergerakan stok berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('Report stocks error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil laporan pergerakan stok',
      };
    }
  });