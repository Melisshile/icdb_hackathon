"use client";
import { useEffect, useMemo, useState } from "react";
import { HardHat, GraduationCap, Award, ShieldCheck, Check } from "lucide-react";
import { copyFor, type Locale } from "@/i18n/messages";

type Partner = { id: string; name: string; type: string; sharedData: string; code: string };
type Props = { assisted: boolean; actorName: string | null; partners: Partner[]; institutions: { id: string; name: string }[]; disciplines: string[]; levels: string[]; provinces: string[]; locale?: Locale; crossBorder?: boolean };

const TYPES = [
  { v: "LEARNER", t: "Learner", d: "Apprentice, artisan or occupational learner (trade, QCTO, skills programme)", Icon: HardHat },
  { v: "STUDENT", t: "Student", d: "UoT, university or TVET student who needs WIL / P1-P2 workplace hours", Icon: GraduationCap },
  { v: "CANDIDATE", t: "Candidate", d: "Graduate working towards ECSA, SACPCMP, SACQSP or another council", Icon: Award },
];

export function RegisterWizard(p: Props) {
  const c = copyFor(p.locale ?? "en");
  const [step, setStep] = useState(0);
  const [startedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [type, setType] = useState("");
  const [contact, setContact] = useState("");
  const [code, setCode] = useState("");
  const [otp, setOtp] = useState<{ demoCode?: string; message: string } | null>(null);
  const [f, setF] = useState({ firstName: "", surname: "", discipline: "", level: "", province: "", municipality: "", institutionId: "", gender: "", idNumber: "", guardianConsent: false, mentorContact: "" });
  const [consents, setConsents] = useState<Record<string, boolean>>({});
  const [crossBorderConsent, setCrossBorderConsent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ learnerNumber: string; home: string } | null>(null);

  useEffect(() => {
    const t = setInterval(() => setElapsed(Date.now() - startedAt), 1000);
    return () => clearInterval(t);
  }, [startedAt]);

  const steps = [c.stepYou, p.assisted ? c.learnerContact : c.stepContact, c.stepDetails, c.stepConsent];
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
    try {
      const res = await fetch("/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact }) });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d) return setErr(d && typeof d.error === "string" ? d.error : "The code could not be sent. Try again shortly.");
      setOtp(d);
    } catch {
      setErr("The code could not be sent. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function acceptCode() {
    setErr(null);
    if (p.assisted) return setStep(2);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp-confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact, code }) });
      const d = await res.json().catch(() => null);
      if (!res.ok) return setErr(d && typeof d.error === "string" ? d.error : "That code could not be checked. Try again.");
      setStep(2);
    } catch {
      setErr("That code could not be checked. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setErr(null);
    if (p.crossBorder && !crossBorderConsent) return setErr(c.crossBorder);
    setBusy(true);
    const res = await fetch("/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact, code, learnerType: type, ...f, consents, startedAt, crossBorderConsent }) });
    const d = await res.json();
    setBusy(false);
    if (res.status === 409) return setErr(c.already);
    if (!res.ok) return setErr(d.error);
    setDone(d);
    setTimeout(() => (window.location.href = d.home), 1600);
  }

  if (done)
    return (
      <div className="card p-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Check size={30} /></div>
        <h1 className="mt-3 text-2xl font-bold text-navy-900">{p.assisted ? c.learnerRegistered : c.welcome}</h1>
        <p className="mt-1 text-slate-600">Learner number <b>{done.learnerNumber}</b> - registered in <b>{mmss}</b>.</p>
        <p className="mt-3 text-sm text-slate-500">Opening {p.assisted ? "the learner profile" : "your BUILD Passport"}...</p>
      </div>
    );

  return (
    <div>
      {p.assisted && (
        <div className="mb-4 rounded-xl border-2 border-gold-500 bg-gold-300/20 p-3 text-sm">
          <b>{c.assisted}</b> {p.actorName}
        </div>
      )}
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-navy-900">{p.assisted ? c.registerLearner : c.passport}</h1>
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
            <legend className="mb-3 text-lg font-bold text-navy-900">{c.which}</legend>
            <div className="space-y-2">
              {TYPES.map(({ v, Icon }) => {
                const label = v === "LEARNER" ? c.learner : v === "STUDENT" ? c.student : c.candidate;
                const detail = v === "LEARNER" ? c.learnerD : v === "STUDENT" ? c.studentD : c.candidateD;
                return (
                <button key={v} type="button" onClick={() => { setType(v); setStep(1); }} className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition ${type === v ? "border-gold-500 bg-gold-300/20" : "border-slate-200 hover:border-navy-700"}`} aria-pressed={type === v}>
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-gold-400"><Icon size={22} aria-hidden /></span>
                  <span><span className="block text-base font-bold text-navy-900">{label}</span><span className="block text-sm text-slate-600">{detail}</span></span>
                </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-navy-900">{p.assisted ? c.learnerContact : c.yourContact}</h2>
            <p className="text-sm text-slate-600">{p.assisted ? c.assistedContactHelp : c.contactHelp}</p>
            <input className="input" inputMode="email" placeholder="071 234 5678 or name@email.com" value={contact} onChange={(e) => setContact(e.target.value)} disabled={!!otp} aria-label="Cellphone or email" />
            {!p.assisted && !otp && <button className="btn-primary w-full" disabled={busy || contact.length < 6} onClick={sendCode}>{busy ? c.sending : c.sendCode}</button>}
            {!p.assisted && otp && (
              <>
                <p className="text-sm text-slate-600">{otp.message}. {c.enterCode}</p>
                {otp.demoCode && <p className="rounded-lg bg-gold-300/40 px-3 py-2 text-sm">Your code: <b className="tracking-widest">{otp.demoCode}</b></p>}
                <input className="input text-center text-2xl tracking-[0.5em]" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-label="6-digit code" />
              </>
            )}
            {err && <p className="text-sm font-semibold text-red-700" role="alert">{err}</p>}
            <div className="flex gap-2">
              <button className="btn-outline" onClick={() => setStep(0)}>{c.back}</button>
              <button className="btn-gold flex-1" disabled={busy || (p.assisted ? contact.length < 6 : code.length !== 6)} onClick={() => { void acceptCode(); }}>{busy ? "Checking..." : c.continue}</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setStep(3); }}>
            <h2 className="text-lg font-bold text-navy-900">{c.details}</h2>
            <p className="text-sm text-slate-600">{c.detailsHelp}</p>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="fn">{c.firstName}</label><input id="fn" className="input" required value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} autoComplete="given-name" /></div>
              <div><label className="label" htmlFor="sn">{c.surname}</label><input id="sn" className="input" required value={f.surname} onChange={(e) => setF({ ...f, surname: e.target.value })} autoComplete="family-name" /></div>
            </div>
            <div><label className="label" htmlFor="disc">{c.discipline}</label><select id="disc" className="input" required value={f.discipline} onChange={(e) => setF({ ...f, discipline: e.target.value })}><option value="">{c.choose}</option>{p.disciplines.map((d) => <option key={d}>{d}</option>)}</select></div>
            <div><label className="label" htmlFor="lvl">{c.level}</label><select id="lvl" className="input" required value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}><option value="">{c.choose}</option>{p.levels.map((d) => <option key={d}>{d}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="prov">{c.province}</label><select id="prov" className="input" required value={f.province} onChange={(e) => setF({ ...f, province: e.target.value })}><option value="">{c.choose}</option>{p.provinces.map((d) => <option key={d}>{d}</option>)}</select></div>
              <div><label className="label" htmlFor="mun">{c.town}</label><input id="mun" className="input" placeholder={c.optional} value={f.municipality} onChange={(e) => setF({ ...f, municipality: e.target.value })} /></div>
            </div>
            {type !== "CANDIDATE" && (
              <div><label className="label" htmlFor="inst">{c.college}</label><select id="inst" className="input" value={f.institutionId} onChange={(e) => setF({ ...f, institutionId: e.target.value })}><option value="">{c.notListed}</option>{p.institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></div>
            )}
            {!p.assisted && (
              <div>
                <label className="label" htmlFor="mentor">Mentor or site supervisor (optional)</label>
                <input id="mentor" className="input" inputMode="email" autoComplete="off" placeholder="Their cellphone or email" value={f.mentorContact} onChange={(e) => setF({ ...f, mentorContact: e.target.value })} aria-describedby="mentor-help" />
                <p id="mentor-help" className="mt-1 text-xs text-slate-600">If they already use the LMS as a mentor, your entries go straight to them for sign-off. You can add them later too.</p>
              </div>
            )}
            <details className="rounded-xl border border-slate-200 p-3">
              <summary className="cursor-pointer text-sm font-semibold text-navy-900">{c.idSummary}</summary>
              <p className="mt-2 text-xs text-slate-600">{c.idHelp}</p>
              <input className="input mt-2" inputMode="numeric" maxLength={13} placeholder="13" value={f.idNumber} onChange={(e) => setF({ ...f, idNumber: e.target.value.replace(/\D/g, "") })} aria-label="SA ID number" />
              <label className="label mt-3" htmlFor="gen">{c.gender}</label>
              <select id="gen" className="input" value={f.gender} onChange={(e) => setF({ ...f, gender: e.target.value })}><option value="">{c.preferNot}</option><option value="Female">{c.female}</option><option value="Male">{c.male}</option></select>
              <label className="mt-3 flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" checked={f.guardianConsent} onChange={(e) => setF({ ...f, guardianConsent: e.target.checked })} /> {c.guardian}</label>
            </details>
            <div className="flex gap-2">
              <button type="button" className="btn-outline" onClick={() => setStep(1)}>{c.back}</button>
              <button className="btn-gold flex-1">{c.continue}</button>
            </div>
          </form>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900"><ShieldCheck size={20} aria-hidden /> {c.whoSees}</h2>
            <p className="text-sm text-slate-600">{c.consentHelp} <a className="font-semibold underline" href="/privacy">{c.privacy}</a></p>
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
            <p className="text-xs text-slate-500">Responsible party for a future production system: cidb. Purpose: learner registration, BUILD Standard reporting and, if you allow it, sharing with the partners above.</p>
            {p.crossBorder && (
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={crossBorderConsent} onChange={(e) => setCrossBorderConsent(e.target.checked)} />
                {c.crossBorder}
              </label>
            )}
            {err && <p className="text-sm font-semibold text-red-700" role="alert">{err}</p>}
            <div className="flex gap-2">
              <button className="btn-outline" onClick={() => setStep(2)}>{c.back}</button>
              <button className="btn-success flex-1" disabled={busy} onClick={() => submit()}>{busy ? c.creating : p.assisted ? c.registerLearner : c.createProfile}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
