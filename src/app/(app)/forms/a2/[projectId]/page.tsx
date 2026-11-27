import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { loadProjectForCompliance, evaluateProject } from "@/lib/compliance";
import { PageHeader } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";
import { A2_DESIGNATIONS, A2_METHOD_ROWS, ORG_SIZES } from "@/lib/cidb-official";
import { fmtDate, rand, pct } from "@/lib/format";
import { NOTIONAL_COST } from "@/lib/constants";

export default async function FormA2({ params }: { params: Promise<{ projectId: string }> }) {
  const u = await requireUser(["ADMIN", "CONTRACTOR"]);
  const { projectId } = await params;
  const p = await loadProjectForCompliance(projectId);
  if (!p || (u.role === "CONTRACTOR" && p.contractorId !== u.contractorId)) notFound();
  const { csdg } = evaluateProject(p);
  const c = p.contractor;
  const a2 = p.reports.find((r) => r.form === "A2");
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader back={`/projects/${p.id}`} title="Form A2 - Baseline Training Plan" subtitle="Pre-filled from the LMS. Print or save as PDF for the Employer's Representative." actions={<PrintButton />} />
      <article className="card space-y-5 p-6 text-sm print:border-0 print:shadow-none">
        <header className="border-b-4 border-gold-500 pb-3">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Construction Industry Development Board - BUILD Programme</p>
          <h1 className="text-xl font-bold text-navy-900">FORM A2: BASELINE TRAINING PLAN</h1>
          <p className="text-xs text-slate-500">Standard for Developing Skills through Infrastructure Contracts (GG 54575) - to be submitted within 30 days of contract award. {a2 ? `Recorded as submitted ${fmtDate(a2.createdAt)}.` : "Not yet submitted."}</p>
        </header>
        <section>
          <h2 className="mb-2 bg-navy-900 px-2 py-1 text-xs font-bold text-white uppercase">Section A: Contractor details</h2>
          <table className="tbl"><tbody>
            <tr><th className="w-1/3">Name of contractor</th><td>{c.name}</td></tr>
            <tr><th>cidb CRS number / grade</th><td>{c.crsNumber} ({c.cidbGrade})</td></tr>
            <tr><th>Contact person / designation</th><td>{c.contactName} - {c.contactDesignation}</td></tr>
            <tr><th>Email</th><td>{c.contactEmail}</td></tr>
            <tr><th>Size of organisation</th><td>{Object.entries(ORG_SIZES).map(([k, v]) => <span key={k} className="mr-3 whitespace-nowrap">{c.orgSize === k ? "\u2612" : "\u2610"} {v}</span>)}</td></tr>
          </tbody></table>
        </section>
        <section>
          <h2 className="mb-2 bg-navy-900 px-2 py-1 text-xs font-bold text-white uppercase">Section B: Contract details</h2>
          <table className="tbl"><tbody>
            <tr><th className="w-1/3">Client / Employer</th><td>{p.client}</td></tr>
            <tr><th>Contract (tender) number</th><td>{p.contractNumber}</td></tr>
            <tr><th>Project name and description</th><td>{p.name}{p.description ? ` - ${p.description}` : ""}</td></tr>
            <tr><th>SIP number (if applicable)</th><td>{p.sipNumber ?? "N/A"}{p.sipProjectCode ? ` / ${p.sipProjectCode}` : ""}</td></tr>
            <tr><th>Location</th><td>{p.municipality}, {p.province}</td></tr>
            <tr><th>Class of works designation</th><td>{A2_DESIGNATIONS.map((d) => <span key={d.code} className="mr-3 whitespace-nowrap">{p.classOfWorks === d.code ? "\u2612" : "\u2610"} {d.label} ({d.code})</span>)}{p.classOfWorks === "PS" && <span>{"\u2612"} Professional Services (PS)</span>}</td></tr>
            <tr><th>Contract value (St, excl. VAT)</th><td>{rand(p.contractValue)}</td></tr>
            <tr><th>Award date / start / duration</th><td>{fmtDate(p.awardDate)} / {fmtDate(p.startDate)} / {p.durationMonths} months</td></tr>
            <tr><th>Contract Skills Development Goal</th><td className="font-bold">{rand(csdg.target)} <span className="font-normal text-slate-500">(CSDG = St x Pf = {rand(p.contractValue)} x {pct(csdg.pf, 2)})</span></td></tr>
          </tbody></table>
        </section>
        <section>
          <h2 className="mb-2 bg-navy-900 px-2 py-1 text-xs font-bold text-white uppercase">Section C: Training plan per method</h2>
          <table className="tbl"><thead><tr><th>Method</th><th>No. of learners</th><th>Area of specialisation / occupation / trade</th><th>Notional cost / month</th><th>Planned value</th></tr></thead>
            <tbody>{A2_METHOD_ROWS.map((m) => {
              const pls = p.placements.filter((x) => x.method === m.method);
              const trades = [...new Set(pls.map((x) => x.trade))].join(", ");
              const cats = [...new Set(pls.map((x) => x.category))].map((k) => NOTIONAL_COST[k]);
              return <tr key={m.method}><td>{m.label}</td><td>{pls.length}</td><td>{trades || "-"}</td><td>{cats.map((cc) => cc && `${rand(cc.unemployed)}`).join(" / ") || "-"}</td><td>{rand(csdg.byMethod[m.method]?.planned ?? 0)}</td></tr>;
            })}
              <tr><th colSpan={4} className="text-right">Total planned (should be at least the CSDG)</th><th>{rand(csdg.plannedTotal)} ({pct(csdg.plannedCoverage)})</th></tr>
            </tbody></table>
        </section>
        <section className="grid grid-cols-2 gap-6 pt-6">
          <div><div className="h-10 border-b border-slate-400" /><p className="mt-1 text-xs">Contractor representative: {c.contactName}</p></div>
          <div><div className="h-10 border-b border-slate-400" /><p className="mt-1 text-xs">Employer&apos;s Representative</p></div>
        </section>
      </article>
    </div>
  );
}
