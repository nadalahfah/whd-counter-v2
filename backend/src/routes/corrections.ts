import { Elysia, t } from 'elysia';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db';
import {
  correctionRequests,
  transactions,
  profiles,
  auditLogs,
} from '../db/schema';
import { authenticateUser, authorizeAdmin } from '../lib/auth';
import { notifyAdmins, notifyUser } from '../lib/notify';

const idValidation = t.Object({
  id: t.String({ pattern: '^[1-9][0-9]*$' }),
});

// Pengajuan yang dianggap masih berjalan
const OPEN_STATUSES = ['Menunggu', 'Disetujui'];

function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === '23505' || e?.cause?.code === '23505';
}

export const correctionRoutes = new Elysia({
  prefix: '/corrections',
})

  // GET: Admin melihat semua pengajuan, Karyawan hanya miliknya sendiri
  .get('/', async ({ headers, set }) => {
    const auth = await authenticateUser(headers.authorization);

    if (!auth.success) {
      set.status = 401;
      return { status: 'error', message: auth.message };
    }

    try {
      const base = db
        .select({
          id: correctionRequests.id,
          transactionId: correctionRequests.transactionId,
          reason: correctionRequests.reason,
          status: correctionRequests.status,
          createdAt: correctionRequests.createdAt,
          reviewedAt: correctionRequests.reviewedAt,
          usedAt: correctionRequests.usedAt,
          requesterId: correctionRequests.requesterId,
          requesterName: profiles.name,
          transactionProduct: transactions.product,
          transactionType: transactions.type,
          transactionAmount: transactions.amount,
        })
        .from(correctionRequests)
        .innerJoin(
          transactions,
          eq(correctionRequests.transactionId, transactions.id),
        )
        .innerJoin(profiles, eq(correctionRequests.requesterId, profiles.id));

      const data = authorizeAdmin(auth.user.role)
        ? await base.orderBy(desc(correctionRequests.createdAt)).limit(200)
        : await base
            .where(eq(correctionRequests.requesterId, auth.user.id))
            .orderBy(desc(correctionRequests.createdAt))
            .limit(200);

      return {
        status: 'success',
        message: 'Data pengajuan koreksi berhasil diambil',
        data,
      };
    } catch (error) {
      console.error('Get corrections error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal mengambil pengajuan koreksi' };
    }
  })

  // POST: Karyawan mengajukan koreksi untuk transaksinya sendiri
  .post('/', async ({ headers, body, set }) => {
    const auth = await authenticateUser(headers.authorization);

    if (!auth.success) {
      set.status = 401;
      return { status: 'error', message: auth.message };
    }

    if (authorizeAdmin(auth.user.role)) {
      set.status = 403;
      return {
        status: 'error',
        message: 'Admin dapat mengedit transaksi secara langsung',
      };
    }

    const reason = body.reason.trim();

    if (reason.length < 10) {
      set.status = 400;
      return { status: 'error', message: 'Alasan koreksi minimal 10 huruf' };
    }

    const requesterId = auth.user.id;

    try {
      const result = await db.transaction(async (tx) => {
        const [transaction] = await tx
          .select()
          .from(transactions)
          .where(eq(transactions.id, body.transactionId))
          .limit(1);

        if (!transaction) {
          return { error: 'Transaksi tidak ditemukan', code: 404 as const };
        }

        if (transaction.profileId !== requesterId) {
          return {
            error: 'Kamu hanya bisa mengajukan koreksi untuk transaksimu sendiri',
            code: 403 as const,
          };
        }

        const [open] = await tx
          .select({ id: correctionRequests.id })
          .from(correctionRequests)
          .where(
            and(
              eq(correctionRequests.transactionId, transaction.id),
              inArray(correctionRequests.status, OPEN_STATUSES),
            ),
          )
          .limit(1);

        if (open) {
          return {
            error: 'Transaksi ini sudah punya pengajuan koreksi yang masih berjalan',
            code: 409 as const,
          };
        }

        const [created] = await tx
          .insert(correctionRequests)
          .values({
            transactionId: transaction.id,
            requesterId,
            reason,
          })
          .returning();

        await notifyAdmins(
          tx,
          `Pengajuan koreksi transaksi #${transaction.id}`,
          `${auth.user.name} mengajukan koreksi untuk "${transaction.product}" ` +
            `(Rp ${transaction.amount.toLocaleString('id-ID')}). Alasan: ${reason}`,
        );

        await tx.insert(auditLogs).values({
          profileId: requesterId,
          action: 'PENGAJUAN_KOREKSI',
          entity: 'correction_requests',
          description: (
            `Pengajuan koreksi #${created.id} untuk transaksi #${transaction.id}: ${reason}`
          ).slice(0, 500),
        });

        return { created };
      });

      if ('error' in result) {
        set.status = result.code;
        return { status: 'error', message: result.error };
      }

      return {
        status: 'success',
        message: 'Pengajuan koreksi berhasil dikirim ke Admin',
        data: result.created,
      };
    } catch (error) {
      if (isUniqueViolation(error)) {
        set.status = 409;
        return {
          status: 'error',
          message: 'Transaksi ini sudah punya pengajuan koreksi yang masih berjalan',
        };
      }

      console.error('Create correction error:', error);
      set.status = 500;
      return { status: 'error', message: 'Gagal mengirim pengajuan koreksi' };
    }
  }, {
    body: t.Object({
      transactionId: t.Integer({ minimum: 1 }),
      reason: t.String({ minLength: 10, maxLength: 500 }),
    }),
  })

  // PUT: Admin menyetujui pengajuan
  .put('/:id/approve', async ({ headers, params, set }) => {
    return reviewCorrection(headers.authorization, Number(params.id), 'Disetujui', set);
  }, { params: idValidation })

  // PUT: Admin menolak pengajuan
  .put('/:id/reject', async ({ headers, params, set }) => {
    return reviewCorrection(headers.authorization, Number(params.id), 'Ditolak', set);
  }, { params: idValidation });

async function reviewCorrection(
  authorization: string | undefined,
  correctionId: number,
  decision: 'Disetujui' | 'Ditolak',
  set: { status?: number | string },
) {
  const auth = await authenticateUser(authorization);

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
    const result = await db.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(correctionRequests)
        .where(eq(correctionRequests.id, correctionId))
        .limit(1)
        .for('update');

      if (!request) {
        return { error: 'Pengajuan tidak ditemukan', code: 404 as const };
      }

      if (request.status !== 'Menunggu') {
        return {
          error: `Pengajuan ini sudah berstatus ${request.status}`,
          code: 409 as const,
        };
      }

      const [updated] = await tx
        .update(correctionRequests)
        .set({
          status: decision,
          reviewedBy: adminId,
          reviewedAt: new Date(),
        })
        .where(eq(correctionRequests.id, request.id))
        .returning();

      const approved = decision === 'Disetujui';

      await notifyUser(
        tx,
        request.requesterId,
        approved
          ? 'Pengajuan koreksi disetujui'
          : 'Pengajuan koreksi ditolak',
        approved
          ? `Pengajuan koreksi transaksi #${request.transactionId} disetujui. ` +
              'Kamu bisa mengedit transaksi tersebut satu kali.'
          : `Pengajuan koreksi transaksi #${request.transactionId} ditolak oleh Admin.`,
      );

      await tx.insert(auditLogs).values({
        profileId: adminId,
        action: approved ? 'SETUJUI_KOREKSI' : 'TOLAK_KOREKSI',
        entity: 'correction_requests',
        description:
          `${approved ? 'Menyetujui' : 'Menolak'} pengajuan koreksi #${request.id} ` +
          `untuk transaksi #${request.transactionId}`,
      });

      return { updated };
    });

    if ('error' in result) {
      set.status = result.code;
      return { status: 'error', message: result.error };
    }

    return {
      status: 'success',
      message:
        decision === 'Disetujui'
          ? 'Pengajuan koreksi disetujui'
          : 'Pengajuan koreksi ditolak',
      data: result.updated,
    };
  } catch (error) {
    console.error('Review correction error:', error);
    set.status = 500;
    return { status: 'error', message: 'Gagal memproses pengajuan koreksi' };
  }
}