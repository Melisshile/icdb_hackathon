import { createHash } from "node:crypto";
import { groupCode } from "./format";

/** Canonical digest of what the mentor actually verified: entry content + evidence hashes + decision. */
export function signOffDigest(input: {
  entryId: string;
  learnerId: string;
  date: Date;
  activity: string;
  outcomeCode: string;
  hours: number;
  notes: string;
  evidenceHashes: string[];
  mentorId: string;
  decision: string;
  comment: string;
  signedAt: Date;
}): { digest: string; verifyCode: string } {
  const canonical = JSON.stringify({
    v: 1,
    entry: input.entryId,
    learner: input.learnerId,
    date: input.date.toISOString().slice(0, 10),
    activity: input.activity,
    outcome: input.outcomeCode,
    hours: input.hours,
    notes: input.notes,
    evidence: [...input.evidenceHashes].sort(),
    mentor: input.mentorId,
    decision: input.decision,
    comment: input.comment,
    signedAt: input.signedAt.toISOString(),
  });
  const digest = createHash("sha256").update(canonical).digest("hex");
  return { digest, verifyCode: "SO-" + groupCode(digest) };
}
