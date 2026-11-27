"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";

export function SignOffForm({ entryId, next }: { entryId: string; next?: string | null }) {
  const router = useRouter();
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<{ decision: string; verifyUrl: string; code: string } | null>(null);
  async function decide(decision: string) {
    if (decision !== "APPROVED" && comment.trim().length < 5) return setErr("Please tell the learner what to change (at least a few words).");
    setBusy(decision);
    setErr(null);
    const res = await fetch(`/api/logbook/${entryId}/signoff`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision, comment }) });
    const d = await res.json();
    setBusy(null);
    if (!res.ok) return setErr(d.error);
    setResult({ decision, verifyUrl: d.verifyUrl, code: d.signOff.verifyCode });
    router.refresh();
  }
  if (result)
    return (
      <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-4">
        <p className="font-bold text-emerald-900">{result.decision === "APPROVED" ? "Signed off" : result.decision === "REVISION" ? "Sent back for changes" : "Rejected"} - digitally sealed.</p>
        <p className="mt-1 text-sm text-emerald-900">Verification code <a className="font-mono font-bold underline" href={result.verifyUrl}>{result.code}</a></p>
        {next ? <a className="btn-primary mt-3" href={next}>Next in queue &rarr;</a> : <a className="btn-primary mt-3" href="/mentor">Back to queue</a>}
      </div>
    );
  return (
    <div className="space-y-3">
      <div><label className="label" htmlFor="cm">Comment to learner</label><textarea id="cm" className="input min-h-20" placeholder="Optional when approving. Required when sending back." value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} /></div>
      {err && <p className="text-sm font-semibold text-red-700" role="alert">{err}</p>}
      <div className="grid grid-cols-3 gap-2">
        <button className="btn-success py-3" onClick={() => decide("APPROVED")} disabled={!!busy}><Check size={18} /> {busy === "APPROVED" ? "..." : "Approve"}</button>
        <button className="btn-warn py-3" onClick={() => decide("REVISION")} disabled={!!busy}><RotateCcw size={18} /> {busy === "REVISION" ? "..." : "Changes"}</button>
        <button className="btn-danger py-3" onClick={() => decide("REJECTED")} disabled={!!busy}><X size={18} /> {busy === "REJECTED" ? "..." : "Reject"}</button>
      </div>
      <p className="text-xs text-slate-500">Your decision is sealed with a SHA-256 digest of the entry, its evidence, your identity and the time. Any later change breaks the seal.</p>
    </div>
  );
}
