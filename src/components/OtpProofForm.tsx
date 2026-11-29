"use client";
import { useState } from "react";

/** An administrator sends a real code, then types the code they received. The code is not shown here. */
export function OtpProofForm({ phone, email }: { phone: boolean; email: boolean }) {
  const [contact, setContact] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = phone || email;

  async function post(action: "send" | "confirm") {
    setBusy(true);
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/admin/otp-proof", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, contact, code: action === "confirm" ? code : undefined }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(typeof data.error === "string" ? data.error : "The message could not be sent.");
    if (action === "send") {
      setSent(true);
      setMsg("The code was sent. Type the code you received. It is not shown on this page.");
      return;
    }
    setMsg("That channel is proven. A real code was received and entered.");
    setSent(false);
    setCode("");
  }

  if (!ready) {
    return <p className="text-sm text-slate-600">No SMS or email provider is connected. Set Twilio (SMS_PROVIDER, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER) or SMTP (EMAIL_PROVIDER, SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM), then send a code to your own phone or inbox.</p>;
  }

  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void post(sent ? "confirm" : "send"); }}>
      <label className="label" htmlFor="proof-contact">Your cellphone or email</label>
      <input id="proof-contact" className="input" value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="tel" required />
      {sent && (
        <>
          <label className="label" htmlFor="proof-code">Code you received</label>
          <input id="proof-code" className="input" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} required />
        </>
      )}
      {err && <p className="text-sm font-semibold text-red-700" role="alert">{err}</p>}
      {msg && <p className="text-sm text-slate-700">{msg}</p>}
      <button className="btn-outline" disabled={busy} type="submit">{busy ? "Sending..." : sent ? "Confirm the code" : "Send a real code"}</button>
    </form>
  );
}
