import { createHmac } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import { dbProvider, prisma } from "./db";
import { sessionSecret } from "./session-token";

type Tx = PrismaClient | Prisma.TransactionClient;

export const GENESIS = "0".repeat(64);

/** Existing rows were signed with the session secret. A dedicated key is used only when AUDIT_HMAC_KEY is set. */
export function auditKey(): string {
  const dedicated = (process.env.AUDIT_HMAC_KEY ?? "").trim();
  return dedicated || sessionSecret();
}

export function auditHash(prevHash: string, row: { seq: number; actorId: string | null; action: string; entityType: string; entityId: string; detail: string; createdAt: Date }, key: string): string {
  const canonical = JSON.stringify([row.seq, row.actorId, row.action, row.entityType, row.entityId, row.detail, row.createdAt.toISOString(), prevHash]);
  return createHmac("sha256", key).update(canonical).digest("hex");
}

type AuditRow = { seq: number; actorId: string | null; action: string; entityType: string; entityId: string; detail: string; createdAt: Date; prevHash: string; hash: string };

/** Pure chain check used by verifyAuditChain and by tests. */
export function checkAuditChain(rows: AuditRow[], key: string) {
  let prev = GENESIS;
  for (const r of rows) {
    const expected = auditHash(prev, r, key);
    if (r.prevHash !== prev || r.hash !== expected) {
      return { ok: false as const, count: rows.length, brokenAt: r.seq };
    }
    prev = r.hash;
  }
  return { ok: true as const, count: rows.length, head: prev };
}

function isRootClient(tx: Tx): tx is PrismaClient {
  return "$transaction" in tx && typeof tx.$transaction === "function";
}

async function writeAudit(
  tx: Tx,
  entry: { actorId: string | null; action: string; entityType: string; entityId: string; detail: Record<string, unknown> | string; at?: Date },
) {
  const postgres = dbProvider() === "postgresql";
  if (postgres) {
    await tx.$executeRaw`
      INSERT INTO "AuditCounter" ("id", "nextSeq")
      SELECT 1, COALESCE(MAX("seq"), 0) FROM "AuditLog"
      ON CONFLICT ("id") DO NOTHING
    `;
  } else {
    await tx.$executeRaw`
      INSERT OR IGNORE INTO "AuditCounter" ("id", "nextSeq")
      SELECT 1, COALESCE(MAX("seq"), 0) FROM "AuditLog"
    `;
  }
  const rows = await tx.$queryRaw<Array<{ nextSeq: number | bigint }>>`
    UPDATE "AuditCounter" SET "nextSeq" = "nextSeq" + 1 WHERE "id" = 1 RETURNING "nextSeq"
  `;
  const seq = Number(rows[0]?.nextSeq);
  if (!Number.isInteger(seq) || seq < 1) throw new Error("Audit sequence counter did not advance.");
  const last = await tx.auditLog.findFirst({ orderBy: { seq: "desc" } });
  const prevHash = last?.hash ?? GENESIS;
  const createdAt = entry.at ?? new Date();
  const detail = typeof entry.detail === "string" ? entry.detail : JSON.stringify(entry.detail);
  const hash = auditHash(prevHash, { seq, actorId: entry.actorId, action: entry.action, entityType: entry.entityType, entityId: entry.entityId, detail, createdAt }, auditKey());
  return tx.auditLog.create({
    data: { seq, actorId: entry.actorId, action: entry.action, entityType: entry.entityType, entityId: entry.entityId, detail, prevHash, hash, createdAt },
  });
}

/** Append-only, hash-chained audit trail (SEC-4, LOG-4). The next seq is taken inside one transaction. */
export async function audit(
  tx: Tx,
  entry: { actorId: string | null; action: string; entityType: string; entityId: string; detail: Record<string, unknown> | string; at?: Date },
) {
  if (isRootClient(tx)) return tx.$transaction((inner) => writeAudit(inner, entry));
  return writeAudit(tx, entry);
}

export async function verifyAuditChain() {
  const rows = await prisma.auditLog.findMany({ orderBy: { seq: "asc" } });
  return checkAuditChain(rows, auditKey());
}
