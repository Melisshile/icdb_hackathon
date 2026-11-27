"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Users } from "lucide-react";

type Props = { projects: { id: string; name: string; province: string; municipality: string }[]; disciplines: string[]; levels: string[]; provinces: string[]; types: { v: string; l: string }[] };

function Multi({ label, options, value, onChange }: { label: string; options: { v: string; l: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className="label">{label} <span className="font-normal text-slate-500">({value.length ? `${value.length} chosen` : "anyone"})</span></legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = value.includes(o.v);
          return <button key={o.v} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o.v) : [...value, o.v])} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${on ? "border-navy-900 bg-navy-900 text-white" : "border-slate-300 bg-white text-slate-700"}`}>{o.l}</button>;
        })}
      </div>
    </fieldset>
  );
}

export function VacancyForm(p: Props) {
  const router = useRouter();
  const first = p.projects[0];
  const [f, setF] = useState({ title: "", discipline: "", level: "", province: first?.province ?? "", municipality: first?.municipality ?? "", description: "", stipend: "", closingDate: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10), projectId: first?.id ?? "" });
  const [t, setT] = useState({ targetDisciplines: [] as string[], targetLevels: [] as string[], targetProvinces: [] as string[], targetLearnerTypes: [] as string[] });
  const [aud, setAud] = useState<{ matched: number; reachable: number; total: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toOpts = (a: string[]) => a.map((x) => ({ v: x, l: x }));

  useEffect(() => {
    const h = setTimeout(async () => {
      const res = await fetch("/api/vacancies/preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(t) });
      if (res.ok) setAud(await res.json());
    }, 250);
    return () => clearTimeout(h);
  }, [t]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/vacancies", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, ...t }) });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) return setErr(d.error);
    router.push(`/contractor/vacancies?posted=1&notified=${d.notified}`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="grid gap-4 lg:grid-cols-[1fr_18rem]">
      <div className="space-y-4">
        <div className="card space-y-3 p-4">
          <div><label className="label" htmlFor="vt">Title</label><input id="vt" className="input" required maxLength={120} placeholder="e.g. Bricklaying apprentice - Giyani hospital" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="vd">Discipline</label><select id="vd" className="input" required value={f.discipline} onChange={(e) => { setF({ ...f, discipline: e.target.value }); if (!t.targetDisciplines.length) setT({ ...t, targetDisciplines: [e.target.value] }); }}><option value="">Choose...</option>{p.disciplines.map((d) => <option key={d}>{d}</option>)}</select></div>
            <div><label className="label" htmlFor="vl">Level</label><select id="vl" className="input" required value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}><option value="">Choose...</option>{p.levels.map((d) => <option key={d}>{d}</option>)}</select></div>
            <div><label className="label" htmlFor="vp">Province</label><select id="vp" className="input" required value={f.province} onChange={(e) => setF({ ...f, province: e.target.value })}><option value="">Choose...</option>{p.provinces.map((d) => <option key={d}>{d}</option>)}</select></div>
            <div><label className="label" htmlFor="vm">Town / municipality</label><input id="vm" className="input" value={f.municipality} onChange={(e) => setF({ ...f, municipality: e.target.value })} /></div>
            <div><label className="label" htmlFor="vpr">Project</label><select id="vpr" className="input" value={f.projectId} onChange={(e) => setF({ ...f, projectId: e.target.value })}><option value="">None</option>{p.projects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
            <div><label className="label" htmlFor="vc">Closing date</label><input id="vc" type="date" className="input" required value={f.closingDate} onChange={(e) => setF({ ...f, closingDate: e.target.value })} /></div>
          </div>
          <div><label className="label" htmlFor="vs">Stipend (optional)</label><input id="vs" className="input" placeholder="e.g. R4 500 / month" value={f.stipend} onChange={(e) => setF({ ...f, stipend: e.target.value })} /></div>
          <div><label className="label" htmlFor="vde">Description</label><textarea id="vde" className="input min-h-24" required maxLength={1500} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        </div>
        <div className="card space-y-4 p-4">
          <h2 className="font-bold text-navy-900">Who should see this? (targeting rules)</h2>
          <Multi label="Disciplines" options={toOpts(p.disciplines)} value={t.targetDisciplines} onChange={(v) => setT({ ...t, targetDisciplines: v })} />
          <Multi label="Levels" options={toOpts(p.levels)} value={t.targetLevels} onChange={(v) => setT({ ...t, targetLevels: v })} />
          <Multi label="Provinces" options={toOpts(p.provinces)} value={t.targetProvinces} onChange={(v) => setT({ ...t, targetProvinces: v })} />
          <Multi label="Learner types" options={p.types} value={t.targetLearnerTypes} onChange={(v) => setT({ ...t, targetLearnerTypes: v })} />
        </div>
      </div>
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="card p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-600"><Users size={18} /> Live audience</div>
          <div className="mt-1 text-4xl font-bold text-navy-900">{aud?.matched ?? "-"}</div>
          <p className="text-sm text-slate-600">learners match of {aud?.total ?? "-"} on the LMS</p>
          <p className="mt-2 text-sm"><b className="text-emerald-700">{aud?.reachable ?? "-"}</b> opted in to job matching and will be notified.</p>
          <p className="mt-2 text-xs text-slate-500">Counts only - no names until a learner expresses interest (POPIA).</p>
          {err && <p className="mt-3 text-sm font-semibold text-red-700" role="alert">{err}</p>}
          <button className="btn-primary mt-4 w-full" disabled={busy}>{busy ? "Posting..." : "Post vacancy"}</button>
        </div>
      </aside>
    </form>
  );
}
