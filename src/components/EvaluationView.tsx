import { RATING_SCALE, SITE_LOGBOOK_BUILDING } from "@/lib/cidb-official";
import { fmtDate } from "@/lib/format";
import { Badge } from "./ui";

type Ev = { id: string; sectionCode: string; date: Date; ratings: string; summary: string; average: number; learnerAcknowledgedAt: Date | null; supervisor: { name: string } };

export function EvaluationView({ ev, children }: { ev: Ev; children?: React.ReactNode }) {
  const section = SITE_LOGBOOK_BUILDING.find((s) => s.code === ev.sectionCode);
  let ratings: { item: string; rating: number; frequency?: string; comment?: string }[] = [];
  try {
    ratings = JSON.parse(ev.ratings);
  } catch {}
  return (
    <details className="rounded-xl border border-slate-200 bg-white">
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-3 py-2.5">
        <span><b className="text-navy-900">{section?.code}</b> <span className="text-sm">{section?.title}</span></span>
        <span className="flex items-center gap-2 text-xs text-slate-500">{fmtDate(ev.date)} - {ev.supervisor.name} <Badge tone={ev.average >= 3.5 ? "green" : ev.average >= 2.5 ? "gold" : "amber"}>{ev.average.toFixed(1)} / 4</Badge>{ev.learnerAcknowledgedAt ? <Badge tone="green">Signed by learner</Badge> : <Badge tone="amber">Learner to sign</Badge>}</span>
      </summary>
      <div className="border-t border-slate-100 px-3 py-2">
        <table className="tbl text-xs">
          <thead><tr><th>Activity / criterion</th><th>Rating</th><th>Frequency</th><th>Comment</th></tr></thead>
          <tbody>
            {ratings.map((r, i) => (
              <tr key={i}><td>{r.item}</td><td className="whitespace-nowrap"><b>{r.rating}</b> {RATING_SCALE.find((x) => x.value === r.rating)?.label}</td><td>{r.frequency}</td><td>{r.comment}</td></tr>
            ))}
          </tbody>
        </table>
        {ev.summary && <p className="mt-2 text-sm"><b>Supervisor summary:</b> {ev.summary}</p>}
        {children}
      </div>
    </details>
  );
}
