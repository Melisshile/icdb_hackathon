import type { Prisma, PrismaClient } from "@prisma/client";
type Tx = PrismaClient | Prisma.TransactionClient;

export function notify(tx: Tx, userId: string, message: string, link?: string) {
  return tx.notification.create({ data: { userId, message, link } });
}
