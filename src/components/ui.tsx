import Link from "next/link";
import type { ReactNode } from "react";
import { ENTRY_STATUS_LABEL, type EntryStatus } from "@/lib/constants";

export function PageHeader({ title, subtitle, actions, back }: { title: string; subtitle?: ReactNode; actions?: ReactNode; back?: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {back && (
          <Link href={back} className="no-print mb-1 inline-flex items-center text-sm font-semibold text-navy-700 hover:underline">
            &larr; Back
          </Link>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-[1.7rem]">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-slate-600">{subtitle}</div>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = "", title, action, scrollLabel }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; scrollLabel?: string }) {
  // scrollLabel: the card scrolls sideways (wide table), so keyboard users must be able to focus it (WCAG 2.1.1).
  const scroll = scrollLabel ? { tabIndex: 0, role: "region", "aria-label": scrollLabel } : {};
  return (
    <section className={`card p-4 sm:p-5 ${className}`} {...scroll}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-bold tracking-wide text-slate-500 uppercase">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, tone = "navy" }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "navy" | "gold" | "green" | "red" | "amber" }) {
  const bar = { navy: "bg-navy-700", gold: "bg-gold-500", green: "bg-emerald-500", red: "bg-red-500", amber: "bg-amber-500" }[tone];
  return (
    <div className="card relative overflow-hidden p-4">
      <span className={`absolute inset-y-0 left-0 w-1.5 ${bar}`} />
      <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</div>
      <div className="mt-1 text-2xl font-bold text-navy-900">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

export function Progress({ value, tone = "green", label }: { value: number; tone?: "green" | "gold" | "navy" | "red" | "amber"; label?: string }) {
  const c = { green: "bg-emerald-500", gold: "bg-gold-500", navy: "bg-navy-700", red: "bg-red-500", amber: "bg-amber-500" }[tone];
  const v = Math.max(0, Math.min(1, value || 0));
  const pct = Math.round(v * 100);
  // Every progress bar needs an accessible name (WCAG 4.1.2). Callers pass a specific label; this is the fallback.
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-valuetext={`${pct}%`} aria-label={label ?? `Progress ${pct}%`}>
      <div className={`h-full rounded-full ${c}`} style={{ width: `${v * 100}%` }} />
    </div>
  );
}

export function Ring({ value, size = 88, label }: { value: number; size?: number; label?: string }) {
  const v = Math.max(0, Math.min(1, value || 0));
  const r = (size - 12) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label ?? "Progress"} ${Math.round(v * 100)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#e2e8f0" strokeWidth="10" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={v >= 1 ? "#059669" : "#f2a900"} strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-lg font-bold text-navy-900">{Math.round(v * 100)}%</div>
    </div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  REVISION: "bg-orange-100 text-orange-800",
  REJECTED: "bg-red-100 text-red-800",
};

export function EntryStatusBadge({ status }: { status: string }) {
  return <span className={`chip ${STATUS_STYLE[status] ?? "bg-slate-100 text-slate-700"}`}>{ENTRY_STATUS_LABEL[status as EntryStatus] ?? status}</span>;
}

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "green" | "amber" | "red" | "navy" | "gold" | "blue" }) {
  const s = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-emerald-100 text-emerald-800",
    amber: "bg-amber-100 text-amber-800",
    red: "bg-red-100 text-red-800",
    navy: "bg-navy-900 text-white",
    gold: "bg-gold-300/60 text-navy-950",
    blue: "bg-sky-100 text-sky-800",
  }[tone];
  return <span className={`chip ${s}`}>{children}</span>;
}

export function CheckIcon({ status }: { status: "ok" | "warn" | "fail" | "na" }) {
  const m = { ok: ["bg-emerald-100 text-emerald-700", "\u2713"], warn: ["bg-amber-100 text-amber-700", "!"], fail: ["bg-red-100 text-red-700", "\u2715"], na: ["bg-slate-100 text-slate-500", "-"] }[status];
  return <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${m[0]}`}>{m[1]}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border-2 border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{children}</div>;
}

export function CsdgStatus({ status }: { status: "ACHIEVED" | "ON_TRACK" | "AT_RISK" | "BEHIND" }) {
  const m = { ACHIEVED: ["green", "CSDG achieved"], ON_TRACK: ["green", "On track"], AT_RISK: ["amber", "At risk"], BEHIND: ["red", "Behind target"] } as const;
  return <Badge tone={m[status][0]}>{m[status][1]}</Badge>;
}

export function Bars({ data, max, suffix = "" }: { data: { label: string; value: number; tone?: string }[]; max?: number; suffix?: string }) {
  const m = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-2">
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-2 text-sm">
          <span className="truncate text-slate-600" title={d.label}>{d.label}</span>
          <span className="h-3 overflow-hidden rounded-full bg-slate-100">
            <span className={`block h-full rounded-full ${d.tone ?? "bg-navy-700"}`} style={{ width: `${(d.value / m) * 100}%` }} />
          </span>
          <span className="w-14 text-right font-semibold text-navy-900 tabular-nums">{d.value.toLocaleString("en-ZA")}{suffix}</span>
        </li>
      ))}
    </ul>
  );
}
