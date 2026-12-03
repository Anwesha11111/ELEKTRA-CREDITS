"use client";

import { useState } from "react";
import { Database, History, KeyRound, RefreshCw, Settings, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useElektraStore } from "@/store/useElektraStore";
import {
  DEFAULT_ROLE_PERMISSIONS,
  getRoleLabel,
  hasPermission,
  PERMISSION_CATALOG,
} from "@/lib/rbac";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/utils";
import { toast } from "sonner";

function GovernanceView() {
  const {
    supabaseStatus,
    syncFromSupabase,
    currentMemberId,
    members,
    auditLogs,
    settings,
    permissionOverrides,
    togglePermissionOverride,
    updateSettings,
    resetDemoState,
  } = useElektraStore();

  const currentMember = members.find((m) => m.id === currentMemberId) ?? null;
  const isFounder = currentMember?.role_level === 1;
  const canViewAudit = hasPermission(currentMember, "audit.view", permissionOverrides);

  const [tab, setTab] = useState<"rbac" | "audit" | "settings">("rbac");
  const adminCandidates = members.filter((m) => m.role_level >= 2 && m.role_level <= 4);
  const [selectedAdminId, setSelectedAdminId] = useState(adminCandidates[0]?.id ?? "");

  const targetAdmin = members.find((m) => m.id === selectedAdminId);
  const [inactivityDays, setInactivityDays] = useState(settings.inactivityDaysThreshold);
  const [founderApprovalThreshold, setFounderApprovalThreshold] = useState(
    settings.founderApprovalThreshold
  );
  const [tagline, setTagline] = useState(settings.tagline);
  const [founderDemoPw, setFounderDemoPw] = useState("");
  const [provisioning, setProvisioning] = useState(false);

  const handleSetFounderDemoPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (founderDemoPw.length < 6) {
      toast.error("Temporary password must be at least 6 characters.");
      return;
    }
    setProvisioning(true);
    try {
      const res = await fetch("/api/auth/provision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoPassword: founderDemoPw }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not provision accounts.");
        return;
      }
      setFounderDemoPw("");
      await syncFromSupabase();
      toast.success(
        "Demo password set for Lakhan (quantumcoder93@gmail.com) and Team Elektra Official (team.elektra@rvce.edu.in). They will be prompted to change it on first login."
      );
    } finally {
      setProvisioning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-medium tracking-[-0.02em] text-white flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-purple-400" />
            Governance, RBAC & Audit Logs
          </h1>
          <p className="text-sm text-zinc-400">
            Configure per-admin permissions, inspect immutable audit trails, and manage club settings.
          </p>
        </div>

        <StatusBadge
          label={
            isSupabaseConfigured()
              ? "Supabase PostgreSQL + RLS Active"
              : "Local Sandbox (Drop keys in .env.local for Live DB)"
          }
          tone={isSupabaseConfigured() ? "green" : "purple"}
        />
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-md border border-[#22222A] bg-[#09090B] p-1">
        {[
          { id: "rbac", label: "Per-Admin Permissions", icon: ShieldCheck },
          { id: "audit", label: `Audit Logs (${auditLogs.length})`, icon: History },
          { id: "settings", label: "Club & DB Settings", icon: Settings },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === t.id
                ? "bg-white text-black"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Founder Per-Admin Permission Toggles */}
      {tab === "rbac" && (
        <div className="elektra-glass rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Granular Administrator Permission Overrides
              </h2>
              <p className="text-xs text-zinc-400">
                PRD Rule: Designation alone never grants unlimited access. Founders control each admin's exact capabilities.
              </p>
            </div>
            <select
              value={selectedAdminId}
              onChange={(e) => setSelectedAdminId(e.target.value)}
              className="rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-xs text-white"
            >
              {adminCandidates.map((a) => (
                <option key={a.id} value={a.id}>
                  L0{a.role_level} · {a.full_name} ({a.designation})
                </option>
              ))}
            </select>
          </div>

          {targetAdmin && (
            <div className="divide-y divide-[#22222A]">
              {PERMISSION_CATALOG.map((perm) => {
                const roleDefault =
                  DEFAULT_ROLE_PERMISSIONS[targetAdmin.role_slug]?.includes(perm.code) ?? false;
                const override = permissionOverrides[targetAdmin.id]?.[perm.code];
                const effective = typeof override === "boolean" ? override : roleDefault;

                return (
                  <div
                    key={perm.code}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{perm.name}</span>
                        <span className="font-mono text-[10px] text-purple-300">{perm.code}</span>
                        {typeof override === "boolean" && (
                          <StatusBadge label="Founder Override" tone="amber" dot={false} />
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400">{perm.description}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <StatusBadge
                        label={effective ? "Granted" : "Denied"}
                        tone={effective ? "green" : "red"}
                      />
                      {isFounder && (
                        <button
                          type="button"
                          onClick={() => {
                            togglePermissionOverride(targetAdmin.id, perm.code, !effective);
                            toast.success(
                              `${perm.code} ${!effective ? "granted to" : "revoked from"} ${
                                targetAdmin.full_name
                              }.`
                            );
                          }}
                          className="rounded-lg border border-[#2A2A35] bg-white/5 px-2.5 py-1 text-[11px] text-white hover:bg-white/10"
                        >
                          Toggle
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Immutable Audit Logs */}
      {tab === "audit" && (
        <div className="elektra-glass rounded-lg overflow-hidden">
          {!canViewAudit ? (
            <div className="p-8 text-center text-xs text-zinc-400">
              Only Level 01 Founders or explicitly authorised auditors can inspect audit logs.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#22222A] bg-[#0B0B0F] text-[11px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E1E26]">
                  {auditLogs.map((log) => {
                    const actor = members.find((m) => m.id === log.actor_member_id);
                    return (
                      <tr key={log.id} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-3 text-zinc-400 whitespace-nowrap">
                          {formatDateTime(log.created_at)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-white">
                          {actor ? `${actor.full_name} (${getRoleLabel(actor.role_slug)})` : "System"}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge label={log.action.replace(/_/g, " ")} tone="purple" dot={false} />
                        </td>
                        <td className="px-4 py-3 font-mono text-purple-200">
                          {log.entity_type}:{log.entity_id}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-zinc-400 max-w-md truncate">
                          {JSON.stringify(log.details)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Club Settings & Supabase Info */}
      {tab === "settings" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="elektra-glass rounded-lg p-5 space-y-4 text-xs">
            <h2 className="text-sm font-semibold text-white">
              Application Policy Settings
            </h2>
            <div>
              <label className="block text-zinc-400 mb-1">Club Tagline</label>
              <input
                disabled={!isFounder}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">
                Inactivity Support Flag Threshold (Days)
              </label>
              <input
                type="number"
                min={7}
                max={120}
                disabled={!isFounder}
                value={inactivityDays}
                onChange={(e) => setInactivityDays(Number(e.target.value))}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 font-mono text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">
                Founder approval needed above (SC)
              </label>
              <input
                type="number"
                min={1}
                disabled={!isFounder}
                value={founderApprovalThreshold}
                onChange={(e) => setFounderApprovalThreshold(Math.max(1, Number(e.target.value)))}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 font-mono text-white disabled:opacity-60"
              />
            </div>
            {isFounder && (
              <button
                type="button"
                onClick={() => {
                  updateSettings({
                    tagline,
                    inactivityDaysThreshold: inactivityDays,
                    founderApprovalThreshold,
                  });
                  toast.success("Application settings saved & audited.");
                }}
                className="rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 font-medium text-black"
              >
                Save Settings
              </button>
            )}
          </div>

          <div className="elektra-glass rounded-lg p-5 space-y-4 text-xs">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Database className="h-4 w-4 text-purple-400" />
              Supabase PostgreSQL & RLS Setup
            </h2>
            <p className="text-zinc-400 leading-relaxed">
              The full relational PostgreSQL schema, immutable credit ledger triggers, privacy-safe
              views, and 5-tier RLS policies are ready in{" "}
              <code className="text-purple-200">supabase/migrations/0001_initial_schema.sql</code>{" "}
              and <code className="text-purple-200">supabase/seed.sql</code>.
            </p>
            <div className="rounded-md border border-[#22222A] bg-[#09090B] p-3 font-mono text-[11px] text-zinc-300 space-y-1">
              <p>1. Create Supabase project and run FULL_SETUP.sql</p>
              <p>2. Copy .env.example to .env.local with your Supabase URL and keys</p>
              <p>3. Disable public signups in Supabase Auth (Invite-only)</p>
            </div>
            {isFounder && supabaseStatus.schemaReady && (
              <form
                onSubmit={handleSetFounderDemoPassword}
                className="rounded-md border border-[#262630] bg-[#09090B] p-3.5 space-y-2.5"
              >
                <p className="font-medium text-white flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-purple-400" />
                  Set Temporary Demo Password (Lakhan & Official Club)
                </p>
                <p className="text-[11px] text-zinc-400">
                  Creates/updates Auth logins for <code className="text-zinc-200">quantumcoder93@gmail.com</code> and{" "}
                  <code className="text-zinc-200">team.elektra@rvce.edu.in</code> with forced password change on first sign-in.
                </p>
                <div className="flex gap-2">
                  <input
                    required
                    minLength={6}
                    type="password"
                    value={founderDemoPw}
                    onChange={(e) => setFounderDemoPw(e.target.value)}
                    placeholder="Temporary demo password (min 6 chars)"
                    className="flex-1 rounded-md border border-[#2A2A35] bg-[#111115] px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={provisioning}
                    className="rounded-md bg-white hover:bg-zinc-200 px-3 py-1.5 text-xs font-medium text-black disabled:opacity-60"
                  >
                    {provisioning ? "Saving..." : "Apply"}
                  </button>
                </div>
              </form>
            )}
            <button
              type="button"
              onClick={() => {
                resetDemoState();
                toast.success("Sandbox seed data restored.");
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2A35] bg-white/5 px-3.5 py-2 font-semibold text-white hover:bg-white/10"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Reset Local Sandbox Data
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function GovernancePage() {
  return (
    <AppShell>
      <RoleGuard maxRoleLevel={1} requiredPermission="audit.view">
        <GovernanceView />
      </RoleGuard>
    </AppShell>
  );
}


