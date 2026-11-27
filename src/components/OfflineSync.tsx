"use client";
import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export const QUEUE_KEY = "cidb-lms-offline-entries";

export type QueuedEntry = { clientRef: string; date: string; activity: string; outcomeCode: string; hours: number; notes: string; projectId?: string | null; savedAt: string };

export function readQueue(): QueuedEntry[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]") as QueuedEntry[];
  } catch {
    return [];
  }
}

export function writeQueue(q: QueuedEntry[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  window.dispatchEvent(new Event("cidb-queue"));
}

/** LOG-7: entries captured offline are kept on the phone and synced when the connection returns. */
export function OfflineSync() {
  const [online, setOnline] = useState(true);
  const [queued, setQueued] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setQueued(readQueue().length);
    const sync = async () => {
      const q = readQueue();
      if (!navigator.onLine || q.length === 0) return;
      const remaining: QueuedEntry[] = [];
      let ok = 0;
      for (const e of q) {
        try {
          const res = await fetch("/api/logbook", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...e, capturedOffline: true }) });
          if (res.ok) ok++;
          else if (res.status === 409) remaining.push({ ...e, clientRef: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}` });
          else remaining.push(e);
        } catch {
          remaining.push(e);
        }
      }
      writeQueue(remaining);
      if (ok) {
        setMsg(`${ok} offline entr${ok === 1 ? "y" : "ies"} synced to your mentor`);
        setTimeout(() => setMsg(null), 5000);
      }
    };
    const on = () => {
      setOnline(true);
      void sync();
    };
    const off = () => setOnline(false);
    setOnline(navigator.onLine);
    refresh();
    void sync();
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    window.addEventListener("cidb-queue", refresh);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      window.removeEventListener("cidb-queue", refresh);
    };
  }, []);

  if (online && queued === 0 && !msg) return null;
  return (
    <div className={`no-print mb-4 flex items-center gap-2 rounded-xl border-2 border-dashed px-3 py-2 text-sm font-semibold ${msg ? "border-emerald-400 bg-emerald-50 text-emerald-800" : "border-slate-400 bg-slate-50 text-slate-700"}`} role="status">
      {!online && <WifiOff size={16} aria-hidden />}
      {msg ?? (online ? `${queued} offline entr${queued === 1 ? "y" : "ies"} waiting to sync...` : `Offline - ${queued} entr${queued === 1 ? "y" : "ies"} will sync when you reconnect`)}
    </div>
  );
}
