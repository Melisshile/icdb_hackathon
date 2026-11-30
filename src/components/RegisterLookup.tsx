"use client";
import { useState } from "react";
import { Search } from "lucide-react";

type Summary = { crsNumber: string; tradingAs: string; status: string; province: string | null; designation: string | null; grades: { classOfWorks: string; grade: number; status: string }[]; potentiallyEmerging: boolean; bbbeeStatus: string | null; renewalDue: string | null; sanctionFlag: boolean };

/** Look up a CRS number on the cidb Register of Contractors (via /api/integration/cidb/contractors). */
export function RegisterLookup() {
  const [crs, setCrs] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ source: string; warning: string | null; contractor: Summary | null } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function go(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setRes(null);
    if (!/^\d{4,10}$/.test(crs.trim())) return setErr("Enter a CRS number of 4 to 10 digits.");
    setBusy(true);
    try {
      const r = await fetch(`/api/integration/cidb/contractors?crs=${encodeURIComponent(crs.trim())}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok) setErr(d.error ?? `Lookup failed (${r.status}).`);
      else setRes(d);
    } catch {
      setErr("No connection. Try again when you have signal.");
    }
    setBusy(false);
  }
  const c = res?.contractor;
  return (
    <div>
      <form onSubmit={go} className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1"><label className="label" htmlFor="crs">CRS number</label><input id="crs" className="input" inputMode="numeric" autoComplete="off" maxLength={10} placeholder="e.g. 10289319" value={crs} onChange={(e) => setCrs(e.target.value.replace(/\D/g, ""))} /></div>
        <button className="btn-primary" disabled={busy}><Search size={16} aria-hidden /> {busy ? "Checking..." : "Check register"}</button>
      </form>
      <div aria-live="polite" className="mt-3 text-sm">
        {err && <p className="font-semibold text-red-700" role="alert">{err}</p>}
        {res && !c && <p className="text-slate-700">No contractor with CRS {crs} on the register{res.source === "mock" ? " sample (offline)" : ""}.</p>}
        {c && (
          <div className="rounded-xl border border-slate-200 p-3">
            <p className="font-bold text-navy-900">{c.tradingAs} <span className="font-mono text-xs text-slate-500">CRS {c.crsNumber}</span></p>
            <p className="text-slate-700">{c.status} - {c.designation ?? "no grading"}{c.province ? ` - ${c.province}` : ""}</p>
            <p className="mt-1 text-xs text-slate-600">{c.grades.map((g) => `${g.grade}${g.classOfWorks}`).join(", ")}{c.potentiallyEmerging ? " - potentially emerging" : ""}{c.bbbeeStatus ? ` - B-BBEE level ${c.bbbeeStatus}` : ""}{c.renewalDue ? ` - renewal due ${c.renewalDue.slice(0, 10)}` : ""}</p>
            {c.sanctionFlag && <p className="mt-1 text-xs font-semibold text-orange-700">Register shows a sanction or moratorium flag.</p>}
          </div>
        )}
        {res && <p className="mt-1 text-xs text-slate-500">Source: {res.source === "live" ? "cidb register (live)" : res.source === "cache" ? "cidb register (cached)" : "offline sample - not a verification"}{res.warning ? ` - ${res.warning}` : ""}</p>}
      </div>
    </div>
  );
}
