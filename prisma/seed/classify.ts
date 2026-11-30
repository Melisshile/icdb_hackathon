/** Classifies a user before a hosted reseed. Pure, so it is unit-tested in src/lib/rules.test.ts. */
export type U = { id: string; email: string | null; phone: string | null; name: string; demoPersona: boolean; learnerNumber: string | null; role: string };

export function classify(u: U): "sample" | "erased" | "real" {
  if (u.demoPersona) return "sample";
  if (u.id.startsWith("u-")) return "sample"; // ids used by prisma/seed/demo.ts
  if (u.email && /\.demo$/i.test(u.email)) return "sample";
  if (u.phone && /^\+27(7100000|8200001)\d{2}$/.test(u.phone)) return "sample"; // seed phone ranges
  if (!u.email && !u.phone && u.name === "Erased learner") return "erased";
  return "real";
}
