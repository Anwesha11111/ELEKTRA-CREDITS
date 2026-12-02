import { Member, PermissionCode, Role, RoleSlug } from "@/types/elektra";

export const ROLES: Role[] = [
  {
    id: "role-1",
    slug: "founder",
    name: "Founders (Super Admin)",
    level: 1,
    description: "Complete ownership, permission overrides, audit logs, and club settings.",
  },
  {
    id: "role-2",
    slug: "club_head",
    name: "Club Head (Admin)",
    level: 2,
    description: "Manages club members, projects, announcements, and authorised credits.",
  },
  {
    id: "role-3",
    slug: "core_team",
    name: "Core Team (Team Admin)",
    level: 3,
    description: "Manages assigned verticals, assigns tasks, reviews submissions, awards credits.",
  },
  {
    id: "role-4",
    slug: "jr_core",
    name: "Jr. Core (Coordinator)",
    level: 4,
    description: "Coordinates assigned members, monitors tasks, submits credit recommendations.",
  },
  {
    id: "role-5",
    slug: "member",
    name: "Member (Standard User)",
    level: 5,
    description: "Personal dashboard, task evidence submissions, ledger & leaderboards.",
  },
];

export const PERMISSION_CATALOG: {
  code: PermissionCode;
  name: string;
  module: string;
  description: string;
}[] = [
  { code: "members.manage", name: "Manage Members", module: "Members", description: "Add, edit, CSV-import, and deactivate members" },
  { code: "members.view_sensitive", name: "View Sensitive PII", module: "Members", description: "View USN, phone numbers, and private metadata" },
  { code: "credits.award", name: "Award Skill Credits", module: "Credits", description: "Issue Skill Credit awards to other members" },
  { code: "credits.adjust", name: "Adjust / Deduct Credits", module: "Credits", description: "Append negative adjustment records & resolve disputes" },
  { code: "credits.approve", name: "Approve Pending Credits", module: "Credits", description: "Approve or reject high-value pending credits" },
  { code: "credits.view_all", name: "View Full Ledger", module: "Credits", description: "Inspect club-wide credit transaction history" },
  { code: "tasks.manage", name: "Manage Tasks", module: "Tasks", description: "Create, assign, and cancel tasks" },
  { code: "tasks.review", name: "Review Submissions", module: "Tasks", description: "Approve or request revisions on task evidence" },
  { code: "projects.manage", name: "Manage Projects", module: "Projects", description: "Create and update multi-vertical projects" },
  { code: "verticals.manage", name: "Manage Verticals", module: "Club Org", description: "Edit verticals, leads, and club structure" },
  { code: "announcements.manage", name: "Manage Announcements", module: "Comms", description: "Publish and target club-wide notices" },
  { code: "achievements.award", name: "Award Badges", module: "Recognition", description: "Grant special founder/recognition badges" },
  { code: "reports.export", name: "Export Reports", module: "Analytics", description: "Export CSV, XLSX, and PDF reports" },
  { code: "audit.view", name: "View Audit Logs", module: "Governance", description: "Inspect immutable administrative audit logs" },
  { code: "settings.manage", name: "Manage Settings", module: "Governance", description: "Configure credit policy, inactivity threshold, & permissions" },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<RoleSlug, PermissionCode[]> = {
  founder: PERMISSION_CATALOG.map((p) => p.code),
  club_head: [
    "members.manage",
    "members.view_sensitive",
    "credits.award",
    "credits.adjust",
    "credits.approve",
    "credits.view_all",
    "tasks.manage",
    "tasks.review",
    "projects.manage",
    "verticals.manage",
    "announcements.manage",
    "achievements.award",
    "reports.export",
  ],
  core_team: [
    "credits.award",
    "credits.view_all",
    "tasks.manage",
    "tasks.review",
    "projects.manage",
    "announcements.manage",
  ],
  jr_core: ["tasks.review", "credits.view_all"],
  member: [],
};

export function hasPermission(
  member: Member | null | undefined,
  perm: PermissionCode,
  overrides: Record<string, Partial<Record<PermissionCode, boolean>>> = {}
): boolean {
  if (!member || member.status !== "active") return false;
  if (member.role_level === 1) return true;

  const memberOverrides = overrides[member.id];
  if (memberOverrides && typeof memberOverrides[perm] === "boolean") {
    return memberOverrides[perm] as boolean;
  }

  return DEFAULT_ROLE_PERMISSIONS[member.role_slug]?.includes(perm) ?? false;
}

export function isAdminRole(member: Member | null | undefined): boolean {
  if (!member) return false;
  return member.role_level <= 4;
}

export function getRoleLabel(slug: RoleSlug): string {
  return ROLES.find((r) => r.slug === slug)?.name ?? slug;
}
