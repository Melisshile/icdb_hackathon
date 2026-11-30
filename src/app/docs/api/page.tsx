import type { Metadata } from "next";
import Link from "next/link";
import { openapi } from "@/lib/openapi";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "API documentation" };

type Op = { tags?: readonly string[]; summary?: string; security?: readonly unknown[] };
const METHOD_STYLE: Record<string, string> = { get: "bg-sky-100 text-sky-800", post: "bg-emerald-100 text-emerald-800", patch: "bg-amber-100 text-amber-800", delete: "bg-red-100 text-red-800", put: "bg-violet-100 text-violet-800" };

export default function ApiDocs() {
  const paths = openapi.paths as unknown as Record<string, Record<string, Op>>;
  const ops = Object.entries(paths).flatMap(([path, m]) => Object.entries(m).map(([method, op]) => ({ path, method, op })));
  return (
    <div className="min-h-dvh bg-slate-100">
      <header className="bg-navy-900 px-4 py-3"><div className="mx-auto flex max-w-5xl items-center justify-between"><Link href="/"><Logo /></Link><a href="/api/openapi" className="text-sm font-semibold text-gold-400">openapi.json</a></div></header>
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{openapi.info.title}</h1>
          <p className="text-sm text-slate-600">{openapi.info.description}</p>
        </div>
        <div className="card p-4 text-sm">
          <h2 className="font-bold text-navy-900">Try the mock CBE BNL (INT-1)</h2>
          <pre tabIndex={0} aria-label="Example request" className="mt-2 overflow-x-auto rounded-lg bg-navy-950 p-3 text-xs text-emerald-200">{`curl -H "x-api-key: demo-bnl-key" http://localhost:3000/api/mock/bnl/v1/learners
curl -H "x-api-key: demo-bnl-key" http://localhost:3000/api/mock/bnl/v1/learners/<learnerNumber>
curl http://localhost:3000/api/health`}</pre>
          <p className="mt-2 text-xs text-slate-500">Set BNL_API_URL in .env to point the LMS at the real cidb-supplied mock; the payload schema stays the same.</p>
        </div>
        {openapi.tags.map((t) => {
          const list = ops.filter((o) => o.op.tags?.includes(t.name));
          if (!list.length) return null;
          return (
            <section key={t.name} className="card p-4">
              <h2 className="font-bold text-navy-900">{t.name} <span className="text-xs font-normal text-slate-500">{t.description}</span></h2>
              <ul className="mt-2 divide-y divide-slate-100">
                {list.map((o) => (
                  <li key={o.method + o.path} className="flex flex-wrap items-start gap-2 py-2 text-sm">
                    <span className={`w-16 shrink-0 rounded px-1.5 py-0.5 text-center font-mono text-xs font-bold uppercase ${METHOD_STYLE[o.method] ?? ""}`}>{o.method}</span>
                    <code className="font-mono text-xs font-semibold text-navy-900">{o.path}</code>
                    <span className="min-w-0 flex-1 text-slate-600">{o.op.summary}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </main>
    </div>
  );
}
