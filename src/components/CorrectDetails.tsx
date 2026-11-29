"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Props = {
  firstName: string;
  surname: string;
  province: string;
  municipality: string;
  gender: string;
  provinces: string[];
};

/** Saves a correction to the learner's own record. */
export function CorrectDetails(p: Props) {
  const router = useRouter();
  const [firstName, setFirstName] = useState(p.firstName);
  const [surname, setSurname] = useState(p.surname);
  const [province, setProvince] = useState(p.province);
  const [municipality, setMunicipality] = useState(p.municipality);
  const [gender, setGender] = useState(p.gender);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/me", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ firstName, surname, province, municipality, gender }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(typeof data.error === "string" ? data.error : "The correction could not be saved.");
    setMsg(Array.isArray(data.changed) && data.changed.length === 0 ? "Nothing needed changing." : "Your record is updated.");
    router.refresh();
  }

  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={save}>
      <div><label className="label" htmlFor="fix-first">First name</label><input id="fix-first" className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} required /></div>
      <div><label className="label" htmlFor="fix-surname">Surname</label><input id="fix-surname" className="input" value={surname} onChange={(e) => setSurname(e.target.value)} required /></div>
      <div>
        <label className="label" htmlFor="fix-province">Province</label>
        <select id="fix-province" className="input" value={province} onChange={(e) => setProvince(e.target.value)} required>
          {p.provinces.map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      <div><label className="label" htmlFor="fix-town">Town / municipality</label><input id="fix-town" className="input" value={municipality} onChange={(e) => setMunicipality(e.target.value)} /></div>
      <div>
        <label className="label" htmlFor="fix-gender">Gender</label>
        <select id="fix-gender" className="input" value={gender} onChange={(e) => setGender(e.target.value)}>
          <option value="">Prefer not to say</option>
          <option value="Female">Female</option>
          <option value="Male">Male</option>
        </select>
      </div>
      <div className="flex items-end">
        <button className="btn-outline" type="submit" disabled={busy}>{busy ? "Saving..." : "Save correction"}</button>
      </div>
      {err && <p className="text-sm font-semibold text-red-700 sm:col-span-2" role="alert">{err}</p>}
      {msg && <p className="text-sm text-slate-700 sm:col-span-2">{msg}</p>}
    </form>
  );
}
