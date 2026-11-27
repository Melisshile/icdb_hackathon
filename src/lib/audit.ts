import { createHash } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./db";

type Tx = PrismaClient | Prisma.TransactionClient;

export const GENESIS = "0".repeat(64);

export function auditHash(prevHash: string, row: { seq: number; actorId: string | null; action: string; entityType: string; entityId: string; detail: string; createdAt: Date }): string {
  const canonical = JSON.stringify([row.seq, row.actorId, row.action, row.entityType, row.entityId, row.detail, row.createdAt.toISOString(), prevHash]);
  return createHash("sha256").update(canonical).digest("hex");
}

/** Append-only, hash-chained audit trail (SEC-2, LOG-4). */
export async function audit(
  tx: Tx,
  entry: { actorId: string | null; action: string; entityType: string; entityId: string; detail: Record<string, unknown> | string; at?: Date },
) {
  const last = await tx.auditLog.findFirst({ orderBy: { seq: "desc" } });
  const seq = (last?.seq ?? 0) + 1;
  const prevHash = last?.hash ?? GENESIS;
  const createdAt = entry.at ?? new Date();
  const detail = typeof entry.detail === "string" ? entry.detail : JSON.stringify(entry.detail);
  const hash = auditHash(prevHash, { seq, actorId: entry.actorId, action: entry.action, entityType: entry.entityType, entityId: entry.entityId, detail, createdAt });
  return tx.auditLog.create({
    data: { seq, actorId: entry.actorId, action: entry.action, entityType: entry.entityType, entityId: entry.entityId, detail, prevHash, hash, createdAt },
  });
}

export async function verifyAuditChain() {
  const rows = await prisma.auditLog.findMany({ orderBy: { seq: "asc" } });
  let prev = GENESIS;
  for (const r of rows) {
    const expected = auditHash(prev, r);
    if (r.prevHash !== prev || r.hash !== expected) {
      return { ok: false as const, count: rows.length, brokenAt: r.seq };
    }
    prev = r.hash;
  }
  return { ok: true as const, count: rows.length, head: prev };
}
