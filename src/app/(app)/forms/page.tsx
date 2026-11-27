import { requireUser } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import { FileDown } from "lucide-react";

const FORMS = [
  { file: "Form-A2-Baseline-Training-Plan-V3-2026.docx", title: "Form A2 Baseline Training Plan (Construction Works) V3 2026", note: "Submit within 30 days of award. Printable pre-filled version on each project page." },
  { file: "Form-A2-Baseline-Training-Plan-PSP-2026-V5.docx", title: "Form A2 Baseline Training Plan (Professional Services) V5 2026", note: "For PS contracts (Pf 2% of professional fees)." },
  { file: "Form-A3-Interim-Compliance-Training-Report.xlsx", title: "Form A3 Interim Compliance Training Report", note: "At intervals not exceeding 3 months. Generated .xlsx on each project page." },
  { file: "Form-A4-Supervisor-Agreement.docx", title: "Form A4 Supervisor Agreement", note: "E-signed by learner and supervisor in the LMS." },
  { file: "Form-A5-Final-Training-Report.xlsx", title: "Form A5 Final Training Report", note: "Within 30 days of completion." },
  { file: "Learner-Logbook-Building.docx", title: "cidb Learner Site Logbook (Building)", note: "Digitised as the site-supervisor rubric (sections SR, S1-S5)." },
  { file: "PersonUpload_TemplateV1.xlsx", title: "cidb PersonUpload template V1", note: "Bulk import learners via Bulk upload." },
];

export default async function Forms() {
  await requireUser();
  return (
    <div>
      <PageHeader title="Official cidb forms" subtitle="Blank templates from the cidb briefing pack. The LMS fills the same fields digitally." />
      <ul className="grid gap-3 sm:grid-cols-2">
        {FORMS.map((f) => (
          <li key={f.file}>
            <Card>
              <h2 className="font-bold text-navy-900">{f.title}</h2>
              <p className="mt-1 text-sm text-slate-600">{f.note}</p>
              <a className="btn-outline mt-3" href={`/cidb-forms/${f.file}`} download><FileDown size={16} /> Download blank</a>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
