"use client";
import { useState } from "react";

export function OtpLogin() {
  const [contact, setContact] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<{ demoCode?: string; message: string; exists: boolean } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    const res = await fetch("/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact }) });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) return setErr(d.error);
    if (!d.exists) return setErr("No account for that phone or email yet - please register first.");
    setSent(d);
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    const res = await fetch("/api/auth/otp-login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact, code }) });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) return setErr(d.error);
    window.location.href = d.home;
  }
  return !sent ? (
    <form onSubmit={send} className="space-y-3">
      <label className="label" htmlFor="contact">Cellphone number or email</label>
      <input id="contact" className="input" inputMode="email" autoComplete="username" placeholder="071 000 0001 or thando@learner.demo" value={contact} onChange={(e) => setContact(e.target.value)} required />
      {err && <p className="text-sm font-semibold text-red-700" role="alert">{err}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Sending..." : "Send me a code"}</button>
    </form>
  ) : (
    <form onSubmit={verify} className="space-y-3">
      <p className="text-sm text-slate-600">{sent.message} to <b>{contact}</b>.</p>
      {sent.demoCode && <p className="rounded-lg bg-gold-300/40 px-3 py-2 text-sm">Your code: <b className="tracking-widest">{sent.demoCode}</b></p>}
      <input className="input text-center text-2xl tracking-[0.5em]" inputMode="numeric" maxLength={6} placeholder="------" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-label="6-digit code" required />
      {err && <p className="text-sm font-semibold text-red-700" role="alert">{err}</p>}
      <button className="btn-primary w-full" disabled={busy || code.length !== 6}>{busy ? "Checking..." : "Sign in"}</button>
    </form>
  );
}
