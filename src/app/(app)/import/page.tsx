import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, PageHeader } from "@/components/ui";
import { ImportForm } from "@/components/ImportForm";
import { DISCIPLINES, LEVELS, LEARNER_TYPES, LEARNER_TYPE_LABEL } from "@/lib/constants";
import { PERSON_UPLOAD_COLUMNS } from "@/lib/cidb-person-template";
import { fmtDateTime } from "@/lib/format";
import { FileDown } from "lucide-react";

export default async function ImportPage() {
  const u = await requireUser(["ADMIN", "CONTRACTOR", "MENTOR"]);
  const batches = await prisma.importBatch.findMany({ where: u.role === "ADMIN" ? {} : { uploadedById: u.id }, orderBy: { createdAt: "desc" }, take: 10, include: { uploadedBy: { select: { name: true } } } });
  return (
    <div className="space-y-4">
      <PageHeader title="Bulk upload learners" subtitle="REG-6: register a whole site or class at once with the official cidb PersonUpload template." />
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <ImportForm disciplines={[...DISCIPLINES]} levels={[...LEVELS]} types={LEARNER_TYPES.map((t) => ({ v: t, l: LEARNER_TYPE_LABEL[t] }))} />
        <Card title="Template">
          <p className="text-sm text-slate-600">Use <b>PersonUpload_TemplateV1.xlsx</b> exactly as issued by cidb ({PERSON_UPLOAD_COLUMNS.length} columns, dropdown lists included). CSV with the same headers also works.</p>
          <div className="mt-3 flex flex-col gap-2">
            <a className="btn-primary" href="/api/import/template"><FileDown size={16} /> Template with 2 sample rows</a>
            <a className="btn-outline" href="/cidb-forms/PersonUpload_TemplateV1.xlsx" download>Official blank template</a>
          </div>
          <details className="mt-3 text-xs text-slate-600"><summary className="cursor-pointer font-semibold">Column mapping</summary><ul className="mt-1 list-disc pl-4">{PERSON_UPLOAD_COLUMNS.map((c) => <li key={c.key}><b>{c.key}</b> - {c.label}</li>)}</ul></details>
          <p className="mt-2 text-xs text-slate-500">ID numbers are checked (Luhn + date) then stored only as a hash and masked copy. Duplicates are skipped - a person is counted once.</p>
        </Card>
      </div>
      <Card title="Recent uploads">
        {batches.length === 0 ? <p className="text-sm text-slate-500">None yet.</p> : (
          <table className="tbl"><thead><tr><th>When</th><th>File</th><th>By</th><th>Rows</th><th>Created</th><th>Skipped</th></tr></thead>
            <tbody>{batches.map((b) => <tr key={b.id}><td>{fmtDateTime(b.createdAt)}</td><td>{b.fileName}</td><td>{b.uploadedBy.name}</td><td>{b.rows}</td><td>{b.created}</td><td>{b.skipped}</td></tr>)}</tbody></table>
        )}
      </Card>
    </div>
  );
}
