"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

/** Small helper: call a JSON API, show the result, refresh server data. */
export function ActionButton({ url, method = "POST", body, children, className = "btn-primary", confirm, done, redirect, busyLabel = "Working..." }: { url: string; method?: string; body?: unknown; children: ReactNode; className?: string; confirm?: string; done?: string; redirect?: string; busyLabel?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "good" | "warn" | "bad"; text: string } | null>(null);
  async function go() {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setMsg({ tone: "bad", text: d.error ?? d.message ?? d.event?.response?.error ?? "That did not work. Please try again." });
      else {
        // A route may return its own plain-language result (e.g. the cidb register check); prefer it over the generic text.
        if (typeof d.message === "string") setMsg({ tone: d.tone === "bad" ? "bad" : d.tone === "warn" ? "warn" : "good", text: d.message });
        else if (done) setMsg({ tone: "good", text: done });
        if (redirect) router.push(redirect);
        router.refresh();
      }
    } catch {
      setMsg({ tone: "bad", text: "No connection - try again." });
    }
    setBusy(false);
  }
  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" className={className} onClick={go} disabled={busy} aria-busy={busy}>{busy ? busyLabel : children}</button>
      {msg && <span className={`max-w-prose text-xs font-semibold ${msg.tone === "good" ? "text-emerald-700" : msg.tone === "warn" ? "text-amber-800" : "text-red-700"}`} role="status">{msg.text}</span>}
    </span>
  );
}
