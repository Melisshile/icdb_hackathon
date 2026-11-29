import type { Metadata } from "next";
import Link from "next/link";
import { verifyCode } from "@/lib/verify";
import { Logo } from "@/components/Logo";
import { fmtDate, fmtDateTime, hours } from "@/lib/format";
import { parseOutcomes } from "@/lib/templates";
import { ShieldCheck, ShieldAlert, ShieldQuestion } from "lucide-react";

export const metadata: Metadata = { title: "Verify" };
export const dynamic = "force-dynamic";

export default async function Verify({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = await verifyCode(decodeURIComponent(code));
  return (
    <div className="min-h-dvh bg-slate-100">
      <header className="bg-navy-900 px-4 py-3"><div className="mx-auto max-w-xl"><Link href="/"><Logo /></Link></div></header>
      <main className="mx-auto max-w-xl px-4 py-6">
        <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Public verification - {decodeURIComponent(code).toUpperCase()}</p>
        {r.kind === "none" && (
          <div className="card p-6 text-center"><ShieldQuestion className="mx-auto text-slate-400" size={44} /><h1 className="mt-2 text-xl font-bold text-navy-900">Code not found</h1><p className="mt-1 text-sm text-slate-600">Check the code on the document (SO-XXXX-XXXX-XXXX or POE-...).</p></div>
        )}
        {r.kind === "signoff" && (
          <div className={`card border-2 p-6 ${r.intact ? "border-emerald-400" : "border-red-400"}`}>
            <div className="flex items-center gap-3">{r.intact ? <ShieldCheck className="text-emerald-600" size={44} /> : <ShieldAlert className="text-red-600" size={44} />}<div><h1 className="text-xl font-bold text-navy-900">{r.intact ? "Genuine mentor sign-off" : "Record has been changed"}</h1><p className="text-sm text-slate-600">{r.intact ? "The entry, its evidence and the decision match the digital seal." : "The entry no longer matches the seal created when it was signed."}</p></div></div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-slate-500 uppercase">Learner</dt><dd className="font-semibold">{r.so.entry.learner.firstName ?? r.so.entry.learner.name.split(" ")[0]} {(r.so.entry.learner.surname ?? "").slice(0, 1)}. ({r.so.entry.learner.learnerNumber})</dd></div>
              <div><dt className="text-xs text-slate-500 uppercase">Decision</dt><dd className="font-semibold">{r.so.decision}</dd></div>
              <div><dt className="text-xs text-slate-500 uppercase">Signed by</dt><dd>{r.so.mentor.name} {r.so.mentor.title}</dd></div>
              <div><dt className="text-xs text-slate-500 uppercase">Signed at</dt><dd>{fmtDateTime(r.so.createdAt)}</dd></div>
              <div className="col-span-2"><dt className="text-xs text-slate-500 uppercase">Work</dt><dd>{fmtDate(r.so.entry.date)} - {hours(r.so.entry.hours)} - {r.so.entry.activity}</dd></div>
              <div className="col-span-2"><dt className="text-xs text-slate-500 uppercase">Outcome</dt><dd>{r.so.entry.outcomeCode} {parseOutcomes(r.so.entry.template.outcomes).find((o) => o.code === r.so.entry.outcomeCode)?.title} ({r.so.entry.template.name})</dd></div>
              <div className="col-span-2"><dt className="text-xs text-slate-500 uppercase">Evidence files</dt><dd>{r.so.entry.evidence.length}</dd></div>
              <div className="col-span-2"><dt className="text-xs text-slate-500 uppercase">SHA-256 seal</dt><dd className="font-mono text-[11px] break-all">{r.so.digest}</dd></div>
            </dl>
          </div>
        )}
        {r.kind === "poe" && (
          <div className="card border-2 border-emerald-400 p-6">
            <div className="flex items-center gap-3"><ShieldCheck className="text-emerald-600" size={44} /><div><h1 className="text-xl font-bold text-navy-900">Genuine Portfolio of Evidence</h1><p className="text-sm text-slate-600">Issued by the cidb Learner Management System.</p></div></div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-slate-500 uppercase">Learner</dt><dd className="font-semibold">{r.poe.learner.name} ({r.poe.learner.learnerNumber})</dd></div>
              <div><dt className="text-xs text-slate-500 uppercase">Logbook</dt><dd>{r.poe.learner.template?.name}</dd></div>
              <div><dt className="text-xs text-slate-500 uppercase">Verified entries</dt><dd>{r.poe.entryCount}</dd></div>
              <div><dt className="text-xs text-slate-500 uppercase">Verified hours</dt><dd>{hours(r.poe.hours)}</dd></div>
              <div><dt className="text-xs text-slate-500 uppercase">Issued</dt><dd>{fmtDateTime(r.poe.createdAt)} ({r.poe.format.toUpperCase()})</dd></div>
              <div className="col-span-2"><dt className="text-xs text-slate-500 uppercase">SHA-256 of file</dt><dd className="font-mono text-[11px] break-all">{r.poe.sha256}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-slate-500">Compare the SHA-256 above with the file you received to confirm it was not altered.</p>
          </div>
        )}
        <p className="mt-4 text-center text-xs text-slate-500">cidb LMS by Team MHILE, Tshwane University of Technology. This is not an official cidb production system.</p>
      </main>
    </div>
  );
}
