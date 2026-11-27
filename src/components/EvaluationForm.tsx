"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { RubricSection } from "@/lib/cidb-official";

type R = { rating: number; frequency: string; comment: string };

export function EvaluationForm({ learnerId, sections, scale, frequencies, done }: { learnerId: string; sections: RubricSection[]; scale: { value: number; label: string }[]; frequencies: string[]; done: string[] }) {
  const router = useRouter();
  const [code, setCode] = useState(sections.find((s) => !done.includes(s.code))?.code ?? sections[0].code);
  const section = sections.find((s) => s.code === code)!;
  const [ratings, setRatings] = useState<Record<string, R[]>>({});
  const [summary, setSummary] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cur = ratings[code] ?? section.items.map(() => ({ rating: 0, frequency: "Weekly", comment: "" }));
  const set = (i: number, patch: Partial<R>) => setRatings({ ...ratings, [code]: cur.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const complete = cur.every((r) => r.rating > 0);

  async function save() {
    setErr(null);
    setBusy(true);
    const res = await fetch("/api/evaluations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ learnerId, sectionCode: code, date, ratings: cur, summary }) });
    setBusy(false);
    if (!res.ok) return setErr((await res.json()).error);
    router.push(`/learners/${learnerId}?evaluated=${code}`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <label className="label" htmlFor="sec">Section</label>
        <select id="sec" className="input" value={code} onChange={(e) => setCode(e.target.value)}>
          {(["Site Readiness", "Technical Skill"] as const).map((g) => (
            <optgroup key={g} label={g}>{sections.filter((s) => s.group === g).map((s) => <option key={s.code} value={s.code}>{s.code} - {s.title}{done.includes(s.code) ? " (done before)" : ""}</option>)}</optgroup>
          ))}
        </select>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          {scale.map((s) => <div key={s.value} className="rounded-lg bg-slate-100 px-2 py-1"><b>{s.value}</b> = {s.label}</div>)}
        </div>
      </div>
      <ol className="space-y-3">
        {section.items.map((item, i) => (
          <li key={`${code}-${i}`} className="card p-4">
            <p className="text-sm font-semibold text-navy-900">{i + 1}. {item}</p>
            <div className="mt-2 grid grid-cols-4 gap-1" role="radiogroup" aria-label={`Rating for item ${i + 1}`}>
              {scale.map((s) => (
                <button key={s.value} type="button" role="radio" aria-checked={cur[i].rating === s.value} onClick={() => set(i, { rating: s.value })} className={`rounded-lg border-2 px-1 py-2 text-center text-xs font-semibold ${cur[i].rating === s.value ? "border-gold-500 bg-gold-300/40 text-navy-900" : "border-slate-200 text-slate-600"}`}>
                  <span className="block text-base">{s.value}</span>{s.label}
                </button>
              ))}
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-[10rem_1fr]">
              <select className="input" value={cur[i].frequency} onChange={(e) => set(i, { frequency: e.target.value })} aria-label="Frequency">{frequencies.map((f) => <option key={f}>{f}</option>)}</select>
              <input className="input" placeholder="Comment (optional)" value={cur[i].comment} onChange={(e) => set(i, { comment: e.target.value })} maxLength={300} aria-label="Comment" />
            </div>
          </li>
        ))}
      </ol>
      <div className="card space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
          <div><label className="label" htmlFor="ed">Date</label><input id="ed" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div><label className="label" htmlFor="sum">Section summary / overall comment</label><input id="sum" className="input" value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={1000} /></div>
        </div>
        {err && <p className="text-sm font-semibold text-red-700" role="alert">{err}</p>}
        <button className="btn-primary w-full" disabled={!complete || busy} onClick={save}>{busy ? "Signing..." : complete ? "Sign evaluation as Site Supervisor" : `Rate all ${section.items.length} focus areas`}</button>
        <p className="text-xs text-slate-500">The learner is notified to counter-sign, as on the paper cidb Learner Site Logbook.</p>
      </div>
    </div>
  );
}
