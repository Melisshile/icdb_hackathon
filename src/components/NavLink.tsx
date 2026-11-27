"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, BookOpen, Briefcase, ShieldCheck, User, ClipboardCheck, Users, UserPlus, Upload, HardHat, GraduationCap, Network, ChartColumn, ScrollText, FileText } from "lucide-react";

const ICONS = { House, BookOpen, Briefcase, ShieldCheck, User, ClipboardCheck, Users, UserPlus, Upload, HardHat, GraduationCap, Network, ChartColumn, ScrollText, FileText } as const;

function isActive(path: string, href: string) {
  const h = href.split("?")[0]!;
  if (["/home", "/mentor", "/contractor", "/partner", "/admin"].includes(h)) return path === h || (h !== "/admin" && h !== "/mentor" && h !== "/contractor" && path.startsWith(h + "/")) || (h === "/mentor" && path.startsWith("/mentor/entries"));
  return path === h || path.startsWith(h + "/");
}

export function SideLink({ href, label, icon }: { href: string; label: string; icon: string }) {
  const path = usePathname();
  const Icon = ICONS[icon as keyof typeof ICONS] ?? House;
  const active = isActive(path, href);
  return (
    <Link href={href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-gold-500 text-navy-950" : "text-slate-200 hover:bg-navy-800 hover:text-white"}`} aria-current={active ? "page" : undefined}>
      <Icon size={18} aria-hidden />
      {label}
    </Link>
  );
}

export function BottomLink({ href, label, icon }: { href: string; label: string; icon: string }) {
  const path = usePathname();
  const Icon = ICONS[icon as keyof typeof ICONS] ?? House;
  const active = isActive(path, href);
  return (
    <Link href={href} className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${active ? "text-navy-900" : "text-slate-500"}`} aria-current={active ? "page" : undefined}>
      <span className={`flex h-8 w-12 items-center justify-center rounded-full ${active ? "bg-gold-500" : ""}`}>
        <Icon size={20} aria-hidden />
      </span>
      <span className="truncate">{label}</span>
    </Link>
  );
}
