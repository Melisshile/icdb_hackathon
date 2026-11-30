"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Lets a learner without a mentor link one by the mentor's phone or email (POST /api/me/mentor). */
export function MentorLinkForm() {
  const router = useRouter();
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/me/mentor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact }) });
      const d = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      setMsg({ ok: res.ok, text: (res.ok ? d.message : d.error) ?? (res.ok ? "Mentor linked." : "That did not work.") });
      if (res.ok) router.refresh();
    } catch {
      setMsg({ ok: false, text: "No connection - try again." });
    }
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="mt-2 flex flex-wrap items-end gap-2">
      <div className="min-w-48 flex-1">
        <label className="label" htmlFor="mentor-contact">Mentor's cellphone or email</label>
        <input id="mentor-contact" className="input" inputMode="email" autoComplete="off" value={contact} onChange={(e) => setContact(e.target.value)} required />
      </div>
      <button className="btn-primary" disabled={busy || contact.trim().length < 6}>{busy ? "Linking..." : "Link my mentor"}</button>
      {msg && <p className={`w-full text-sm font-semibold ${msg.ok ? "text-emerald-700" : "text-red-700"}`} role="status">{msg.text}</p>}
    </form>
  );
}
