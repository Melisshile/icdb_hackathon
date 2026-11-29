import { bnlApiKey, bnlDelete, bnlUpsert, type BnlLearnerPayload, type BnlResult } from "../bnl-mock";

export type BnlCall = {
  method: "POST" | "DELETE";
  learnerNumber: string;
  payload?: BnlLearnerPayload;
};

/** A 5xx or a network failure can be sent again. A 4xx will not change on retry. */
export function shouldQueue(status: number): boolean {
  return status === 0 || status >= 500;
}

export function nextRetryAt(attempts: number, now = Date.now()): Date {
  const delay = Math.min(60_000 * 2 ** Math.max(0, attempts - 1), 15 * 60_000);
  return new Date(now + delay);
}

/**
 * Send one BNL call. BNL_API_URL selects the future cidb service.
 * With no URL, the built-in mock is used. BNL_FAIL_NEXT forces one 500 for the retry test.
 */
export async function deliverBnl(call: BnlCall): Promise<BnlResult> {
  if (process.env.BNL_FAIL_NEXT === "1") {
    delete process.env.BNL_FAIL_NEXT;
    return { status: 500, body: { error: "bnl_unavailable" } };
  }
  const base = process.env.BNL_API_URL;
  if (base) {
    const root = base.replace(/\/$/, "");
    const url = call.method === "POST" ? `${root}/learners` : `${root}/learners/${encodeURIComponent(call.learnerNumber)}`;
    try {
      const res = await fetch(url, {
        method: call.method,
        headers: { "content-type": "application/json", "x-api-key": bnlApiKey() },
        body: call.payload ? JSON.stringify(call.payload) : undefined,
        signal: AbortSignal.timeout(8000),
      });
      return { status: res.status, body: (await res.json().catch(() => ({}))) as Record<string, unknown> };
    } catch {
      return { status: 503, body: { error: "bnl_unreachable" } };
    }
  }
  if (call.method === "POST") return bnlUpsert(call.payload ?? {}, bnlApiKey(), { trusted: true });
  return bnlDelete(call.learnerNumber, bnlApiKey(), { trusted: true });
}
