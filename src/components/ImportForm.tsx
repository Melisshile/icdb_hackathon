"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Upload } from "lucide-react";

type Res = { rows: number; created: number; errors: { row: number; message: string }[] };

export function ImportForm({ disciplines, levels, types }: { disciplines: string[]; levels: string[]; types: { v: string; l: string }[] }) {
  const router = useRouter();
  const [res, setRes] = useState<Res | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setRes(null);
    const r = await fetch("/api/import", { method: "POST", body: new FormData(e.currentTarget) });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return setErr(d.error);
    setRes(d);
    router.refresh();
  }
  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <div><label className="label" htmlFor="file">Completed PersonUpload file (.xlsx or .csv)</label><input id="file" name="file" type="file" accept=".xlsx,.csv" required className="input" /></div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><label className="label" htmlFor="lt">Learner type</label><select id="lt" name="learnerType" className="input">{types.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select></div>
        <div><label className="label" htmlFor="dc">Discipline</label><select id="dc" name="discipline" className="input" defaultValue="Building / Bricklaying">{disciplines.map((d) => <option key={d}>{d}</option>)}</select></div>
        <div><label className="label" htmlFor="lv">Level</label><select id="lv" name="level" className="input">{levels.map((d) => <option key={d}>{d}</option>)}</select></div>
      </div>
      <button className="btn-primary w-full" disabled={busy}><Upload size={18} /> {busy ? "Importing..." : "Upload and register"}</button>
      {err && <p className="text-sm font-semibold text-red-700" role="alert">{err}</p>}
      {res && (
        <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-3 text-sm">
          <p className="font-bold text-emerald-900">{res.created} of {res.rows} learners registered.</p>
          {res.errors.length > 0 && <ul className="mt-2 max-h-48 list-disc overflow-auto pl-5 text-xs text-orange-800">{res.errors.map((x, i) => <li key={i}>Row {x.row}: {x.message}</li>)}</ul>}
        </div>
      )}
    </form>
  );
}
