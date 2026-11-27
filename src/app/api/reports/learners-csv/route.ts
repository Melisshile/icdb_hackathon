import { apiUser, handle } from "@/lib/auth";
import { learnerStats, parseFilters } from "@/lib/stats";
import { visibleLearnerIds } from "@/lib/access";
import { toCsv } from "@/lib/forms-xlsx";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";

/** DASH-4: learner progress CSV. Pseudonymised (learner number, no contact details) - POPIA minimisation. */
export const GET = handle(async (req: Request) => {
  const u = await apiUser(["ADMIN", "PARTNER", "CONTRACTOR", "MENTOR"]);
  const s = await learnerStats(parseFilters(new URL(req.url).searchParams), await visibleLearnerIds(u));
  const rows: (string | number | null)[][] = [["Learner number", "Type", "Discipline", "Level", "Province", "Municipality", "Urban/Rural", "Gender", "Template", "Project", "Method", "Required hours", "Verified hours", "Pending hours", "PoE readiness %", "Completed", "At risk", "Flags"]];
  for (const { l, p } of s.rows) {
    const pl = l.placements[0];
    rows.push([l.learnerNumber, l.learnerType, l.discipline, l.level, l.province, l.municipality, l.urbanRural, l.gender, l.template?.code ?? "", pl?.project.name ?? "", pl ? `M${pl.method}` : "", p.required, Math.round(p.verified), Math.round(p.pending), Math.round(p.poeReadiness * 100), p.completed ? "Yes" : "No", p.atRisk ? "Yes" : "No", p.flags.join("; ")]);
  }
  await audit(prisma, { actorId: u.id, action: "REPORT_EXPORTED", entityType: "Report", entityId: "learners-csv", detail: { rows: s.rows.length } });
  return new Response("\uFEFF" + toCsv(rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="cidb_learner_progress_${new Date().toISOString().slice(0, 10)}.csv"` } });
});
