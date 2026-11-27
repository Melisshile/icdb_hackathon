import type { Role } from "./constants";

export type NavItem = { href: string; label: string; icon: string; mobile?: boolean };

export const NAV: Record<Role, NavItem[]> = {
  LEARNER: [
    { href: "/home", label: "Home", icon: "House", mobile: true },
    { href: "/logbook", label: "Logbook", icon: "BookOpen", mobile: true },
    { href: "/jobs", label: "Jobs", icon: "Briefcase", mobile: true },
    { href: "/consent", label: "Sharing", icon: "ShieldCheck", mobile: true },
    { href: "/me", label: "Me & PoE", icon: "User", mobile: true },
  ],
  MENTOR: [
    { href: "/mentor", label: "Sign-offs", icon: "ClipboardCheck", mobile: true },
    { href: "/mentor/learners", label: "My learners", icon: "Users", mobile: true },
    { href: "/register?assisted=1", label: "Register learner", icon: "UserPlus", mobile: true },
    { href: "/import", label: "Bulk upload", icon: "Upload" },
  ],
  CONTRACTOR: [
    { href: "/contractor", label: "BUILD compliance", icon: "HardHat", mobile: true },
    { href: "/contractor/vacancies", label: "Vacancies", icon: "Briefcase", mobile: true },
    { href: "/contractor/learners", label: "Learners", icon: "Users", mobile: true },
    { href: "/import", label: "Bulk upload", icon: "Upload", mobile: true },
  ],
  PARTNER: [
    { href: "/partner", label: "Consented learners", icon: "GraduationCap", mobile: true },
    { href: "/docs/api", label: "API & integration", icon: "Network", mobile: true },
  ],
  ADMIN: [
    { href: "/admin", label: "Overview", icon: "ChartColumn", mobile: true },
    { href: "/admin/build", label: "BUILD compliance", icon: "HardHat", mobile: true },
    { href: "/admin/learners", label: "Learners", icon: "Users", mobile: true },
    { href: "/admin/integration", label: "CBE BNL integration", icon: "Network", mobile: true },
    { href: "/admin/audit", label: "Audit trail", icon: "ScrollText", mobile: true },
    { href: "/import", label: "Bulk upload", icon: "Upload" },
    { href: "/docs/api", label: "API docs", icon: "FileText" },
  ],
};
