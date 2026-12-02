"use client";

import { useState } from "react";
import { Award, CheckCircle2, Coins, FolderKanban, Sparkles, UserCircle2, Zap } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge, taskStatusTone } from "@/components/ui/StatusBadge";
import { useElektraStore } from "@/store/useElektraStore";
import { computeMemberBalance } from "@/lib/ledger";
import { getRoleLabel, hasPermission, isAdminRole } from "@/lib/rbac";
import { formatDate, formatDateTime, getInitials } from "@/lib/utils";
import { toast } from "sonner";

function ProfileView() {
  const {
    activeViewMode,
    currentMemberId,
    members,
    verticals,
    projects,
    tasks,
    transactions,
    achievements,
    memberAchievements,
    permissionOverrides,
    grantManualAchievement,
  } = useElektraStore();

  const currentMember = members.find((m) => m.id === currentMemberId) ?? null;
  const isAdminMode = isAdminRole(currentMember) && activeViewMode === "admin";
  const canGrantBadge =
    isAdminMode && hasPermission(currentMember, "achievements.award", permissionOverrides);

  const [selectedMemberId, setSelectedMemberId] = useState(currentMemberId ?? "");
  const [grantOpen, setGrantOpen] = useState(false);
  const [badgeId, setBadgeId] = useState(
    achievements.find((a) => !a.is_auto)?.id ?? achievements[0]?.id ?? ""
  );
  const [grantReason, setGrantReason] = useState("");

  const profileMember = isAdminMode
    ? members.find((m) => m.id === selectedMemberId) ?? currentMember
    : currentMember;
  if (!profileMember) return null;

  const vert = verticals.find((v) => v.id === profileMember.primary_vertical_id);
  const bal = computeMemberBalance(profileMember.id, transactions);
  const myProjects = projects.filter((p) => p.member_ids.includes(profileMember.id));
  const myTasks = tasks.filter((t) => t.assignee_ids.includes(profileMember.id));
  const myTx = transactions.filter((t) => t.member_id === profileMember.id);
  const ownedAchievements = memberAchievements.filter(
    (ma) => ma.member_id === profileMember.id
  );
  const ownedIds = new Set(ownedAchievements.map((ma) => ma.achievement_id));

  const showSensitive =
    profileMember.id === currentMemberId ||
    hasPermission(currentMember, "members.view_sensitive", permissionOverrides);

  const handleGrant = (e: React.FormEvent) => {
    e.preventDefault();
    const res = grantManualAchievement(profileMember.id, badgeId, grantReason);
    if (!res.ok) {
      toast.error(res.error || "Could not grant achievement.");
      return;
    }
    toast.success(`Granted badge to ${profileMember.full_name}.`);
    setGrantReason("");
    setGrantOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-medium tracking-[-0.02em] text-white flex items-center gap-2">
            <UserCircle2 className="h-6 w-6 text-purple-400" />
            Member Timeline & Achievements
          </h1>
          <p className="text-sm text-zinc-400">
            Full semester/academic-year contribution history, earned badges, and project impact.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isAdminMode && (
            <select
              value={profileMember.id}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-xs text-white"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name} ({m.designation})
                </option>
              ))}
            </select>
          )}
          {canGrantBadge && (
            <button
              type="button"
              onClick={() => setGrantOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 text-xs font-medium text-black"
            >
              <Sparkles className="h-3.5 w-3.5" /> Grant Badge
            </button>
          )}
        </div>
      </div>

      {/* Profile Header Card */}
      <div className="elektra-glass rounded-lg p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-elektra-purple/30 border border-elektra-purple/50 font-display text-xl font-bold text-white">
            {getInitials(profileMember.full_name)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-white">
                {profileMember.full_name}
              </h2>
              <StatusBadge label={vert?.name ?? "Club"} tone="purple" dot={false} />
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              {profileMember.designation} · {getRoleLabel(profileMember.role_slug)} ·{" "}
              <span className="font-mono text-purple-200">{profileMember.member_code}</span>
            </p>
            {showSensitive && (
              <p className="text-[11px] text-zinc-400 mt-1">
                {profileMember.email} {profileMember.usn ? `· USN: ${profileMember.usn}` : ""}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4 text-right">
          <div>
            <p className="text-[11px] text-zinc-400">Lifetime Balance</p>
            <p className="text-xl font-medium tracking-[-0.02em] text-white">{bal.totalCredits} SC</p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-400">Badges</p>
            <p className="font-display text-2xl font-bold text-purple-200">
              {ownedAchievements.length}/{achievements.length}
            </p>
          </div>
        </div>
      </div>

      {/* Badges Gallery */}
      <div className="elektra-glass rounded-lg p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Award className="h-4 w-4 text-purple-400" />
          Achievements & Recognition Badges
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {achievements.map((ach) => {
            const unlocked = ownedIds.has(ach.id);
            const record = ownedAchievements.find((ma) => ma.achievement_id === ach.id);
            return (
              <div
                key={ach.id}
                className={`rounded-md border p-3.5 transition ${
                  unlocked
                    ? "border-elektra-purple/50 bg-elektra-purple/20"
                    : "border-[#22222A] bg-[#0B0B0F] opacity-55"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Zap
                    className={`h-4 w-4 ${
                      unlocked ? "text-purple-400" : "text-zinc-500"
                    }`}
                  />
                  <StatusBadge
                    label={unlocked ? "Unlocked" : ach.is_auto ? "Milestone" : "Special"}
                    tone={unlocked ? "green" : "neutral"}
                    dot={false}
                  />
                </div>
                <p className="mt-2 text-xs font-bold text-white">{ach.name}</p>
                <p className="mt-0.5 text-[11px] text-zinc-400">{ach.description}</p>
                {record && (
                  <p className="mt-2 text-[10px] text-purple-200">
                    Earned {formatDate(record.awarded_at)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Contribution Timeline */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="elektra-glass rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Coins className="h-4 w-4 text-purple-400" />
            Skill Credits & Mentoring History
          </h3>
          {myTx.length === 0 ? (
            <p className="text-xs text-zinc-400 py-4">No credit entries yet.</p>
          ) : (
            <div className="space-y-2.5">
              {myTx.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-md border border-[#22222A] bg-[#0B0B0F] p-3 text-xs"
                >
                  <div className="min-w-0 pr-3">
                    <p className="font-medium text-white">{tx.reason}</p>
                    <p className="text-[11px] text-zinc-400">
                      {formatDateTime(tx.created_at)} · {tx.tx_type}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-bold whitespace-nowrap ${
                      tx.amount >= 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} SC
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="elektra-glass rounded-lg p-5 space-y-4">
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Assigned & Completed Tasks ({myTasks.length})
            </h3>
            {myTasks.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-md border border-[#22222A] bg-[#0B0B0F] p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-white">{t.title}</p>
                  <p className="text-[11px] text-zinc-400">Due {formatDate(t.deadline)}</p>
                </div>
                <StatusBadge label={t.status.replace("_", " ")} tone={taskStatusTone(t.status)} />
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-[#22222A] pt-3">
            <h3 className="font-display text-sm font-semibold text-white flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-purple-400" />
              Project Participation ({myProjects.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {myProjects.map((p) => (
                <StatusBadge key={p.id} label={p.name} tone="purple" />
              ))}
            </div>
          </div>
        </div>
      </div>

      <Modal open={grantOpen} onClose={() => setGrantOpen(false)} title="Grant Recognition Badge">
        <form onSubmit={handleGrant} className="space-y-4 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1">Badge</label>
            <select
              value={badgeId}
              onChange={(e) => setBadgeId(e.target.value)}
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            >
              {achievements
                .filter((a) => !a.is_auto)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} — {a.description}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-zinc-400 mb-1">Recognition Justification *</label>
            <textarea
              required
              rows={3}
              value={grantReason}
              onChange={(e) => setGrantReason(e.target.value)}
              placeholder="Explain why this member earned this recognition..."
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setGrantOpen(false)}
              className="rounded-md border border-[#2A2A35] px-4 py-2 text-zinc-400"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 font-medium text-black"
            >
              Award Badge
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <AppShell>
      <ProfileView />
    </AppShell>
  );
}


