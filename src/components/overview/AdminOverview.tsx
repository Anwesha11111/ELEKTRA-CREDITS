"use client";

import React from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import {
  computeAdminAwardSummary,
  computeInactiveMembers,
  isCoreTeam,
} from "@/lib/insights";
import { hasPermission, getRoleLabel } from "@/lib/rbac";
import { getInitials } from "@/lib/utils";
import { useElektraStore } from "@/store/useElektraStore";
import { ElektraEmblem } from "@/components/ui/ElektraEmblem";

export function AdminOverview() {
  const {
    members,
    transactions,
    settings,
    currentMemberId,
    permissionOverrides,
  } = useElektraStore();

  const currentMember = members.find((m) => m.id === currentMemberId) ?? null;
  const canAward = hasPermission(currentMember, "credits.award", permissionOverrides);

  const activeCount = members.filter((m) => m.status === "active").length;
  const coreTeamCount = members.filter(isCoreTeam).length;
  const adminSummaries = computeAdminAwardSummary(members, transactions);
  const inactiveMembers = computeInactiveMembers(
    members,
    new Date(),
    settings.inactivityDaysThreshold
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-[20px] pt-2 pb-4">
        <ElektraEmblem
          width={300}
          className="pointer-events-none absolute -top-10 right-0 opacity-50"
        />
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-[34px] leading-tight tracking-[-0.02em] text-ek-text">
              Overview
            </h1>
            <p className="mt-1 text-sm text-ek-muted">
              Who awarded what, to whom, and who needs a check-in.
            </p>
          </div>
          {canAward && (
            <Link
              href="/credits?tab=award"
              className="ek-btn inline-flex items-center justify-center px-5 py-2.5 text-sm"
            >
              Award credits
            </Link>
          )}
        </div>
      </div>

      {/* Two KPI cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="glass-strong p-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-ek-muted">
              Total members
            </p>
            <p className="mt-2 font-display text-5xl tabular-nums text-ek-text">
              {members.length}
            </p>
          </div>
          <span className="ek-pill text-ek-lime">{activeCount} active</span>
        </div>

        <div className="glass p-6">
          <p className="text-xs font-medium uppercase tracking-wider text-ek-muted">
            Core team
          </p>
          <p className="mt-2 font-display text-5xl tabular-nums text-ek-lime">
            {coreTeamCount}
          </p>
          <p className="mt-2 text-xs text-ek-dim">
            Founders, Club Heads and Core Team
          </p>
        </div>
      </div>

      {/* Points awarded by admin */}
      <section className="glass p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg text-ek-text">
            Points awarded by admin
          </h2>
          <p className="text-xs text-ek-dim mt-0.5">Approved awards only</p>
        </div>

        {adminSummaries.length === 0 ? (
          <p className="py-6 text-center text-sm text-ek-dim">
            No approved awards yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {adminSummaries.map((entry) => (
              <details
                key={entry.admin.id}
                className="group rounded-2xl border border-ek-line bg-white/[0.03] transition open:border-ek-violet-light/35 open:bg-white/[0.06]"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ek-violet/25 border border-ek-violet-light/35 text-xs font-semibold text-ek-violet-light">
                      {getInitials(entry.admin.full_name)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ek-text">
                        {entry.admin.full_name}
                      </p>
                      <p className="text-xs text-ek-dim">
                        {getRoleLabel(entry.admin.role_slug)} · {entry.txCount}{" "}
                        {entry.txCount === 1 ? "award" : "awards"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="font-display text-lg tabular-nums text-ek-violet-light">
                      {entry.totalAwarded} SC
                    </span>
                    <ChevronDown className="h-4 w-4 text-ek-muted transition-transform duration-150 group-open:rotate-180" />
                  </div>
                </summary>

                <div className="border-t border-white/10 px-4 py-3 space-y-2">
                  {entry.recipients.slice(0, 10).map((rec) => (
                    <div
                      key={rec.member.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-3 text-xs py-1"
                    >
                      <span className="truncate text-ek-text font-medium">
                        {rec.member.full_name}
                      </span>
                      <span className="font-mono text-ek-dim">
                        {rec.member.member_code}
                      </span>
                      <span className="text-ek-muted tabular-nums">
                        {rec.count} {rec.count === 1 ? "award" : "awards"}
                      </span>
                      <span className="font-mono font-semibold text-ek-lime tabular-nums">
                        +{rec.total} SC
                      </span>
                    </div>
                  ))}
                  {entry.recipients.length > 10 && (
                    <p className="text-xs text-ek-dim pt-1">
                      and {entry.recipients.length - 10} more
                    </p>
                  )}
                </div>
              </details>
            ))}
          </div>
        )}
      </section>

      {/* Member inactivity */}
      <section className="glass p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg text-ek-text">
              Member inactivity
            </h2>
            <p className="text-xs text-ek-dim mt-0.5">
              Advisory only, for coordinator outreach. Never auto-penalised.
            </p>
          </div>
        </div>

        {inactiveMembers.length === 0 ? (
          <div className="rounded-xl border border-ek-line bg-white/[0.03] px-4 py-3 text-xs text-ek-muted">
            All active members have activity within{" "}
            {settings.inactivityDaysThreshold} days
          </div>
        ) : (
          <details className="group rounded-2xl border border-ek-line bg-white/[0.03] transition open:border-ek-violet-light/35 open:bg-white/[0.06]">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
              <span className="ek-pill text-ek-amber">
                {inactiveMembers.length} idle for{" "}
                {settings.inactivityDaysThreshold}+ days
              </span>
              <ChevronDown className="h-4 w-4 text-ek-muted transition-transform duration-150 group-open:rotate-180" />
            </summary>
            <div className="border-t border-white/10 px-4 py-3 space-y-2">
              {inactiveMembers.map(({ member, idleDays }) => (
                <div
                  key={member.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 text-xs py-1"
                >
                  <span className="truncate font-medium text-ek-text">
                    {member.full_name}
                  </span>
                  <span className="font-mono text-ek-dim">
                    {member.member_code}
                  </span>
                  <span className="font-mono text-ek-amber tabular-nums">
                    {idleDays} days idle
                  </span>
                </div>
              ))}
            </div>
          </details>
        )}
      </section>
    </div>
  );
}
