"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

/** Small helper: call a JSON API, show the result, refresh server data. */
export function ActionButton({ url, method = "POST", body, children, className = "btn-primary", confirm, done, redirect }: { url: string; method?: string; body?: unknown; children: ReactNode; className?: string; confirm?: string; done?: string; redirect?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function go() {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setMsg({ ok: false, text: d.error ?? d.event?.response?.error ?? `Failed (${res.status})` });
      else {
        if (done) setMsg({ ok: true, text: done });
        if (redirect) router.push(redirect);
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: "No connection - try again." });
    }
    setBusy(false);
  }
  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" className={className} onClick={go} disabled={busy}>{busy ? "Working..." : children}</button>
      {msg && <span className={`text-xs font-semibold ${msg.ok ? "text-emerald-700" : "text-red-700"}`} role="status">{msg.text}</span>}
    </span>
  );
}
