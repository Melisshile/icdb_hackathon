"use client";
import { useState } from "react";

type Doc = { key: string; label: string };
export function DocsEditor({ placementId, docs, initial, readOnly = false }: { placementId: string; docs: Doc[]; initial: Record<string, string>; readOnly?: boolean }) {
  const [v, setV] = useState<Record<string, string>>(initial);
  const [state, setState] = useState<string | null>(null);
  async function change(key: string, value: string) {
    const next = { ...v, [key]: value };
    setV(next);
    setState("Saving...");
    const res = await fetch(`/api/placements/${placementId}/docs`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ [key]: value }) });
    setState(res.ok ? "Saved" : "Failed");
    setTimeout(() => setState(null), 1500);
  }
  const yes = docs.filter((d) => v[d.key] === "Yes").length;
  return (
    <details>
      <summary className="cursor-pointer text-xs font-semibold text-navy-700">{yes}/{docs.length} on file {state && <span className="ml-1 text-emerald-700">{state}</span>}</summary>
      <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
        {docs.map((d) => (
          <li key={d.key} className="flex items-center justify-between gap-2">
            <span>{d.label}</span>
            <select disabled={readOnly} className="rounded border border-slate-300 bg-white px-1 py-0.5" value={v[d.key] ?? "No"} onChange={(e) => change(d.key, e.target.value)} aria-label={d.label}>
              <option>Yes</option><option>No</option><option>N/A</option>
            </select>
          </li>
        ))}
      </ul>
    </details>
  );
}
