"use client";

import { create } from "zustand";
import {
  BulkAwardInput,
  resolveAwardStatus,
  validateBulkAward,
} from "@/lib/credits";
import { persist } from "zustand/middleware";
import { toast } from "sonner";
import {
  Achievement,
  Announcement,
  AuditLog,
  ClubIdentitySettings,
  CreditCategory,
  CreditDispute,
  CreditTransaction,
  Member,
  MemberAchievement,
  MemberStatus,
  NotificationItem,
  PermissionCode,
  Project,
  ProjectStatus,
  RoleSlug,
  Task,
  TaskPriority,
  TaskStatus,
  Vertical,
} from "@/types/elektra";
import {
  SEED_ACHIEVEMENTS,
  SEED_ANNOUNCEMENTS,
  SEED_AUDIT_LOGS,
  SEED_CATEGORIES,
  SEED_DISPUTES,
  SEED_MEMBER_ACHIEVEMENTS,
  SEED_MEMBERS,
  SEED_NOTIFICATIONS,
  SEED_PROJECTS,
  SEED_SETTINGS,
  SEED_TASKS,
  SEED_TRANSACTIONS,
  SEED_VERTICALS,
} from "@/data/seed";
import { computeMemberBalance } from "@/lib/ledger";
import { hasPermission } from "@/lib/rbac";

const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export interface SupabaseStatus {
  checked: boolean;
  configured: boolean;
  schemaReady: boolean;
  needsFirstFounder: boolean;
  mustChangePassword: boolean;
  message?: string;
}

interface ElektraState {
  supabaseStatus: SupabaseStatus;
  currentMemberId: string | null;
  activeViewMode: "member" | "admin";
  members: Member[];
  verticals: Vertical[];
  projects: Project[];
  tasks: Task[];
  categories: CreditCategory[];
  transactions: CreditTransaction[];
  disputes: CreditDispute[];
  achievements: Achievement[];
  memberAchievements: MemberAchievement[];
  announcements: Announcement[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  settings: ClubIdentitySettings;
  permissionOverrides: Record<string, Partial<Record<PermissionCode, boolean>>>;

  // Supabase Hydration
  syncFromSupabase: () => Promise<void>;

  // Auth & Session
  loginWithIdentifier: (identifier: string) => { ok: boolean; error?: string };
  switchDemoUser: (memberId: string) => void;
  logout: () => void;
  setActiveViewMode: (mode: "member" | "admin") => void;

  // Member Management
  addMember: (input: Omit<Member, "id" | "last_active_at">) => { ok: boolean; error?: string };
  bulkImportMembers: (rows: Array<Partial<Member> & { full_name: string; email: string }>) => { imported: number; skipped: number };
  updateMember: (memberId: string, patch: Partial<Member>) => { ok: boolean; error?: string };
  setMemberStatus: (memberId: string, status: MemberStatus) => { ok: boolean; error?: string };
  togglePermissionOverride: (targetMemberId: string, perm: PermissionCode, value: boolean | null) => void;

  // Verticals
  upsertVertical: (vertical: Vertical) => void;

  // Skill Credits Engine
  awardCredits: (input: {
    memberId: string;
    verticalId: string | null;
    categoryId: string | null;
    projectId?: string | null;
    taskId?: string | null;
    amount: number;
    reason: string;
    evidenceUrl?: string | null;
  }) => { ok: boolean; error?: string };

  awardCreditsBulk: (
    input: BulkAwardInput
  ) => { ok: boolean; error?: string; pending?: boolean; count?: number };

  adjustCredits: (input: {
    memberId: string;
    amount: number;
    reason: string;
    parentTransactionId?: string | null;
  }) => { ok: boolean; error?: string };

  reviewPendingTransaction: (txId: string, decision: "approved" | "rejected") => { ok: boolean; error?: string };

  raiseDispute: (input: { transactionId: string | null; reason: string; evidenceUrl?: string | null }) => { ok: boolean; error?: string };
  resolveDispute: (disputeId: string, decision: "resolved_approved" | "resolved_rejected", notes: string, adjustmentAmount?: number) => { ok: boolean; error?: string };

  // Credit Categories & Badges
  updateCategory: (catId: string, patch: Partial<CreditCategory>) => void;
  addCategory: (input: Omit<CreditCategory, "id">) => void;
  grantManualAchievement: (memberId: string, achievementId: string, reason: string) => { ok: boolean; error?: string };

  // Tasks & Projects
  createProject: (input: Omit<Project, "id">) => { ok: boolean; error?: string };
  updateProjectStatus: (projectId: string, status: ProjectStatus) => void;
  toggleProjectMilestone: (projectId: string, milestoneId: string) => void;

  createTask: (input: {
    title: string;
    description: string;
    projectId: string | null;
    verticalId: string;
    assigneeIds: string[];
    priority: TaskPriority;
    deadline: string;
    expectedDeliverables: string;
    suggestedCredits: number;
    reviewerId: string;
  }) => { ok: boolean; error?: string };

  startTask: (taskId: string) => void;
  submitTaskEvidence: (taskId: string, notes: string, evidenceUrls: string[]) => { ok: boolean; error?: string };
  reviewTaskSubmission: (input: {
    taskId: string;
    submissionId: string;
    decision: "approved" | "revision_required";
    reviewNotes: string;
    awardCreditsAmount?: number;
  }) => { ok: boolean; error?: string };
  cancelTask: (taskId: string) => void;

  // Announcements, Notifications & Settings
  publishAnnouncement: (input: Omit<Announcement, "id" | "created_by" | "created_at">) => { ok: boolean; error?: string };
  markNotificationRead: (notifId: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (patch: Partial<ClubIdentitySettings>) => void;
  resetDemoState: () => void;
}

function evaluateAutoBadges(
  memberId: string,
  transactions: CreditTransaction[],
  achievements: Achievement[],
  existing: MemberAchievement[]
): { newlyUnlocked: MemberAchievement[]; newNotifs: NotificationItem[] } {
  const bal = computeMemberBalance(memberId, transactions);
  const ownedIds = new Set(
    existing.filter((ma) => ma.member_id === memberId).map((ma) => ma.achievement_id)
  );
  const newlyUnlocked: MemberAchievement[] = [];
  const newNotifs: NotificationItem[] = [];

  for (const ach of achievements) {
    if (!ach.is_auto || !ach.is_active || ownedIds.has(ach.id)) continue;
    const qualified =
      (ach.criteria_type === "tx_count" && bal.approvedTxCount >= ach.criteria_threshold) ||
      (ach.criteria_type === "total_credits" && bal.totalCredits >= ach.criteria_threshold);

    if (qualified) {
      newlyUnlocked.push({
        id: uid("ma"),
        member_id: memberId,
        achievement_id: ach.id,
        awarded_by: null,
        awarded_reason: `Auto-unlocked: ${ach.description}`,
        awarded_at: new Date().toISOString(),
      });
      newNotifs.push({
        id: uid("notif"),
        member_id: memberId,
        event_type: "achievement_earned",
        title: `Badge Unlocked: ${ach.name}`,
        message: ach.description,
        link: "/profile",
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }
  }

  return { newlyUnlocked, newNotifs };
}

async function persistRemote(
  url: string,
  method: "POST" | "PATCH",
  payload: unknown,
  syncFn: () => Promise<void>
) {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || "Supabase sync failed.");
    }
    await syncFn();
  } catch {
    toast.error("Network error syncing with Supabase.");
  }
}

export const useElektraStore = create<ElektraState>()(
  persist(
    (set, get) => ({
      supabaseStatus: {
        checked: false,
        configured: false,
        schemaReady: false,
        needsFirstFounder: false,
        mustChangePassword: false,
      },
      currentMemberId: "mem-founder-anwesha",
      activeViewMode: "admin",
      members: SEED_MEMBERS,
      verticals: SEED_VERTICALS,
      projects: SEED_PROJECTS,
      tasks: SEED_TASKS,
      categories: SEED_CATEGORIES,
      transactions: SEED_TRANSACTIONS,
      disputes: SEED_DISPUTES,
      achievements: SEED_ACHIEVEMENTS,
      memberAchievements: SEED_MEMBER_ACHIEVEMENTS,
      announcements: SEED_ANNOUNCEMENTS,
      notifications: SEED_NOTIFICATIONS,
      auditLogs: SEED_AUDIT_LOGS,
      settings: SEED_SETTINGS,
      permissionOverrides: {},

      syncFromSupabase: async () => {
        try {
          const res = await fetch("/api/bootstrap", { cache: "no-store" });
          const data = await res.json();
          if (!data.configured) {
            set({
              supabaseStatus: {
                checked: true,
                configured: false,
                schemaReady: false,
                needsFirstFounder: false,
                mustChangePassword: false,
              },
            });
            return;
          }

          if (!data.schemaReady) {
            set({
              supabaseStatus: {
                checked: true,
                configured: true,
                schemaReady: false,
                needsFirstFounder: false,
                mustChangePassword: false,
                message: data.message,
              },
            });
            return;
          }

          const currentMem = (data.members as Member[]).find(
            (m) => m.id === data.currentMemberId
          );
          set({
            supabaseStatus: {
              checked: true,
              configured: true,
              schemaReady: true,
              needsFirstFounder: Boolean(data.needsFirstFounder),
              mustChangePassword: Boolean(data.mustChangePassword),
            },
            currentMemberId: data.currentMemberId,
            activeViewMode: currentMem && currentMem.role_level <= 3 ? "admin" : "member",
            members: data.members,
            verticals: data.verticals,
            projects: data.projects,
            tasks: data.tasks,
            categories: data.categories,
            transactions: data.transactions,
            disputes: data.disputes,
            achievements: data.achievements,
            memberAchievements: data.memberAchievements,
            announcements: data.announcements,
            notifications: data.notifications,
            auditLogs: data.auditLogs,
            settings: data.settings,
            permissionOverrides: data.permissionOverrides || {},
          });
        } catch {
          // Keep current state if offline
        }
      },

      loginWithIdentifier: (identifier) => {
        const clean = identifier.trim().toLowerCase();
        const found = get().members.find(
          (m) =>
            m.email.toLowerCase() === clean ||
            m.member_code.toLowerCase() === clean
        );
        if (!found) {
          return {
            ok: false,
            error:
              "No invited member record found for this email or Member ID. Contact a Team Elektra Founder or Admin.",
          };
        }
        if (found.status === "suspended") {
          return {
            ok: false,
            error: "This account has been suspended. Contact Team Elektra leadership.",
          };
        }
        set({
          currentMemberId: found.id,
          activeViewMode: found.role_level <= 3 ? "admin" : "member",
        });
        return { ok: true };
      },

      switchDemoUser: (memberId) => {
        if (get().supabaseStatus.schemaReady) return;
        const target = get().members.find((m) => m.id === memberId);
        if (!target) return;
        set({
          currentMemberId: target.id,
          activeViewMode: target.role_level <= 3 ? "admin" : "member",
        });
      },

      logout: () => {
        if (get().supabaseStatus.schemaReady) {
          void fetch("/api/auth/logout", { method: "POST" });
        }
        set({ currentMemberId: null });
      },

      setActiveViewMode: (mode) => set({ activeViewMode: mode }),

      addMember: (input) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "members.manage", state.permissionOverrides)) {
          return { ok: false, error: "Permission denied: members.manage required." };
        }
        if (
          state.members.some(
            (m) =>
              (m.email && m.email.toLowerCase() === input.email.toLowerCase()) ||
              m.member_code.toLowerCase() === input.member_code.toLowerCase()
          )
        ) {
          return { ok: false, error: "A member with this email or Member ID already exists." };
        }
        if (state.supabaseStatus.schemaReady) {
          void persistRemote("/api/members", "POST", input, state.syncFromSupabase);
          return { ok: true };
        }
        const created: Member = {
          ...input,
          id: uid("mem"),
          last_active_at: new Date().toISOString(),
        };
        const log: AuditLog = {
          id: uid("aud"),
          actor_member_id: actor!.id,
          action: "member_created",
          entity_type: "member",
          entity_id: created.id,
          details: { full_name: created.full_name, role_slug: created.role_slug, member_code: created.member_code },
          created_at: new Date().toISOString(),
        };
        set({
          members: [created, ...state.members],
          auditLogs: [log, ...state.auditLogs],
        });
        return { ok: true };
      },

      bulkImportMembers: (rows) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "members.manage", state.permissionOverrides)) {
          return { imported: 0, skipped: rows.length };
        }
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/members",
            "POST",
            { action: "bulk_import", rows },
            state.syncFromSupabase
          );
          return { imported: rows.length, skipped: 0 };
        }
        const existingEmails = new Set(state.members.map((m) => m.email.toLowerCase()));
        const added: Member[] = [];
        let skipped = 0;

        rows.forEach((row, idx) => {
          const email = row.email?.trim().toLowerCase();
          if (!email || !row.full_name?.trim() || existingEmails.has(email)) {
            skipped += 1;
            return;
          }
          existingEmails.add(email);
          const roleSlug: RoleSlug = row.role_slug ?? "member";
          const levelMap: Record<RoleSlug, 1 | 2 | 3 | 4 | 5> = {
            founder: 1,
            club_head: 2,
            core_team: 3,
            jr_core: 4,
            member: 5,
          };
          added.push({
            id: uid("mem"),
            member_code: row.member_code || `ELK-2026-${String(state.members.length + idx + 10).padStart(3, "0")}`,
            full_name: row.full_name.trim(),
            usn: row.usn ?? null,
            email,
            phone: row.phone ?? null,
            photo_url: null,
            role_slug: roleSlug,
            role_level: levelMap[roleSlug],
            designation: row.designation || "Member",
            primary_vertical_id: row.primary_vertical_id || state.verticals[0]?.id || "vert-software",
            joining_date: row.joining_date || new Date().toISOString().slice(0, 10),
            status: row.status || "active",
            is_newcomer: row.is_newcomer ?? true,
            last_active_at: new Date().toISOString(),
          });
        });

        if (added.length > 0) {
          const log: AuditLog = {
            id: uid("aud"),
            actor_member_id: actor!.id,
            action: "members_bulk_imported",
            entity_type: "member",
            entity_id: "bulk",
            details: { imported_count: added.length, skipped_count: skipped },
            created_at: new Date().toISOString(),
          };
          set({
            members: [...added, ...state.members],
            auditLogs: [log, ...state.auditLogs],
          });
        }
        return { imported: added.length, skipped };
      },

      updateMember: (memberId, patch) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "members.manage", state.permissionOverrides)) {
          return { ok: false, error: "Permission denied." };
        }
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/members",
            "PATCH",
            { memberId, ...patch },
            state.syncFromSupabase
          );
          return { ok: true };
        }
        const levelMap: Record<RoleSlug, 1 | 2 | 3 | 4 | 5> = {
          founder: 1,
          club_head: 2,
          core_team: 3,
          jr_core: 4,
          member: 5,
        };
        const updatedMembers = state.members.map((m) => {
          if (m.id !== memberId) return m;
          const nextRole = patch.role_slug ?? m.role_slug;
          return { ...m, ...patch, role_slug: nextRole, role_level: levelMap[nextRole] };
        });
        const log: AuditLog = {
          id: uid("aud"),
          actor_member_id: actor!.id,
          action: patch.role_slug ? "member_role_changed" : "member_updated",
          entity_type: "member",
          entity_id: memberId,
          details: patch as Record<string, unknown>,
          created_at: new Date().toISOString(),
        };
        set({ members: updatedMembers, auditLogs: [log, ...state.auditLogs] });
        return { ok: true };
      },

      setMemberStatus: (memberId, status) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "members.manage", state.permissionOverrides)) {
          return { ok: false, error: "Permission denied." };
        }
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/members",
            "PATCH",
            { memberId, status },
            state.syncFromSupabase
          );
          return { ok: true };
        }
        const target = state.members.find((m) => m.id === memberId);
        if (!target) return { ok: false, error: "Member not found." };
        const log: AuditLog = {
          id: uid("aud"),
          actor_member_id: actor!.id,
          action: "member_status_updated",
          entity_type: "member",
          entity_id: memberId,
          details: { previous_status: target.status, new_status: status },
          created_at: new Date().toISOString(),
        };
        set({
          members: state.members.map((m) => (m.id === memberId ? { ...m, status } : m)),
          auditLogs: [log, ...state.auditLogs],
        });
        return { ok: true };
      },

      togglePermissionOverride: (targetMemberId, perm, value) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!actor || actor.role_level !== 1) return;
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/comms",
            "POST",
            { action: "toggle_permission_override", targetMemberId, permission: perm, value },
            state.syncFromSupabase
          );
          return;
        }
        const current = { ...(state.permissionOverrides[targetMemberId] || {}) };
        if (value === null) {
          delete current[perm];
        } else {
          current[perm] = value;
        }
        const log: AuditLog = {
          id: uid("aud"),
          actor_member_id: actor.id,
          action: "permission_override_updated",
          entity_type: "member",
          entity_id: targetMemberId,
          details: { permission: perm, value },
          created_at: new Date().toISOString(),
        };
        set({
          permissionOverrides: { ...state.permissionOverrides, [targetMemberId]: current },
          auditLogs: [log, ...state.auditLogs],
        });
      },

      upsertVertical: (vertical) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "verticals.manage", state.permissionOverrides)) return;
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/comms",
            "POST",
            { action: "update_vertical", vertical },
            state.syncFromSupabase
          );
          return;
        }
        const exists = state.verticals.some((v) => v.id === vertical.id);
        const verticals = exists
          ? state.verticals.map((v) => (v.id === vertical.id ? vertical : v))
          : [...state.verticals, vertical];
        const log: AuditLog = {
          id: uid("aud"),
          actor_member_id: actor!.id,
          action: exists ? "vertical_updated" : "vertical_created",
          entity_type: "vertical",
          entity_id: vertical.id,
          details: { name: vertical.name, lead_member_id: vertical.lead_member_id },
          created_at: new Date().toISOString(),
        };
        set({ verticals, auditLogs: [log, ...state.auditLogs] });
      },

      awardCredits: (input) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "credits.award", state.permissionOverrides)) {
          return { ok: false, error: "You do not have permission to award Skill Credits." };
        }
        if (input.memberId === actor!.id) {
          return { ok: false, error: "Policy violation: Members cannot award Skill Credits to themselves." };
        }
        if (input.amount <= 0) {
          return { ok: false, error: "Credit award amount must be greater than 0." };
        }
        if (input.reason.trim().length < 5) {
          return { ok: false, error: "A clear contribution justification (min 5 chars) is required." };
        }
        if (
          input.taskId &&
          state.transactions.some(
            (t) =>
              t.task_id === input.taskId &&
              t.member_id === input.memberId &&
              t.tx_type === "award" &&
              t.status === "approved"
          )
        ) {
          return { ok: false, error: "Duplicate award prevented: This task has already been credited for this member." };
        }

        if (state.supabaseStatus.schemaReady) {
          void persistRemote("/api/credits", "POST", input, state.syncFromSupabase);
          return { ok: true };
        }

        const txStatus = resolveAwardStatus(
          Math.round(input.amount),
          actor!.role_level,
          state.settings.founderApprovalThreshold
        );

        const tx: CreditTransaction = {
          id: uid("tx"),
          member_id: input.memberId,
          vertical_id: input.verticalId,
          category_id: input.categoryId,
          project_id: input.projectId ?? null,
          task_id: input.taskId ?? null,
          amount: Math.round(input.amount),
          tx_type: "award",
          status: txStatus,
          reason: input.reason.trim(),
          evidence_url: input.evidenceUrl ?? null,
          parent_transaction_id: null,
          awarded_by: actor!.id,
          created_at: new Date().toISOString(),
        };

        const nextTransactions = [tx, ...state.transactions];
        const { newlyUnlocked, newNotifs } =
          txStatus === "approved"
            ? evaluateAutoBadges(
                input.memberId,
                nextTransactions,
                state.achievements,
                state.memberAchievements
              )
            : { newlyUnlocked: [], newNotifs: [] };

        const creditNotif: NotificationItem = {
          id: uid("notif"),
          member_id: input.memberId,
          event_type: "credits_awarded",
          title:
            txStatus === "approved"
              ? `+${tx.amount} SC Awarded`
              : `+${tx.amount} SC Pending Founder Approval`,
          message: `${actor!.full_name}: ${tx.reason}`,
          link: "/credits",
          is_read: false,
          created_at: new Date().toISOString(),
        };

        const log: AuditLog = {
          id: uid("aud"),
          actor_member_id: actor!.id,
          action: "credit_awarded",
          entity_type: "credit_transaction",
          entity_id: tx.id,
          details: { member_id: tx.member_id, amount: tx.amount, status: tx.status, reason: tx.reason },
          created_at: new Date().toISOString(),
        };

        set({
          transactions: nextTransactions,
          memberAchievements: [...newlyUnlocked, ...state.memberAchievements],
          notifications: [creditNotif, ...newNotifs, ...state.notifications],
          auditLogs: [log, ...state.auditLogs],
          members: state.members.map((m) =>
            m.id === input.memberId ? { ...m, last_active_at: new Date().toISOString() } : m
          ),
        });
        return { ok: true };
      },

      awardCreditsBulk: (input) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "credits.award", state.permissionOverrides)) {
          return { ok: false, error: "You do not have permission to award Skill Credits." };
        }

        const check = validateBulkAward(input, actor!.id);
        if (!check.ok) {
          return { ok: false, error: check.error };
        }

        const status = resolveAwardStatus(
          check.amount,
          actor!.role_level,
          state.settings.founderApprovalThreshold
        );
        const pending = status === "pending_approval";

        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/credits",
            "POST",
            { action: "bulk_award", ...check },
            state.syncFromSupabase
          );
          return { ok: true, pending, count: check.memberIds.length };
        }

        for (const memberId of check.memberIds) {
          const member = state.members.find((m) => m.id === memberId);
          if (!member || member.status !== "active") {
            return { ok: false, error: "One or more selected members cannot receive credits." };
          }
          const res = get().awardCredits({
            memberId,
            verticalId: member.primary_vertical_id,
            categoryId: null,
            amount: check.amount,
            reason: check.reason,
          });
          if (!res.ok) {
            return res;
          }
        }

        return { ok: true, pending, count: check.memberIds.length };
      },

      adjustCredits: (input) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "credits.adjust", state.permissionOverrides)) {
          return { ok: false, error: "Permission denied: credits.adjust required." };
        }
        if (input.memberId === actor!.id) {
          return { ok: false, error: "Cannot adjust your own credit ledger." };
        }
        if (input.amount <= 0) {
          return { ok: false, error: "Adjustment deduction amount must be positive." };
        }
        if (input.reason.trim().length < 5) {
          return { ok: false, error: "Every deduction requires a clear justification." };
        }

        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/credits",
            "POST",
            { action: "adjust", ...input },
            state.syncFromSupabase
          );
          return { ok: true };
        }

        const targetMember = state.members.find((m) => m.id === input.memberId);
        const adjTx: CreditTransaction = {
          id: uid("tx"),
          member_id: input.memberId,
          vertical_id: targetMember?.primary_vertical_id ?? null,
          category_id: null,
          project_id: null,
          task_id: null,
          amount: -Math.abs(Math.round(input.amount)),
          tx_type: "adjustment",
          status: "approved",
          reason: input.reason.trim(),
          evidence_url: null,
          parent_transaction_id: input.parentTransactionId ?? null,
          awarded_by: actor!.id,
          created_at: new Date().toISOString(),
        };

        const notif: NotificationItem = {
          id: uid("notif"),
          member_id: input.memberId,
          event_type: "credit_adjusted",
          title: `Credit Adjustment (${adjTx.amount} SC)`,
          message: `${actor!.full_name}: ${adjTx.reason}. You may raise a dispute if needed.`,
          link: "/credits",
          is_read: false,
          created_at: new Date().toISOString(),
        };

        const log: AuditLog = {
          id: uid("aud"),
          actor_member_id: actor!.id,
          action: "credit_adjusted",
          entity_type: "credit_transaction",
          entity_id: adjTx.id,
          details: {
            member_id: adjTx.member_id,
            amount: adjTx.amount,
            parent_transaction_id: adjTx.parent_transaction_id,
            reason: adjTx.reason,
          },
          created_at: new Date().toISOString(),
        };

        set({
          transactions: [adjTx, ...state.transactions],
          notifications: [notif, ...state.notifications],
          auditLogs: [log, ...state.auditLogs],
        });
        return { ok: true };
      },

      reviewPendingTransaction: (txId, decision) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "credits.approve", state.permissionOverrides)) {
          return { ok: false, error: "Permission denied: credits.approve required." };
        }
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/credits",
            "PATCH",
            { txId, decision },
            state.syncFromSupabase
          );
          return { ok: true };
        }
        const target = state.transactions.find((t) => t.id === txId);
        if (!target || target.status !== "pending_approval") {
          return { ok: false, error: "Transaction is not pending approval." };
        }

        const nextTransactions = state.transactions.map((t) =>
          t.id === txId ? { ...t, status: decision } : t
        );
        const { newlyUnlocked, newNotifs } =
          decision === "approved"
            ? evaluateAutoBadges(
                target.member_id,
                nextTransactions,
                state.achievements,
                state.memberAchievements
              )
            : { newlyUnlocked: [], newNotifs: [] };

        const notif: NotificationItem = {
          id: uid("notif"),
          member_id: target.member_id,
          event_type: decision === "approved" ? "credits_awarded" : "credit_rejected",
          title:
            decision === "approved"
              ? `Approved: +${target.amount} SC`
              : `Credit Record Rejected (+${target.amount} SC)`,
          message: `Reviewed by ${actor!.full_name}: ${target.reason}`,
          link: "/credits",
          is_read: false,
          created_at: new Date().toISOString(),
        };

        const log: AuditLog = {
          id: uid("aud"),
          actor_member_id: actor!.id,
          action: `credit_${decision}`,
          entity_type: "credit_transaction",
          entity_id: txId,
          details: { member_id: target.member_id, amount: target.amount },
          created_at: new Date().toISOString(),
        };

        set({
          transactions: nextTransactions,
          memberAchievements: [...newlyUnlocked, ...state.memberAchievements],
          notifications: [notif, ...newNotifs, ...state.notifications],
          auditLogs: [log, ...state.auditLogs],
        });
        return { ok: true };
      },

      raiseDispute: (input) => {
        const state = get();
        if (!state.currentMemberId) return { ok: false, error: "Not signed in." };
        if (input.reason.trim().length < 5) {
          return { ok: false, error: "Please describe your dispute reason (min 5 chars)." };
        }
        if (state.supabaseStatus.schemaReady) {
          void persistRemote("/api/disputes", "POST", input, state.syncFromSupabase);
          return { ok: true };
        }
        const dispute: CreditDispute = {
          id: uid("disp"),
          transaction_id: input.transactionId,
          member_id: state.currentMemberId,
          reason: input.reason.trim(),
          evidence_url: input.evidenceUrl ?? null,
          status: "open",
          resolution_notes: null,
          resolved_by: null,
          created_at: new Date().toISOString(),
          resolved_at: null,
        };
        set({ disputes: [dispute, ...state.disputes] });
        return { ok: true };
      },

      resolveDispute: (disputeId, decision, notes, adjustmentAmount) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "credits.adjust", state.permissionOverrides)) {
          return { ok: false, error: "Permission denied." };
        }
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/disputes",
            "PATCH",
            { disputeId, decision, notes, adjustmentAmount },
            state.syncFromSupabase
          );
          return { ok: true };
        }
        const dispute = state.disputes.find((d) => d.id === disputeId);
        if (!dispute) return { ok: false, error: "Dispute not found." };

        let nextTransactions = state.transactions;
        if (decision === "resolved_approved" && adjustmentAmount && adjustmentAmount > 0) {
          const targetMember = state.members.find((m) => m.id === dispute.member_id);
          const reversal: CreditTransaction = {
            id: uid("tx"),
            member_id: dispute.member_id,
            vertical_id: targetMember?.primary_vertical_id ?? null,
            category_id: null,
            project_id: null,
            task_id: null,
            amount: Math.round(adjustmentAmount),
            tx_type: "award",
            status: "approved",
            reason: `Dispute resolved (#${dispute.id}): ${notes}`,
            evidence_url: dispute.evidence_url,
            parent_transaction_id: dispute.transaction_id,
            awarded_by: actor!.id,
            created_at: new Date().toISOString(),
          };
          nextTransactions = [reversal, ...state.transactions];
        }

        const notif: NotificationItem = {
          id: uid("notif"),
          member_id: dispute.member_id,
          event_type: "dispute_resolved",
          title:
            decision === "resolved_approved"
              ? "Credit Dispute Approved"
              : "Credit Dispute Closed",
          message: notes,
          link: "/credits",
          is_read: false,
          created_at: new Date().toISOString(),
        };

        const log: AuditLog = {
          id: uid("aud"),
          actor_member_id: actor!.id,
          action: "dispute_resolved",
          entity_type: "credit_dispute",
          entity_id: disputeId,
          details: { decision, notes, adjustmentAmount: adjustmentAmount ?? 0 },
          created_at: new Date().toISOString(),
        };

        set({
          transactions: nextTransactions,
          disputes: state.disputes.map((d) =>
            d.id === disputeId
              ? {
                  ...d,
                  status: decision,
                  resolution_notes: notes,
                  resolved_by: actor!.id,
                  resolved_at: new Date().toISOString(),
                }
              : d
          ),
          notifications: [notif, ...state.notifications],
          auditLogs: [log, ...state.auditLogs],
        });
        return { ok: true };
      },

      updateCategory: (catId, patch) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!actor || actor.role_level > 2) return;
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/comms",
            "POST",
            { action: "update_category", catId, patch },
            state.syncFromSupabase
          );
          return;
        }
        const log: AuditLog = {
          id: uid("aud"),
          actor_member_id: actor.id,
          action: "credit_category_updated",
          entity_type: "credit_category",
          entity_id: catId,
          details: patch as Record<string, unknown>,
          created_at: new Date().toISOString(),
        };
        set({
          categories: state.categories.map((c) => (c.id === catId ? { ...c, ...patch } : c)),
          auditLogs: [log, ...state.auditLogs],
        });
      },

      addCategory: (input) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!actor || actor.role_level > 2) return;
        const created: CreditCategory = { ...input, id: uid("cat") };
        set({ categories: [...state.categories, created] });
      },

      grantManualAchievement: (memberId, achievementId, reason) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "achievements.award", state.permissionOverrides)) {
          return { ok: false, error: "Permission denied." };
        }
        if (
          state.memberAchievements.some(
            (ma) => ma.member_id === memberId && ma.achievement_id === achievementId
          )
        ) {
          return { ok: false, error: "Member already holds this achievement badge." };
        }
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/comms",
            "POST",
            { action: "grant_achievement", memberId, achievementId, reason },
            state.syncFromSupabase
          );
          return { ok: true };
        }
        const ach = state.achievements.find((a) => a.id === achievementId);
        const record: MemberAchievement = {
          id: uid("ma"),
          member_id: memberId,
          achievement_id: achievementId,
          awarded_by: actor!.id,
          awarded_reason: reason.trim() || "Special recognition",
          awarded_at: new Date().toISOString(),
        };
        const notif: NotificationItem = {
          id: uid("notif"),
          member_id: memberId,
          event_type: "achievement_earned",
          title: `Badge Earned: ${ach?.name ?? "Achievement"}`,
          message: record.awarded_reason,
          link: "/profile",
          is_read: false,
          created_at: new Date().toISOString(),
        };
        set({
          memberAchievements: [record, ...state.memberAchievements],
          notifications: [notif, ...state.notifications],
        });
        return { ok: true };
      },

      createProject: (input) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "projects.manage", state.permissionOverrides)) {
          return { ok: false, error: "Permission denied." };
        }
        if (state.supabaseStatus.schemaReady) {
          void persistRemote("/api/projects", "POST", input, state.syncFromSupabase);
          return { ok: true };
        }
        const project: Project = { ...input, id: uid("proj") };
        const notifs: NotificationItem[] = project.member_ids.map((mid) => ({
          id: uid("notif"),
          member_id: mid,
          event_type: "project_created",
          title: `Added to Project: ${project.name}`,
          message: `You were added to ${project.name} (${project.category}).`,
          link: "/projects",
          is_read: false,
          created_at: new Date().toISOString(),
        }));
        set({
          projects: [project, ...state.projects],
          notifications: [...notifs, ...state.notifications],
        });
        return { ok: true };
      },

      updateProjectStatus: (projectId, status) => {
        const state = get();
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/projects",
            "PATCH",
            { projectId, status },
            state.syncFromSupabase
          );
          return;
        }
        set((s) => ({
          projects: s.projects.map((p) => (p.id === projectId ? { ...p, status } : p)),
        }));
      },

      toggleProjectMilestone: (projectId, milestoneId) => {
        const state = get();
        const proj = state.projects.find((p) => p.id === projectId);
        if (!proj) return;
        const nextMilestones = proj.milestones.map((ms) =>
          ms.id === milestoneId ? { ...ms, completed: !ms.completed } : ms
        );
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/projects",
            "PATCH",
            { projectId, milestones: nextMilestones },
            state.syncFromSupabase
          );
          return;
        }
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === projectId ? { ...p, milestones: nextMilestones } : p
          ),
        }));
      },

      createTask: (input) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "tasks.manage", state.permissionOverrides)) {
          return { ok: false, error: "Permission denied: tasks.manage required." };
        }
        if (state.supabaseStatus.schemaReady) {
          void persistRemote("/api/tasks", "POST", input, state.syncFromSupabase);
          return { ok: true };
        }
        const task: Task = {
          id: uid("task"),
          title: input.title.trim(),
          description: input.description.trim(),
          project_id: input.projectId,
          vertical_id: input.verticalId,
          assignee_ids: input.assigneeIds,
          priority: input.priority,
          status: "not_started",
          start_date: new Date().toISOString().slice(0, 10),
          deadline: input.deadline,
          expected_deliverables: input.expectedDeliverables.trim(),
          suggested_credits: input.suggestedCredits,
          assigned_by: actor!.id,
          reviewer_id: input.reviewerId,
          submissions: [],
          created_at: new Date().toISOString(),
        };
        const notifs: NotificationItem[] = input.assigneeIds.map((mid) => ({
          id: uid("notif"),
          member_id: mid,
          event_type: "task_assigned",
          title: `New Task Assigned: ${task.title}`,
          message: `Due ${task.deadline} • Suggested ${task.suggested_credits} SC`,
          link: "/tasks",
          is_read: false,
          created_at: new Date().toISOString(),
        }));
        set({
          tasks: [task, ...state.tasks],
          notifications: [...notifs, ...state.notifications],
        });
        return { ok: true };
      },

      startTask: (taskId) => {
        const state = get();
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/tasks",
            "PATCH",
            { action: "start", taskId },
            state.syncFromSupabase
          );
          return;
        }
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId && (t.status === "not_started" || t.status === "revision_required")
              ? { ...t, status: "in_progress" }
              : t
          ),
        }));
      },

      submitTaskEvidence: (taskId, notes, evidenceUrls) => {
        const state = get();
        const memberId = state.currentMemberId;
        if (!memberId) return { ok: false, error: "Not authenticated." };
        const task = state.tasks.find((t) => t.id === taskId);
        if (!task) return { ok: false, error: "Task not found." };
        if (notes.trim().length < 5) {
          return { ok: false, error: "Please provide summary notes for your submission." };
        }

        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/tasks",
            "POST",
            { action: "submit_evidence", taskId, notes, evidenceUrls },
            state.syncFromSupabase
          );
          return { ok: true };
        }

        const submission = {
          id: uid("sub"),
          task_id: taskId,
          submitted_by: memberId,
          notes: notes.trim(),
          evidence_urls: evidenceUrls.filter(Boolean),
          reviewer_id: task.reviewer_id,
          review_status: "pending" as const,
          review_notes: null,
          submitted_at: new Date().toISOString(),
          reviewed_at: null,
        };

        const submitter = state.members.find((m) => m.id === memberId);
        const reviewerNotif: NotificationItem = {
          id: uid("notif"),
          member_id: task.reviewer_id,
          event_type: "task_submitted",
          title: `Task Submitted for Review`,
          message: `${submitter?.full_name ?? "Member"} submitted '${task.title}'.`,
          link: "/tasks",
          is_read: false,
          created_at: new Date().toISOString(),
        };

        set({
          tasks: state.tasks.map((t) =>
            t.id === taskId
              ? { ...t, status: "submitted", submissions: [submission, ...t.submissions] }
              : t
          ),
          notifications: [reviewerNotif, ...state.notifications],
          members: state.members.map((m) =>
            m.id === memberId ? { ...m, last_active_at: new Date().toISOString() } : m
          ),
        });
        return { ok: true };
      },

      reviewTaskSubmission: (input) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "tasks.review", state.permissionOverrides)) {
          return { ok: false, error: "Permission denied: tasks.review required." };
        }
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/tasks",
            "PATCH",
            { action: "review", ...input },
            state.syncFromSupabase
          );
          return { ok: true };
        }
        const task = state.tasks.find((t) => t.id === input.taskId);
        const sub = task?.submissions.find((s) => s.id === input.submissionId);
        if (!task || !sub) return { ok: false, error: "Submission not found." };

        const nextStatus: TaskStatus =
          input.decision === "approved" ? "approved" : "revision_required";

        const updatedTasks = state.tasks.map((t) =>
          t.id !== input.taskId
            ? t
            : {
                ...t,
                status: nextStatus,
                submissions: t.submissions.map((s) =>
                  s.id === input.submissionId
                    ? {
                        ...s,
                        review_status: input.decision,
                        review_notes: input.reviewNotes.trim(),
                        reviewed_at: new Date().toISOString(),
                      }
                    : s
                ),
              }
        );

        let nextTransactions = state.transactions;
        let nextMemberAchievements = state.memberAchievements;
        const extraNotifs: NotificationItem[] = [];

        if (input.decision === "approved") {
          const creditAmount = input.awardCreditsAmount ?? task.suggested_credits;
          const alreadyCredited = state.transactions.some(
            (tx) =>
              tx.task_id === task.id &&
              tx.member_id === sub.submitted_by &&
              tx.tx_type === "award" &&
              tx.status === "approved"
          );
          if (!alreadyCredited && creditAmount > 0 && sub.submitted_by !== actor!.id) {
            const tx: CreditTransaction = {
              id: uid("tx"),
              member_id: sub.submitted_by,
              vertical_id: task.vertical_id,
              category_id: "cat-2",
              project_id: task.project_id,
              task_id: task.id,
              amount: creditAmount,
              tx_type: "award",
              status: "approved",
              reason: `Approved task: ${task.title}`,
              evidence_url: sub.evidence_urls[0] ?? null,
              parent_transaction_id: null,
              awarded_by: actor!.id,
              created_at: new Date().toISOString(),
            };
            nextTransactions = [tx, ...state.transactions];
            const evalRes = evaluateAutoBadges(
              sub.submitted_by,
              nextTransactions,
              state.achievements,
              state.memberAchievements
            );
            nextMemberAchievements = [...evalRes.newlyUnlocked, ...nextMemberAchievements];
            extraNotifs.push(...evalRes.newNotifs);
          }
          extraNotifs.push({
            id: uid("notif"),
            member_id: sub.submitted_by,
            event_type: "task_approved",
            title: `Task Approved (+${input.awardCreditsAmount ?? task.suggested_credits} SC)`,
            message: `${actor!.full_name} approved '${task.title}'.`,
            link: "/tasks",
            is_read: false,
            created_at: new Date().toISOString(),
          });
        } else {
          extraNotifs.push({
            id: uid("notif"),
            member_id: sub.submitted_by,
            event_type: "task_revision_requested",
            title: `Revision Requested: ${task.title}`,
            message: input.reviewNotes || "Reviewer requested updates to your evidence.",
            link: "/tasks",
            is_read: false,
            created_at: new Date().toISOString(),
          });
        }

        set({
          tasks: updatedTasks,
          transactions: nextTransactions,
          memberAchievements: nextMemberAchievements,
          notifications: [...extraNotifs, ...state.notifications],
        });
        return { ok: true };
      },

      cancelTask: (taskId) => {
        set((s) => ({
          tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, status: "cancelled" } : t)),
        }));
      },

      publishAnnouncement: (input) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!hasPermission(actor, "announcements.manage", state.permissionOverrides)) {
          return { ok: false, error: "Permission denied." };
        }
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/comms",
            "POST",
            { action: "publish_announcement", ...input },
            state.syncFromSupabase
          );
          return { ok: true };
        }
        const ann: Announcement = {
          ...input,
          id: uid("ann"),
          created_by: actor!.id,
          created_at: new Date().toISOString(),
        };
        const recipients = state.members.filter((m) => {
          if (m.status !== "active") return false;
          if (input.target_scope === "all") return true;
          if (input.target_scope === "verticals") return input.target_ids.includes(m.primary_vertical_id);
          return input.target_ids.includes(m.id);
        });
        const notifs: NotificationItem[] = recipients.map((m) => ({
          id: uid("notif"),
          member_id: m.id,
          event_type: "announcement",
          title: ann.title,
          message: ann.description.slice(0, 120),
          link: "/announcements",
          is_read: false,
          created_at: new Date().toISOString(),
        }));
        set({
          announcements: [ann, ...state.announcements],
          notifications: [...notifs, ...state.notifications],
        });
        return { ok: true };
      },

      markNotificationRead: (notifId) => {
        if (get().supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/comms",
            "POST",
            { action: "mark_notifications_read", notifId },
            get().syncFromSupabase
          );
        }
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === notifId ? { ...n, is_read: true } : n)),
        }));
      },

      markAllNotificationsRead: () => {
        if (get().supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/comms",
            "POST",
            { action: "mark_notifications_read" },
            get().syncFromSupabase
          );
        }
        const mid = get().currentMemberId;
        set((s) => ({
          notifications: s.notifications.map((n) =>
            n.member_id === mid ? { ...n, is_read: true } : n
          ),
        }));
      },

      updateSettings: (patch) => {
        const state = get();
        const actor = state.members.find((m) => m.id === state.currentMemberId) ?? null;
        if (!actor || actor.role_level > 1) return;
        if (state.supabaseStatus.schemaReady) {
          void persistRemote(
            "/api/comms",
            "POST",
            { action: "update_settings", patch },
            state.syncFromSupabase
          );
          return;
        }
        const log: AuditLog = {
          id: uid("aud"),
          actor_member_id: actor.id,
          action: "settings_updated",
          entity_type: "app_settings",
          entity_id: "club_identity",
          details: patch as Record<string, unknown>,
          created_at: new Date().toISOString(),
        };
        set({
          settings: { ...state.settings, ...patch },
          auditLogs: [log, ...state.auditLogs],
        });
      },

      resetDemoState: () =>
        set({
          currentMemberId: "mem-founder-anwesha",
          activeViewMode: "admin",
          members: SEED_MEMBERS,
          verticals: SEED_VERTICALS,
          projects: SEED_PROJECTS,
          tasks: SEED_TASKS,
          categories: SEED_CATEGORIES,
          transactions: SEED_TRANSACTIONS,
          disputes: SEED_DISPUTES,
          achievements: SEED_ACHIEVEMENTS,
          memberAchievements: SEED_MEMBER_ACHIEVEMENTS,
          announcements: SEED_ANNOUNCEMENTS,
          notifications: SEED_NOTIFICATIONS,
          auditLogs: SEED_AUDIT_LOGS,
          settings: SEED_SETTINGS,
          permissionOverrides: {},
        }),
    }),
    {
      name: "elektra-credits-store-v2",
      partialize: (state) => ({
        currentMemberId: state.currentMemberId,
        activeViewMode: state.activeViewMode,
        members: state.members,
        verticals: state.verticals,
        projects: state.projects,
        tasks: state.tasks,
        categories: state.categories,
        transactions: state.transactions,
        disputes: state.disputes,
        achievements: state.achievements,
        memberAchievements: state.memberAchievements,
        announcements: state.announcements,
        notifications: state.notifications,
        auditLogs: state.auditLogs,
        settings: state.settings,
        permissionOverrides: state.permissionOverrides,
      }),
    }
  )
);
