import { FileText } from "lucide-react";

type Ev = { id: string; fileName: string; mimeType: string; size: number; sha256: string };
export function EvidenceList({ items, lite = false }: { items: Ev[]; lite?: boolean }) {
  if (!items.length) return <p className="text-sm text-slate-500">No evidence attached.</p>;
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map((e) => (
        <li key={e.id} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          <a href={`/api/evidence/${e.id}`} target="_blank" rel="noreferrer" className="block" aria-label={`Open evidence file ${e.fileName}`}>
            {e.mimeType.startsWith("image/") && !lite ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/evidence/${e.id}`} alt={e.fileName} loading="lazy" className="lite-hide aspect-[4/3] w-full object-cover" />
                <div className="lite-show flex aspect-[4/3] items-center justify-center text-xs text-slate-500">Photo (tap to load)</div>
              </>
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center text-navy-700"><FileText size={32} aria-hidden /></div>
            )}
            <div className="px-2 py-1.5">
              <div className="truncate text-xs font-semibold text-navy-900">{e.fileName}</div>
              <div className="font-mono text-[10px] text-slate-500" title={e.sha256}>{Math.round(e.size / 1024)} KB - {e.sha256.slice(0, 10)}</div>
            </div>
          </a>
        </li>
      ))}
    </ul>
  );
}
