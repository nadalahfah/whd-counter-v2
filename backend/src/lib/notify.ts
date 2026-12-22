import { and, eq } from 'drizzle-orm';
import { notifications, profiles } from '../db/schema';

// `tx` boleh berupa db biasa atau transaksi database (db.transaction).
// Jika dipakai di dalam transaksi, notifikasi ikut dibatalkan bila prosesnya gagal.

export async function notifyUser(
  tx: any,
  profileId: string,
  title: string,
  message: string,
) {
  await tx.insert(notifications).values({
    profileId,
    title: title.slice(0, 150),
    message: message.slice(0, 500),
  });
}

export async function notifyAdmins(tx: any, title: string, message: string) {
  const admins: { id: string }[] = await tx
    .select({ id: profiles.id })
    .from(profiles)
    .where(and(eq(profiles.role, 'ADMIN'), eq(profiles.isActive, true)));

  if (admins.length === 0) return;

  await tx.insert(notifications).values(
    admins.map((admin) => ({
      profileId: admin.id,
      title: title.slice(0, 150),
      message: message.slice(0, 500),
    })),
  );
}