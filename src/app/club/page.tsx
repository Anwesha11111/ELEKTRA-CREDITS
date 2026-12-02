"use client";

import { useState } from "react";
import { Building2, Cpu, Edit3, ExternalLink, GraduationCap, Shield, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ElektraLogo } from "@/components/ui/ElektraLogo";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useElektraStore } from "@/store/useElektraStore";
import { hasPermission, isAdminRole } from "@/lib/rbac";
import { computeMemberBalance } from "@/lib/ledger";
import { Vertical } from "@/types/elektra";
import { toast } from "sonner";

function ClubView() {
  const {
    activeViewMode,
    currentMemberId,
    members,
    verticals,
    projects,
    transactions,
    settings,
    permissionOverrides,
    upsertVertical,
  } = useElektraStore();

  const currentMember = members.find((m) => m.id === currentMemberId) ?? null;
  const isAdminMode = isAdminRole(currentMember) && activeViewMode === "admin";
  const canManageVerticals =
    isAdminMode &&
    hasPermission(currentMember, "verticals.manage", permissionOverrides);

  const [editingVertical, setEditingVertical] = useState<Vertical | null>(null);

  const founders = members.filter((m) => m.role_slug === "founder");
  const clubHeads = members.filter((m) => m.role_slug === "club_head");
  const coreTeam = members.filter((m) => m.role_slug === "core_team");
  const jrCore = members.filter((m) => m.role_slug === "jr_core");

  const techVerticals = verticals.filter((v) => v.type === "technical");
  const nonTechVerticals = verticals.filter((v) => v.type === "non_technical");

  const saveVertical = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVertical) return;
    upsertVertical(editingVertical);
    toast.success(`Updated vertical: ${editingVertical.name}`);
    setEditingVertical(null);
  };

  return (
    <div className="space-y-6">
      {/* Official Club Identity Hero */}
      <div className="elektra-glass rounded-lg p-6 space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <ElektraLogo size="lg" />
          <div className="flex flex-wrap gap-2">
            <StatusBadge label={settings.institution} tone="purple" />
            <StatusBadge label="WIRIN Affiliated" tone="green" />
          </div>
        </div>

        <p className="text-sm text-zinc-200 max-w-3xl">{settings.about}</p>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-md border border-[#22222A] bg-[#0B0B0F] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-purple-300">
              Vision
            </p>
            <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
              {settings.vision}
            </p>
          </div>
          <div className="rounded-md border border-[#22222A] bg-[#0B0B0F] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-purple-300">
              Mission
            </p>
            <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
              {settings.mission}
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-md border border-[#22222A] bg-[#0B0B0F] p-4">
            <p className="text-xs font-semibold text-white flex items-center gap-1.5 mb-2.5">
              <GraduationCap className="h-4 w-4 text-purple-400" />
              RVCE Faculty Advisors & WIRIN Liaison
            </p>
            <div className="space-y-2">
              {settings.facultyAdvisors.map((fa) => (
                <div key={fa.name} className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-white">{fa.name}</p>
                    <p className="text-[11px] text-zinc-400">{fa.department}</p>
                  </div>
                  <StatusBadge label={fa.role} tone="neutral" dot={false} />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-[#22222A] bg-[#0B0B0F] p-4">
            <p className="text-xs font-semibold text-white flex items-center gap-1.5 mb-2.5">
              <Building2 className="h-4 w-4 text-purple-400" />
              Official Contact & Channels
            </p>
            <p className="text-xs text-zinc-400 mb-3">
              Email: <span className="text-white font-mono">{settings.contactEmail}</span> ·{" "}
              {settings.affiliation}
            </p>
            <div className="flex flex-wrap gap-2">
              {settings.socialLinks.map((s) => (
                <a
                  key={s.label}
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-elektra-purple/35 bg-elektra-purple/15 px-3 py-1 text-xs text-purple-200 hover:bg-elektra-purple/30"
                >
                  {s.label} <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Leadership Hierarchy */}
      <div className="elektra-glass rounded-lg p-6 space-y-4">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <Shield className="h-5 w-5 text-purple-400" />
          Organisational Leadership
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: "Founders", list: founders, tone: "purple" as const },
            { title: "Club Head", list: clubHeads, tone: "green" as const },
            { title: "Core Team", list: coreTeam, tone: "purple" as const },
            { title: "Jr. Core", list: jrCore, tone: "amber" as const },
          ].map((group) => (
            <div
              key={group.title}
              className="rounded-md border border-[#22222A] bg-[#0B0B0F] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-white">
                  {group.title}
                </p>
                <StatusBadge label={`${group.list.length}`} tone={group.tone} dot={false} />
              </div>
              {group.list.map((m) => (
                <div key={m.id} className="border-t border-[#1E1E26] pt-2">
                  <p className="text-xs font-semibold text-white">{m.full_name}</p>
                  <p className="text-[11px] text-zinc-400">{m.designation}</p>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Verticals hidden per club configuration */}
      {false && [
        { title: "Technical Verticals", items: techVerticals },
        { title: "Non-Technical Verticals", items: nonTechVerticals },
      ].map((section) => (
        <div key={section.title} className="space-y-3">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Cpu className="h-5 w-5 text-purple-400" />
            {section.title}
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {section.items.map((v) => {
              const lead = members.find((m) => m.id === v.lead_member_id);
              const vMembers = members.filter((m) => m.primary_vertical_id === v.id);
              const ongoing = projects.filter(
                (p) => p.vertical_ids.includes(v.id) && p.status === "active"
              );
              const completed = projects.filter(
                (p) => p.vertical_ids.includes(v.id) && p.status === "completed"
              );
              const vCredits = vMembers.reduce(
                (sum, m) => sum + computeMemberBalance(m.id, transactions).totalCredits,
                0
              );

              return (
                <div key={v.id} className="elektra-glass-hover rounded-lg p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white">{v.name}</h3>
                      <p className="text-[11px] text-purple-300">
                        Lead: {lead?.full_name ?? "Unassigned"}
                      </p>
                    </div>
                    {canManageVerticals && (
                      <button
                        type="button"
                        onClick={() => setEditingVertical(v)}
                        className="rounded-lg border border-[#22222A] p-1.5 text-zinc-400 hover:text-white hover:border-elektra-purple/50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">{v.description}</p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#22222A] text-center">
                    <div>
                      <p className="text-[10px] text-zinc-400">Members</p>
                      <p className="font-display text-sm font-bold text-white flex items-center justify-center gap-1">
                        <Users className="h-3 w-3 text-purple-400" />
                        {vMembers.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-400">Projects</p>
                      <p className="font-display text-sm font-bold text-white">
                        {ongoing.length} active / {completed.length} done
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-400">Total SC</p>
                      <p className="font-mono text-sm font-bold text-purple-200">{vCredits}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      <Modal
        open={Boolean(editingVertical)}
        onClose={() => setEditingVertical(null)}
        title="Edit Vertical Structure"
      >
        {editingVertical && (
          <form onSubmit={saveVertical} className="space-y-4 text-xs">
            <div>
              <label className="block text-zinc-400 mb-1">Vertical Name</label>
              <input
                required
                value={editingVertical.name}
                onChange={(e) =>
                  setEditingVertical({ ...editingVertical, name: e.target.value })
                }
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Vertical Lead</label>
              <select
                value={editingVertical.lead_member_id ?? ""}
                onChange={(e) =>
                  setEditingVertical({
                    ...editingVertical,
                    lead_member_id: e.target.value || null,
                  })
                }
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.designation})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Description</label>
              <textarea
                rows={3}
                value={editingVertical.description}
                onChange={(e) =>
                  setEditingVertical({ ...editingVertical, description: e.target.value })
                }
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingVertical(null)}
                className="rounded-md border border-[#2A2A35] px-4 py-2 text-zinc-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 font-medium text-black"
              >
                Save Changes
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export default function ClubPage() {
  return (
    <AppShell>
      <ClubView />
    </AppShell>
  );
}


