import { prisma } from "./db";
import { deliverBnl, nextRetryAt, shouldQueue, type BnlCall } from "./integrations/bnl";

const MAX_ATTEMPTS = 5;

export async function enqueueBnl(operation: string, call: BnlCall) {
  return prisma.outboxMessage.create({
    data: { system: "CBE_BNL", operation, payload: JSON.stringify(call), status: "PENDING" },
  });
}

/** Send queued partner calls. A 500 stays queued. A success is marked sent. */
export async function drainOutbox(limit = 10, onlyId?: string) {
  const due = await prisma.outboxMessage.findMany({
    where: { status: "PENDING", nextAttemptAt: { lte: new Date() }, ...(onlyId ? { id: onlyId } : {}) },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  let sent = 0;
  let waiting = 0;
  for (const row of due) {
    let call: BnlCall;
    try {
      call = JSON.parse(row.payload) as BnlCall;
    } catch {
      await prisma.outboxMessage.update({ where: { id: row.id }, data: { status: "FAILED", lastError: "payload_unreadable" } });
      continue;
    }
    const res = await deliverBnl(call);
    const attempts = row.attempts + 1;
    if (!shouldQueue(res.status)) {
      await prisma.outboxMessage.update({
        where: { id: row.id },
        data: { status: res.status >= 200 && res.status < 300 ? "SENT" : "FAILED", attempts, lastStatus: res.status, lastError: res.status >= 200 && res.status < 300 ? null : "rejected" },
      });
      if (res.status >= 200 && res.status < 300) sent += 1;
      continue;
    }
    const dead = attempts >= MAX_ATTEMPTS;
    await prisma.outboxMessage.update({
      where: { id: row.id },
      data: {
        status: dead ? "FAILED" : "PENDING",
        attempts,
        lastStatus: res.status,
        lastError: "partner_unavailable",
        nextAttemptAt: dead ? row.nextAttemptAt : nextRetryAt(attempts),
      },
    });
    if (!dead) waiting += 1;
  }
  return { checked: due.length, sent, waiting };
}
