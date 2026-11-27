"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ResubmitForm({ id, activity, hours, notes }: { id: string; activity: string; hours: number; notes: string }) {
  const router = useRouter();
  const [a, setA] = useState(activity);
  const [h, setH] = useState(hours);
  const [n, setN] = useState(notes);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch(`/api/logbook/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ activity: a, hours: h, notes: n }) });
    setBusy(false);
    if (!res.ok) return setErr((await res.json()).error);
    router.refresh();
  }
  return (
    <form onSubmit={save} className="space-y-3">
      <div><label className="label" htmlFor="ra">What did you do?</label><textarea id="ra" className="input min-h-24" value={a} onChange={(e) => setA(e.target.value)} maxLength={400} required /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="rh">Hours</label><input id="rh" className="input" type="number" step="0.5" min="0.5" value={h} onChange={(e) => setH(Number(e.target.value))} /></div>
        <div><label className="label" htmlFor="rn">Notes</label><input id="rn" className="input" value={n} onChange={(e) => setN(e.target.value)} /></div>
      </div>
      {err && <p className="text-sm font-semibold text-red-700">{err}</p>}
      <button className="btn-gold w-full" disabled={busy}>{busy ? "Sending..." : "Fix and resubmit to mentor"}</button>
    </form>
  );
}
