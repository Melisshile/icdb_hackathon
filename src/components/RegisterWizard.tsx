"use client";
import { useEffect, useMemo, useState } from "react";
import { HardHat, GraduationCap, Award, ShieldCheck, Check } from "lucide-react";

type Partner = { id: string; name: string; type: string; sharedData: string; code: string };
type Props = { assisted: boolean; actorName: string | null; partners: Partner[]; institutions: { id: string; name: string }[]; disciplines: string[]; levels: string[]; provinces: string[] };

const TYPES = [
  { v: "LEARNER", t: "Learner", d: "Apprentice, artisan or occupational learner (trade, QCTO, skills programme)", Icon: HardHat },
  { v: "STUDENT", t: "Student", d: "UoT, university or TVET student who needs WIL / P1-P2 workplace hours", Icon: GraduationCap },
  { v: "CANDIDATE", t: "Candidate", d: "Graduate working towards ECSA, SACPCMP, SACQSP or another council", Icon: Award },
];

export function RegisterWizard(p: Props) {
  const [step, setStep] = useState(0);
  const [startedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [type, setType] = useState("");
  const [contact, setContact] = useState("");
  const [code, setCode] = useState("");
  const [otp, setOtp] = useState<{ demoCode?: string; message: string } | null>(null);
  const [f, setF] = useState({ firstName: "", surname: "", discipline: "", level: "", province: "", municipality: "", institutionId: "", gender: "", idNumber: "" });
  const [consents, setConsents] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ learnerNumber: string; home: string } | null>(null);

  useEffect(() => {
    const t = setInterval(() => setElapsed(Date.now() - startedAt), 1000);
    return () => clearInterval(t);
  }, [startedAt]);

  const steps = ["You are a...", p.assisted ? "Contact" : "Verify phone/email", "Your details", "Sharing & consent"];
  const mmss = `${Math.floor(elapsed / 60000)}:${String(Math.floor((elapsed % 60000) / 1000)).padStart(2, "0")}`;
  const relevant = useMemo(() => p.partners.filter((x) => {
    if (x.type === "PROFESSIONAL_BODY") return type === "CANDIDATE";
    if (x.type === "UNIVERSITY") return type === "STUDENT";
    if (x.type === "TVET" || x.type === "SETA") return type === "LEARNER";
    return true;
  }), [p.partners, type]);

  async function sendCode() {
    setErr(null);
    setBusy(true);
    const res = await fetch("/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact }) });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) return setErr(d.error);
    if (d.exists) return setErr("This phone or email is already registered. Use 'Sign in' on the home page.");
    setOtp(d);
  }

  async function submit() {
    setErr(null);
    setBusy(true);
    const res = await fetch("/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact, code, learnerType: type, ...f, consents, startedAt }) });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) return setErr(d.error);
    setDone(d);
    setTimeout(() => (window.location.href = d.home), 1600);
  }

  if (done)
    return (
      <div className="card p-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Check size={30} /></div>
        <h1 className="mt-3 text-2xl font-bold text-navy-900">{p.assisted ? "Learner registered" : "Welcome to the cidb LMS!"}</h1>
        <p className="mt-1 text-slate-600">Learner number <b>{done.learnerNumber}</b> - registered in <b>{mmss}</b>.</p>
        <p className="mt-3 text-sm text-slate-500">Opening {p.assisted ? "the learner profile" : "your BUILD Passport"}...</p>
      </div>
    );

  return (
    <div>
      {p.assisted && (
        <div className="mb-4 rounded-xl border-2 border-gold-500 bg-gold-300/20 p-3 text-sm">
          <b>Assisted registration (REG-6).</b> {p.actorName} is registering a learner on their behalf. Ask the learner for each consent choice - never decide for them.
        </div>
      )}
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-navy-900">{p.assisted ? "Register a learner" : "Create your BUILD Passport"}</h1>
        <span className="chip bg-navy-900 text-white" aria-live="off">&#9201; {mmss}</span>
      </div>
      <ol className="mb-5 grid grid-cols-4 gap-1" aria-label="Progress">
        {steps.map((s, i) => (
          <li key={s} className="text-center">
            <div className={`h-1.5 rounded-full ${i <= step ? "bg-gold-500" : "bg-slate-300"}`} />
            <span className={`mt-1 block text-[11px] font-semibold ${i === step ? "text-navy-900" : "text-slate-500"}`}>{s}</span>
          </li>
        ))}
      </ol>

      <div className="card p-4 sm:p-5">
        {step === 0 && (
          <fieldset>
            <legend className="mb-3 text-lg font-bold text-navy-900">Which one describes you best?</legend>
            <div className="space-y-2">
              {TYPES.map(({ v, t, d, Icon }) => (
                <button key={v} type="button" onClick={() => { setType(v); setStep(1); }} className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition ${type === v ? "border-gold-500 bg-gold-300/20" : "border-slate-200 hover:border-navy-700"}`} aria-pressed={type === v}>
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-gold-400"><Icon size={22} /></span>
                  <span><span className="block text-base font-bold text-navy-900">{t}</span><span className="block text-sm text-slate-600">{d}</span></span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-navy-900">{p.assisted ? "Learner's cellphone or email" : "Your cellphone number or email"}</h2>
            <p className="text-sm text-slate-600">Use either one. {p.assisted ? "The learner will sign in with it later." : "We send a one-time code - no password needed."}</p>
            <input className="input" inputMode="email" placeholder="071 234 5678 or name@email.com" value={contact} onChange={(e) => setContact(e.target.value)} disabled={!!otp} aria-label="Cellphone or email" />
            {!p.assisted && !otp && <button className="btn-primary w-full" disabled={busy || contact.length < 6} onClick={sendCode}>{busy ? "Sending..." : "Send code"}</button>}
            {!p.assisted && otp && (
              <>
                <p className="text-sm text-slate-600">{otp.message}. Enter the 6-digit code.</p>
                {otp.demoCode && <p className="rounded-lg bg-gold-300/40 px-3 py-2 text-sm">Demo code: <b className="tracking-widest">{otp.demoCode}</b></p>}
                <input className="input text-center text-2xl tracking-[0.5em]" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-label="6-digit code" />
              </>
            )}
            {err && <p className="text-sm font-semibold text-red-700" role="alert">{err}</p>}
            <div className="flex gap-2">
              <button className="btn-outline" onClick={() => setStep(0)}>Back</button>
              <button className="btn-gold flex-1" disabled={p.assisted ? contact.length < 6 : code.length !== 6} onClick={() => { setErr(null); setStep(2); }}>Continue</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setStep(3); }}>
            <h2 className="text-lg font-bold text-navy-900">A few details</h2>
            <p className="text-sm text-slate-600">We only ask what is needed for your logbook and matching (POPIA).</p>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="fn">First name</label><input id="fn" className="input" required value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} autoComplete="given-name" /></div>
              <div><label className="label" htmlFor="sn">Surname</label><input id="sn" className="input" required value={f.surname} onChange={(e) => setF({ ...f, surname: e.target.value })} autoComplete="family-name" /></div>
            </div>
            <div><label className="label" htmlFor="disc">Discipline / trade</label><select id="disc" className="input" required value={f.discipline} onChange={(e) => setF({ ...f, discipline: e.target.value })}><option value="">Choose...</option>{p.disciplines.map((d) => <option key={d}>{d}</option>)}</select></div>
            <div><label className="label" htmlFor="lvl">Qualification level</label><select id="lvl" className="input" required value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}><option value="">Choose...</option>{p.levels.map((d) => <option key={d}>{d}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="prov">Province</label><select id="prov" className="input" required value={f.province} onChange={(e) => setF({ ...f, province: e.target.value })}><option value="">Choose...</option>{p.provinces.map((d) => <option key={d}>{d}</option>)}</select></div>
              <div><label className="label" htmlFor="mun">Town / municipality</label><input id="mun" className="input" placeholder="Optional" value={f.municipality} onChange={(e) => setF({ ...f, municipality: e.target.value })} /></div>
            </div>
            {type !== "CANDIDATE" && (
              <div><label className="label" htmlFor="inst">College / university</label><select id="inst" className="input" value={f.institutionId} onChange={(e) => setF({ ...f, institutionId: e.target.value })}><option value="">Not listed / none</option>{p.institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></div>
            )}
            <details className="rounded-xl border border-slate-200 p-3">
              <summary className="cursor-pointer text-sm font-semibold text-navy-900">Optional: SA ID for cidb eligibility check (REG-5)</summary>
              <p className="mt-2 text-xs text-slate-600">BUILD beneficiaries must be registered with the cidb and counted once. Your ID is checked on this device and server, then stored only as a one-way hash and the last 4 digits. Sample IDs only in this demo, e.g. <code>0105205123083</code>.</p>
              <input className="input mt-2" inputMode="numeric" maxLength={13} placeholder="13-digit ID number" value={f.idNumber} onChange={(e) => setF({ ...f, idNumber: e.target.value.replace(/\D/g, "") })} aria-label="SA ID number" />
              <label className="label mt-3" htmlFor="gen">Gender (for BUILD transformation reporting)</label>
              <select id="gen" className="input" value={f.gender} onChange={(e) => setF({ ...f, gender: e.target.value })}><option value="">Prefer not to say</option><option>Female</option><option>Male</option></select>
            </details>
            <div className="flex gap-2">
              <button type="button" className="btn-outline" onClick={() => setStep(1)}>Back</button>
              <button className="btn-gold flex-1">Continue</button>
            </div>
          </form>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900"><ShieldCheck size={20} /> Who may see your record?</h2>
            <p className="text-sm text-slate-600">Everything is <b>off</b> until you switch it on. You can change or withdraw this at any time under <b>Sharing</b>. Each choice gets a consent receipt.</p>
            <ul className="space-y-2">
              {relevant.map((x) => (
                <li key={x.id} className="flex items-start gap-3 rounded-xl border-2 border-slate-200 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-navy-900">{x.name}</div>
                    <div className="text-xs text-slate-600">{x.sharedData}</div>
                  </div>
                  <button type="button" role="switch" aria-checked={!!consents[x.id]} aria-label={`Share with ${x.name}`} onClick={() => setConsents({ ...consents, [x.id]: !consents[x.id] })} className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition ${consents[x.id] ? "bg-emerald-600" : "bg-slate-300"}`}>
                    <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition ${consents[x.id] ? "left-5.5" : "left-0.5"}`} />
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-xs text-slate-500">Responsible party: cidb. Purpose: learner registration, BUILD Standard reporting and, if you allow it, sharing with the partners above. Sample data only.</p>
            {err && <p className="text-sm font-semibold text-red-700" role="alert">{err}</p>}
            <div className="flex gap-2">
              <button className="btn-outline" onClick={() => setStep(2)}>Back</button>
              <button className="btn-success flex-1" disabled={busy} onClick={() => submit()}>{busy ? "Creating..." : p.assisted ? "Register learner" : "Create my profile"}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
