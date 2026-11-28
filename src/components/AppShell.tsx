import Link from "next/link";
import { Bell } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { isDemoEnabled } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NAV } from "@/lib/nav";
import { ROLE_HOME, ROLE_LABEL, type Role } from "@/lib/constants";
import { demoAccounts } from "@/lib/demo";
import { initials } from "@/lib/format";
import { BottomLink, SideLink } from "./NavLink";
import { RoleSwitcher } from "./RoleSwitcher";
import { Prefs } from "./Prefs";
import { LogoutButton } from "./LogoutButton";
import { Logo } from "./Logo";
import { OfflineSync } from "./OfflineSync";

export async function AppShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const role = user.role as Role;
  const nav = NAV[role];
  const showSwitcher = isDemoEnabled() && user.demoPersona;
  const [unread, accounts] = await Promise.all([prisma.notification.count({ where: { userId: user.id, read: false } }), showSwitcher ? demoAccounts() : Promise.resolve([])]);
  const org = user.contractor?.name ?? user.partner?.name ?? (role === "ADMIN" ? "cidb" : role === "LEARNER" ? user.learnerNumber : user.title);

  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-navy-900 p-4 lg:flex">
        <Link href={ROLE_HOME[role]} className="mb-6 block">
          <Logo />
        </Link>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Main">
          {nav.map((n) => (
            <SideLink key={n.href} {...n} />
          ))}
        </nav>
        <div className="mt-4 rounded-xl bg-navy-800 p-3 text-xs text-slate-300">
          <div className="font-semibold text-white">{user.name}</div>
          <div>{ROLE_LABEL[role]}</div>
          {org && <div className="truncate text-slate-400">{org}</div>}
          <LogoutButton className="mt-2 inline-flex items-center gap-1 font-semibold text-gold-400 hover:underline" />
        </div>
        <p className="mt-3 text-[10px] leading-snug text-slate-500">
          {user.demoPersona
            ? "Sample persona for the hackathon demo. Real people register from the home page."
            : "cidb Learner Management System. Team MHILE, Tshwane University of Technology."}
        </p>
      </aside>

      {/* Top bar */}
      <header className="no-print sticky top-0 z-20 bg-navy-900 text-white shadow">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2 sm:px-5">
          <Link href={ROLE_HOME[role]} className="lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold-500 text-xs font-black text-navy-950">cidb</span>
          </Link>
          <div className="hidden min-w-0 flex-1 text-sm lg:block">
            <span className="text-slate-300">Signed in as </span>
            <span className="font-semibold">{ROLE_LABEL[role]}</span>
          </div>
          <div className="min-w-0 flex-1 lg:hidden">
            <div className="truncate text-sm font-semibold">{user.name}</div>
            <div className="truncate text-[11px] text-slate-300">{ROLE_LABEL[role]}</div>
          </div>
          {showSwitcher && (
            <div className="hidden sm:block">
              <RoleSwitcher accounts={accounts} currentId={user.id} compact />
            </div>
          )}
          <Prefs />
          <Link href="/notifications" className="relative rounded-lg bg-navy-800 p-2" aria-label={`Notifications, ${unread} unread`}>
            <Bell size={16} aria-hidden />
            {unread > 0 && <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold-500 px-1 text-[10px] font-bold text-navy-950">{unread}</span>}
          </Link>
          <span className="hidden h-8 w-8 items-center justify-center rounded-full bg-navy-700 text-xs font-bold sm:flex lg:hidden" aria-hidden>
            {initials(user.name)}
          </span>
        </div>
        {showSwitcher && (
          <div className="border-t border-navy-800 px-3 py-1.5 sm:hidden">
            <RoleSwitcher accounts={accounts} currentId={user.id} />
          </div>
        )}
      </header>

      <main id="main" className="print-full mx-auto max-w-6xl px-3 pt-4 pb-28 sm:px-5 lg:pb-10">
        {role === "LEARNER" && <OfflineSync />}
        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Main">
        {nav
          .filter((n) => n.mobile)
          .slice(0, 5)
          .map((n) => (
            <BottomLink key={n.href} {...n} />
          ))}
      </nav>
    </div>
  );
}
