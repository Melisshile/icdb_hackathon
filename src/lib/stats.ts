import { prisma } from "./db";
import { progressFrom } from "./progress";

export type Filters = { province?: string; gender?: string; learnerType?: string; discipline?: string; urbanRural?: string };

export function parseFilters(sp: URLSearchParams | Record<string, string | string[] | undefined>): Filters {
  const get = (k: string) => {
    const v = sp instanceof URLSearchParams ? sp.get(k) : sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s && s !== "all" ? s : undefined;
  };
  return { province: get("province"), gender: get("gender"), learnerType: get("learnerType"), discipline: get("discipline"), urbanRural: get("urbanRural") };
}

/** DASH-1 / DASH-3: registrations, completions, placements - filterable by geography and demographics. */
export async function learnerStats(f: Filters, restrictTo: string[] | "ALL" = "ALL") {
  const learners = await prisma.user.findMany({
    where: {
      role: "LEARNER",
      ...(restrictTo === "ALL" ? {} : { id: { in: restrictTo } }),
      ...(f.province ? { province: f.province } : {}),
      ...(f.gender ? { gender: f.gender } : {}),
      ...(f.learnerType ? { learnerType: f.learnerType } : {}),
      ...(f.discipline ? { discipline: f.discipline } : {}),
      ...(f.urbanRural ? { urbanRural: f.urbanRural } : {}),
    },
    include: { template: true, placements: { include: { project: true } }, entries: { include: { evidence: { select: { id: true } } } } },
    orderBy: { createdAt: "asc" },
  });
  const rows = learners.map((l) => ({ l, p: progressFrom(l) }));
  const by = (fn: (x: (typeof rows)[number]) => string | null | undefined) => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const k = fn(r) ?? "Not stated";
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));
  };
  // registrations per month (last 8 months)
  const months: { label: string; value: number }[] = [];
  const now = new Date();
  for (let i = 7; i >= 0; i--) {
    const s = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const e = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    months.push({ label: s.toLocaleString("en-ZA", { month: "short" }) + " " + String(s.getFullYear()).slice(2), value: rows.filter((r) => r.l.createdAt >= s && r.l.createdAt < e).length });
  }
  const placed = rows.filter((r) => r.l.placements.some((p) => p.status === "ACTIVE"));
  const completedPlacements = rows.filter((r) => r.l.placements.some((p) => p.status === "COMPLETED"));
  const verifiedHours = rows.reduce((a, r) => a + r.p.verified, 0);
  const pendingHours = rows.reduce((a, r) => a + r.p.pending, 0);
  return {
    total: rows.length,
    byType: by((r) => r.l.learnerType),
    byProvince: by((r) => r.l.province),
    byGender: by((r) => r.l.gender),
    byDiscipline: by((r) => r.l.discipline),
    byUrbanRural: by((r) => r.l.urbanRural),
    byChannel: by((r) => (r.l.registeredVia === "ASSISTED" ? "Assisted / bulk" : "Self-registered")),
    months,
    placed: placed.length,
    completedPlacements: completedPlacements.length,
    completions: rows.filter((r) => r.p.completed).length,
    atRisk: rows.filter((r) => r.p.atRisk),
    verifiedHours,
    pendingHours,
    avgReadiness: rows.length ? rows.reduce((a, r) => a + r.p.poeReadiness, 0) / rows.length : 0,
    youthShare: rows.length ? rows.filter((r) => r.l.ageBand === "YOUTH").length / rows.length : 0,
    womenShare: rows.length ? rows.filter((r) => r.l.gender === "Female").length / rows.length : 0,
    rows,
  };
}
