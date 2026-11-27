"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function DemoGate() {
  const router = useRouter();
  const [key, setKey] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/auth/demo-gate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key }) });
    const data = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) return setErr(data.error ?? "The demo gate did not open.");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-slate-600">This hosted demo asks for the room passphrase before it shows sample accounts. Real registration does not use this.</p>
      <label className="label" htmlFor="demo-gate">Demo gate</label>
      <input id="demo-gate" className="input" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} required />
      {err && <p className="text-sm font-semibold text-red-700" role="alert">{err}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Checking..." : "Open the demo"}</button>
    </form>
  );
}
