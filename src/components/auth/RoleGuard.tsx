"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useElektraStore } from "@/store/useElektraStore";
import { PermissionCode } from "@/types/elektra";
import { hasPermission } from "@/lib/rbac";

export function RoleGuard({
  maxRoleLevel = 3,
  requiredPermission,
  children,
}: {
  maxRoleLevel?: 1 | 2 | 3 | 4;
  requiredPermission?: PermissionCode;
  children: React.ReactNode;
}) {
  const { currentMemberId, members, permissionOverrides } = useElektraStore();
  const currentMember = members.find((m) => m.id === currentMemberId) ?? null;

  const allowedByLevel = currentMember ? currentMember.role_level <= maxRoleLevel : false;
  const allowedByPerm = requiredPermission
    ? hasPermission(currentMember, requiredPermission, permissionOverrides)
    : false;

  if (!allowedByLevel && !allowedByPerm) {
    return (
      <div className="mx-auto max-w-md py-16 text-center space-y-4">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-red-500/25 bg-red-500/10 text-red-400">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-medium text-white">Access restricted</h1>
          <p className="text-xs text-ek-muted">
            This page is reserved for Team Elektra administrators. Standard members can view their
            activity points, assigned tasks, leaderboards, and profile.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex rounded-md bg-white px-4 py-2 text-xs font-medium text-black hover:bg-zinc-200 transition"
        >
          Back to Member Overview
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
