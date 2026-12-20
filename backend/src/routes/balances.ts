import { Elysia, t } from 'elysia';
import { eq, desc, ne, and, sql } from 'drizzle-orm';
import { db } from '../db';
import { bankAccounts, balanceMovements, auditLogs } from '../db/schema';
import { authenticateUser, authorizeAdmin } from '../lib/auth';

const idValidation = t.Object({
  id: t.String({ pattern: '^[1-9][0-9]*$' }),
});

// Rekening inti yang dipakai oleh aturan transaksi (lihat getBankName di transactions.ts).
// Nama ini harus persis sama (huruf besar/kecil), jadi tidak boleh diganti.
const CORE_BANKS = ['BRI', 'BCA', 'Mandiri'];

// Batas aman: kolom saldo bertipe integer (maksimal 2.147.483.647).
const MAX_BALANCE = 2_147_483_647;
const MAX_TOPUP = 1_000_000_000;

// Jika nama sama dengan rekening inti (tanpa melihat huruf besar/kecil),
// pakai penulisan resmi: BRI, BCA, Mandiri.
function normalizeBankName(name: string): string {
  const trimmed = name.trim();
  const core = CORE_BANKS.find(
    (bank) => bank.toLowerCase() === trimmed.toLowerCase(),
  );
  return core ?? trimmed;
}

function isCoreBank(name: string): boolean {
  return CORE_BANKS.some((bank) => bank.toLowerCase() === name.toLowerCase());
}

export const balanceRoutes = new Elysia({
  prefix: '/balances',
})

  // GET: Melihat semua saldo rekening
  .get('/', async ({ headers, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const data = await db.select().from(bankAccounts);

      return {
        status: 'success',
        message: 'Data saldo berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('GET balances error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal mengambil data saldo' };
    }
  })

  // POST: Menambahkan rekening baru (Admin)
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

      const bankName = normalizeBankName(body.bankName);

      if (!bankName) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Nama bank tidak boleh kosong',
        };
      }

      // Cegah nama bank ganda (tanpa melihat huruf besar/kecil)
      const [duplicate] = await db
        .select()
        .from(bankAccounts)
        .where(sql`lower(${bankAccounts.bankName}) = ${bankName.toLowerCase()}`)
        .limit(1);

      if (duplicate) {
        set.status = 409;
        return {
          status: 'error',
          message: `Rekening dengan nama ${bankName} sudah ada`,
        };
      }

      const [newAccount] = await db
        .insert(bankAccounts)
        .values({
          bankName,
          accountNumber: body.accountNumber?.trim() || undefined,
          balance: 0,
        })
        .returning();

      return {
        status: 'success',
        message: 'Rekening berhasil ditambahkan',
        data: newAccount,
      };
    } catch (error) {
      console.error('POST balance error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal menambahkan rekening' };
    }
  }, {
    body: t.Object({
      bankName: t.String({ minLength: 1, maxLength: 50 }),
      accountNumber: t.Optional(t.String({ maxLength: 50 })),
    }),
  })

  // PUT: Mengedit informasi rekening (Admin)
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

      if (body.bankName !== undefined && !body.bankName.trim()) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Nama bank tidak boleh kosong',
        };
      }

      const accountId = Number(params.id);

      const [account] = await db
        .select()
        .from(bankAccounts)
        .where(eq(bankAccounts.id, accountId));

      if (!account) {
        set.status = 404;
        return { status: 'error', message: 'Rekening tidak ditemukan' };
      }

      let newBankName: string | undefined;

      if (body.bankName !== undefined) {
        newBankName = normalizeBankName(body.bankName);

        // Hanya periksa jika nama benar-benar berubah
        if (newBankName !== account.bankName) {
          // Rekening inti tidak boleh diganti namanya
          if (isCoreBank(account.bankName)) {
            set.status = 409;
            return {
              status: 'error',
              message: `Nama rekening ${account.bankName} tidak boleh diubah karena dipakai oleh sistem transaksi`,
            };
          }

          // Nama baru tidak boleh sama dengan rekening lain
          const [duplicate] = await db
            .select()
            .from(bankAccounts)
            .where(
              and(
                sql`lower(${bankAccounts.bankName}) = ${newBankName.toLowerCase()}`,
                ne(bankAccounts.id, accountId),
              ),
            )
            .limit(1);

          if (duplicate) {
            set.status = 409;
            return {
              status: 'error',
              message: `Rekening dengan nama ${newBankName} sudah ada`,
            };
          }
        }
      }

      const [updatedAccount] = await db
        .update(bankAccounts)
        .set({
          ...(newBankName !== undefined ? { bankName: newBankName } : {}),
          ...(body.accountNumber !== undefined
            ? { accountNumber: body.accountNumber.trim() }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(bankAccounts.id, accountId))
        .returning();

      return {
        status: 'success',
        message: 'Rekening berhasil diperbarui',
        data: updatedAccount,
      };
    } catch (error) {
      console.error('PUT balance error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal memperbarui rekening' };
    }
  }, {
    params: idValidation,
    body: t.Object({
      bankName: t.Optional(t.String({ minLength: 1, maxLength: 50 })),
      accountNumber: t.Optional(t.String({ maxLength: 50 })),
    }),
  })

  // DELETE: Menghapus rekening (Admin)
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

      const accountId = Number(params.id);

      const [account] = await db
        .select()
        .from(bankAccounts)
        .where(eq(bankAccounts.id, accountId));

      if (!account) {
        set.status = 404;
        return { status: 'error', message: 'Rekening tidak ditemukan' };
      }

      // Rekening inti dipakai oleh transaksi, jadi tidak boleh dihapus
      if (isCoreBank(account.bankName)) {
        set.status = 409;
        return {
          status: 'error',
          message: `Rekening ${account.bankName} tidak boleh dihapus karena dipakai oleh sistem transaksi`,
        };
      }

      if (account.balance > 0) {
        set.status = 409;
        return {
          status: 'error',
          message: 'Rekening masih memiliki saldo. Kosongkan saldo terlebih dahulu.',
        };
      }

      const history = await db
        .select()
        .from(balanceMovements)
        .where(eq(balanceMovements.bankAccountId, accountId));

      if (history.length > 0) {
        set.status = 409;
        return {
          status: 'error',
          message: 'Rekening memiliki riwayat saldo dan tidak dapat dihapus.',
        };
      }

      await db
        .delete(bankAccounts)
        .where(eq(bankAccounts.id, accountId));

      return {
        status: 'success',
        message: 'Rekening berhasil dihapus',
      };
    } catch (error) {
      console.error('DELETE balance error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal menghapus rekening' };
    }
  }, {
    params: idValidation,
  })

  // GET: Melihat riwayat pergerakan saldo rekening
  .get('/:id/history', async ({ headers, params, set }) => {
    try {
      const auth = await authenticateUser(headers.authorization);

      if (!auth.success) {
        set.status = 401;
        return { status: 'error', message: auth.message };
      }

      const accountId = Number(params.id);

      const [account] = await db
        .select()
        .from(bankAccounts)
        .where(eq(bankAccounts.id, accountId));

      if (!account) {
        set.status = 404;
        return {
          status: 'error',
          message: 'Rekening tidak ditemukan',
        };
      }

      const data = await db
        .select()
        .from(balanceMovements)
        .where(eq(balanceMovements.bankAccountId, accountId))
        .orderBy(desc(balanceMovements.createdAt));

      return {
        status: 'success',
        message: 'Riwayat saldo berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('GET balance history error:', error);
      set.status = 500;
      return {
        status: 'error',
        message: 'Gagal mengambil riwayat saldo',
      };
    }
  }, {
    params: idValidation,
  })

  // POST: Top Up saldo rekening (Admin)
  .post('/:id/topup', async ({ headers, body, params, set }) => {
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

      const adminId = auth.user.id;
      const description = body.description?.trim();

      const accountId = Number(params.id);

      const result = await db.transaction(async (tx) => {
        const [account] = await tx
          .select()
          .from(bankAccounts)
          .where(eq(bankAccounts.id, accountId))
          .for('update');

        if (!account) {
          return { error: 'Rekening tidak ditemukan', code: 404 as const };
        }

        const balanceBefore = account.balance;
        const balanceAfter = balanceBefore + body.amount;

        if (balanceAfter > MAX_BALANCE) {
          return {
            error: 'Top up melebihi batas maksimal saldo rekening',
            code: 400 as const,
          };
        }

        const [updatedAccount] = await tx
          .update(bankAccounts)
          .set({
            balance: balanceAfter,
            updatedAt: new Date(),
          })
          .where(eq(bankAccounts.id, accountId))
          .returning();

        const [movement] = await tx
          .insert(balanceMovements)
          .values({
            bankAccountId: accountId,
            type: 'TOP_UP',
            amount: body.amount,
            balanceBefore,
            balanceAfter,
            description: description || undefined,
          })
          .returning();

        // Catat siapa yang melakukan top up (audit trail)
        await tx.insert(auditLogs).values({
          profileId: adminId,
          action: 'TOP_UP_SALDO',
          entity: 'bank_accounts',
          description: `Top up ${account.bankName} (rekening #${account.id}) sebesar Rp${body.amount}. Saldo ${balanceBefore} menjadi ${balanceAfter}`,
        });

        return { updatedAccount, movement };
      });

      if ('error' in result) {
        set.status = result.code;
        return { status: 'error', message: result.error };
      }

      return {
        status: 'success',
        message: 'Top up saldo berhasil',
        data: result,
      };
    } catch (error) {
      console.error('POST balance topup error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal melakukan top up saldo' };
    }
  }, {
    params: idValidation,
    body: t.Object({
      amount: t.Integer({ minimum: 1, maximum: MAX_TOPUP }),
      description: t.Optional(t.String({ maxLength: 255 })),
    }),
  })

  // POST: Koreksi saldo rekening (Admin)
  // amount positif = menambah saldo, amount negatif = mengurangi saldo.
  // Riwayat lama tidak diubah; koreksi dicatat sebagai baris baru (ADJUSTMENT).
  .post('/:id/adjust', async ({ headers, body, params, set }) => {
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

      const reason = body.reason.trim();

      if (body.amount === 0) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Nominal koreksi tidak boleh 0',
        };
      }

      if (reason.length < 3) {
        set.status = 400;
        return {
          status: 'error',
          message: 'Alasan koreksi minimal 3 huruf',
        };
      }

      const adminId = auth.user.id;
      const accountId = Number(params.id);

      const result = await db.transaction(async (tx) => {
        const [account] = await tx
          .select()
          .from(bankAccounts)
          .where(eq(bankAccounts.id, accountId))
          .for('update');

        if (!account) {
          return { error: 'Rekening tidak ditemukan', code: 404 as const };
        }

        const balanceBefore = account.balance;
        const balanceAfter = balanceBefore + body.amount;

        if (balanceAfter < 0) {
          return {
            error: 'Koreksi tidak boleh membuat saldo menjadi negatif',
            code: 400 as const,
          };
        }

        if (balanceAfter > MAX_BALANCE) {
          return {
            error: 'Koreksi melebihi batas maksimal saldo rekening',
            code: 400 as const,
          };
        }

        const [updatedAccount] = await tx
          .update(bankAccounts)
          .set({
            balance: balanceAfter,
            updatedAt: new Date(),
          })
          .where(eq(bankAccounts.id, accountId))
          .returning();

        // amount di balanceMovements selalu positif.
        // Arah koreksi bisa dilihat dari balanceAfter dibanding balanceBefore.
        const [movement] = await tx
          .insert(balanceMovements)
          .values({
            bankAccountId: accountId,
            type: 'ADJUSTMENT',
            amount: Math.abs(body.amount),
            balanceBefore,
            balanceAfter,
            description: `Koreksi: ${reason}`.slice(0, 255),
          })
          .returning();

        // Catat siapa yang melakukan koreksi (audit trail)
        await tx.insert(auditLogs).values({
          profileId: adminId,
          action: 'KOREKSI_SALDO',
          entity: 'bank_accounts',
          description: (
            `Koreksi ${account.bankName} (rekening #${account.id}) sebesar ${body.amount}. ` +
            `Saldo ${balanceBefore} menjadi ${balanceAfter}. Alasan: ${reason}`
          ).slice(0, 500),
        });

        return { updatedAccount, movement };
      });

      if ('error' in result) {
        set.status = result.code;
        return { status: 'error', message: result.error };
      }

      return {
        status: 'success',
        message: 'Koreksi saldo berhasil',
        data: result,
      };
    } catch (error) {
      console.error('POST balance adjust error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal melakukan koreksi saldo' };
    }
  }, {
    params: idValidation,
    body: t.Object({
      amount: t.Integer({ minimum: -MAX_TOPUP, maximum: MAX_TOPUP }),
      reason: t.String({ minLength: 3, maxLength: 200 }),
    }),
  });