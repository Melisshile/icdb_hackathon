"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Camera, Minus, Plus, WifiOff } from "lucide-react";
import { compressImage, kb } from "@/lib/client-image";
import { readQueue, writeQueue } from "./OfflineSync";
import { copyFor, type Locale } from "@/i18n/messages";

type Outcome = { code: string; title: string; targetHours: number; activities?: { code: string; title: string; group?: string }[]; minActivities?: number };

export function EntryForm({ outcomes, guidance, projects, locale = "en", maxHours = 14 }: { outcomes: Outcome[]; guidance: string; projects: { id: string; name: string; active: boolean }[]; locale?: Locale; maxHours?: number }) {
  const c = copyFor(locale);
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [outcome, setOutcome] = useState("");
  const [activity, setActivity] = useState("");
  const [hrs, setHrs] = useState(8);
  const [notes, setNotes] = useState("");
  const [projectId, setProjectId] = useState(projects.find((p) => p.active)?.id ?? projects[0]?.id ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [savedOffline, setSavedOffline] = useState(false);

  async function addFiles(list: FileList | null) {
    if (!list) return;
    const out: File[] = [];
    for (const f of Array.from(list).slice(0, 5)) out.push(await compressImage(f));
    setFiles((prev) => [...prev, ...out].slice(0, 5));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!outcome) return setErr("Choose which outcome this work counts towards.");
    const chosen = outcomes.find((o) => o.code === outcome);
    if (chosen?.minActivities && chosen.activities?.length && !activityCodeIn(activity, chosen)) return setErr("Choose the official activity code from your logbook.");
    if (!(hrs >= 0.5 && hrs <= maxHours)) return setErr(`Hours must be between 0.5 and ${maxHours} for one day.`);
    const clientRef = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const payload = { date, activity, outcomeCode: outcome, hours: hrs, notes, projectId, clientRef };
    const saveOffline = () => {
      writeQueue([...readQueue(), { ...payload, savedAt: new Date().toISOString() }]);
      setSavedOffline(true);
    };
    if (!navigator.onLine) return saveOffline();
    setBusy(true);
    try {
      const res = await fetch("/api/logbook", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const d = await res.json();
      if (!res.ok) {
        setBusy(false);
        return setErr(d.error);
      }
      if (files.length) {
        const fd = new FormData();
        files.forEach((f) => fd.append("file", f));
        const up = await fetch(`/api/logbook/${d.entry.id}/evidence`, { method: "POST", body: fd });
        if (!up.ok) {
          const u = await up.json();
          setErr(`Entry saved, but evidence failed: ${u.error}`);
        }
      }
      router.push(`/logbook/${d.entry.id}?saved=1`);
      router.refresh();
    } catch {
      saveOffline();
      setBusy(false);
    }
  }

  if (savedOffline)
    return (
      <div className="card p-5 text-center">
        <WifiOff className="mx-auto text-slate-500" size={32} />
        <h2 className="mt-2 text-lg font-bold text-navy-900">{c.savedPhone}</h2>
        <p className="mt-1 text-sm text-slate-600">{c.savedPhoneHelp}</p>
        <button className="btn-primary mt-4" onClick={() => { setSavedOffline(false); setActivity(""); setNotes(""); }}>{c.addAnother}</button>
      </div>
    );

  const sel = outcomes.find((o) => o.code === outcome);
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="card space-y-4 p-4">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="date">{c.date}</label><input id="date" type="date" className="input" max={today} value={date} onChange={(e) => setDate(e.target.value)} required /></div>
          <div>
            <span className="label">{c.hours}</span>
            <div className="flex items-center gap-1">
              <button type="button" className="btn-outline px-3" onClick={() => setHrs(Math.max(0.5, hrs - 0.5))} aria-label={c.lessHours}><Minus size={16} /></button>
              <input className="input text-center font-bold" inputMode="decimal" value={hrs} onChange={(e) => setHrs(Number(e.target.value) || 0)} aria-label={c.hours} />
              <button type="button" className="btn-outline px-3" onClick={() => setHrs(Math.min(maxHours, hrs + 0.5))} aria-label={c.moreHours}><Plus size={16} /></button>
            </div>
          </div>
        </div>
        {projects.length > 0 && (
          <div><label className="label" htmlFor="proj">{c.project}</label><select id="proj" className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        )}
      </div>

      <fieldset className="card p-4">
        <legend className="px-1 text-sm font-bold text-navy-900">{c.outcome}</legend>
        <p className="mb-2 text-xs text-slate-500">{guidance}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {outcomes.map((o) => (
            <button type="button" key={o.code} onClick={() => setOutcome(o.code)} aria-pressed={outcome === o.code} className={`rounded-xl border-2 px-3 py-2 text-left text-sm ${outcome === o.code ? "border-gold-500 bg-gold-300/25" : "border-slate-200 hover:border-navy-700"}`}>
              <b className="text-navy-900">{o.code}</b> <span className="text-slate-700">{o.title}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="card space-y-3 p-4">
        {sel?.activities && sel.activities.length > 0 && (
          <div>
            <label className="label" htmlFor="actcode">Official logbook activity{sel.minActivities ? ` (at least ${sel.minActivities} different codes signed)` : " (optional)"}</label>
            <select id="actcode" className="input" required={!!sel.minActivities} value={activityCodeIn(activity, sel)} onChange={(e) => {
              const a = sel.activities!.find((x) => x.code === e.target.value);
              const rest = activity.replace(codePrefix(activity, sel), "").replace(/^\s*-\s*/, "").trim();
              setActivity(a ? `${a.code} ${a.title}${rest ? ` - ${rest}` : ""}` : rest);
            }}>
              <option value="">Choose the code from your logbook</option>
              {groupActivities(sel.activities).map(([g, list]) => g ? (
                <optgroup key={g} label={g}>{list.map((a) => <option key={`${a.code}-${a.title}`} value={a.code}>{a.code} {a.title}</option>)}</optgroup>
              ) : list.map((a) => <option key={`${a.code}-${a.title}`} value={a.code}>{a.code} {a.title}</option>))}
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor="act">{c.what}</label>
          <textarea id="act" className="input min-h-24" maxLength={400} required placeholder={sel ? `e.g. ${sel.title.toLowerCase()} on Block B` : "Describe the task in simple words"} value={activity} onChange={(e) => setActivity(e.target.value)} />
        </div>
        <div><label className="label" htmlFor="notes">{c.notes}</label><input id="notes" className="input" maxLength={1000} placeholder={c.optional} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        <div>
          <span className="label">{c.evidence}</span>
          <label className="btn-outline w-full cursor-pointer"><Camera size={18} aria-hidden /> {c.takePhoto}<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" multiple onChange={(e) => addFiles(e.target.files)} /></label>
          {files.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm">
              {files.map((f, i) => (
                <li key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1"><span className="truncate">{f.name}</span><span className="text-xs text-slate-500">{kb(f.size)} <button type="button" className="ml-2 font-bold text-red-600" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}>&times;</button></span></li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-xs text-slate-500">Photos are shrunk on your phone before upload to save data.</p>
        </div>
      </div>
      {err && <p className="text-sm font-semibold text-red-700" role="alert">{err}</p>}
      <button className="btn-primary w-full py-4 text-base" disabled={busy}>{busy ? c.saving : c.saveMentor}</button>
    </form>
  );
}

/** Official activity code (if any) the activity text starts with, limited to the chosen outcome's codes. */
function activityCodeIn(activity: string, o: Outcome): string {
  const first = activity.trim().split(/\s+/)[0] ?? "";
  return o.activities?.some((a) => a.code === first) ? first : "";
}

/** "WA041 Carry out concrete work" prefix that the picker wrote, so a new pick replaces it. */
function codePrefix(activity: string, o: Outcome): string {
  const code = activityCodeIn(activity, o);
  if (!code) return "";
  const a = o.activities!.find((x) => x.code === code && activity.trim().startsWith(`${x.code} ${x.title}`));
  return a ? `${a.code} ${a.title}` : code;
}

function groupActivities(list: NonNullable<Outcome["activities"]>): [string, NonNullable<Outcome["activities"]>][] {
  const out = new Map<string, NonNullable<Outcome["activities"]>>();
  for (const a of list) out.set(a.group ?? "", [...(out.get(a.group ?? "") ?? []), a]);
  return [...out.entries()];
}
