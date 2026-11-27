import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { RegisterWizard } from "@/components/RegisterWizard";
import { DISCIPLINES, LEVELS, PROVINCES } from "@/lib/constants";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Register" };
export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const user = await getSessionUser();
  const assisted = !!user && ["MENTOR", "CONTRACTOR", "ADMIN"].includes(user.role);
  const partners = await prisma.partner.findMany({ where: { type: { not: "CIDB" } }, orderBy: { type: "asc" } });
  const institutions = partners.filter((p) => p.type === "UNIVERSITY" || p.type === "TVET").map((p) => ({ id: p.id, name: p.name }));
  return (
    <div className="min-h-dvh bg-slate-100">
      <header className="bg-navy-900 px-4 py-3">
        <div className="mx-auto flex max-w-xl items-center justify-between">
          <Link href={assisted ? "/" : "/"}><Logo /></Link>
          {assisted && <Link href="/" className="text-sm font-semibold text-gold-400">Back to app</Link>}
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 py-5">
        <RegisterWizard
          assisted={assisted}
          actorName={user?.name ?? null}
          partners={partners.map((p) => ({ id: p.id, name: p.name, type: p.type, sharedData: p.sharedData, code: p.code }))}
          institutions={institutions}
          disciplines={[...DISCIPLINES]}
          levels={[...LEVELS]}
          provinces={[...PROVINCES]}
        />
      </main>
    </div>
  );
}
