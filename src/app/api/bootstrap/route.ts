import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { hasPermission } from "@/lib/rbac";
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
  NotificationItem,
  PermissionCode,
  Project,
  RoleSlug,
  Task,
  Vertical,
} from "@/types/elektra";
import { SEED_SETTINGS } from "@/data/seed";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, schemaReady: false });
  }

  try {
    const admin = createAdminSupabaseClient();

    // Probe schema existence
    const { data: rolesRows, error: rolesErr } = await admin
      .from("roles")
      .select("id, slug, level");

    if (rolesErr) {
      return NextResponse.json({
        configured: true,
        schemaReady: false,
        message: rolesErr.message,
      });
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const [
      { data: memberRows },
      { data: verticalRows },
      { data: projectRows },
      { data: projVertRows },
      { data: projMemRows },
      { data: taskRows },
      { data: taskAssignRows },
      { data: taskSubRows },
      { data: catRows },
      { data: txRows },
      { data: disputeRows },
      { data: achRows },
      { data: memAchRows },
      { data: annRows },
      { data: notifRows },
      { data: auditRows },
      { data: settingRows },
      { data: overrideRows },
    ] = await Promise.all([
      admin.from("members").select("*").order("created_at", { ascending: false }),
      admin.from("verticals").select("*").order("name"),
      admin.from("projects").select("*").order("created_at", { ascending: false }),
      admin.from("project_verticals").select("*"),
      admin.from("project_members").select("*"),
      admin.from("tasks").select("*").order("created_at", { ascending: false }),
      admin.from("task_assignments").select("*"),
      admin.from("task_submissions").select("*").order("submitted_at", { ascending: false }),
      admin.from("credit_categories").select("*").order("default_credits"),
      admin.from("credit_transactions").select("*").order("created_at", { ascending: false }),
      admin.from("credit_disputes").select("*").order("created_at", { ascending: false }),
      admin.from("achievements").select("*"),
      admin.from("member_achievements").select("*").order("awarded_at", { ascending: false }),
      admin.from("announcements").select("*").order("created_at", { ascending: false }),
      admin.from("notifications").select("*").order("created_at", { ascending: false }),
      admin.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(200),
      admin.from("app_settings").select("*"),
      admin.from("member_permission_overrides").select("member_id, granted, permissions:permission_id(code)"),
    ]);

    const roleById = new Map<string, { slug: RoleSlug; level: 1 | 2 | 3 | 4 | 5 }>();
    for (const r of rolesRows || []) {
      roleById.set(r.id, { slug: r.slug as RoleSlug, level: r.level as 1 | 2 | 3 | 4 | 5 });
    }

    const permissionOverrides: Record<string, Partial<Record<PermissionCode, boolean>>> = {};
    for (const ov of overrideRows || []) {
      const code = (ov.permissions as unknown as { code: PermissionCode } | null)?.code;
      if (!code) continue;
      if (!permissionOverrides[ov.member_id]) permissionOverrides[ov.member_id] = {};
      permissionOverrides[ov.member_id][code] = ov.granted;
    }

    const rawMembers = memberRows || [];
    const authMemberRow = user
      ? rawMembers.find((m) => m.auth_user_id === user.id) ?? null
      : null;

    const currentMember: Member | null = authMemberRow
      ? {
          id: authMemberRow.id,
          member_code: authMemberRow.member_code,
          full_name: authMemberRow.full_name,
          usn: authMemberRow.usn,
          email: authMemberRow.email,
          phone: authMemberRow.phone,
          photo_url: authMemberRow.photo_url,
          role_slug: roleById.get(authMemberRow.role_id)?.slug ?? "member",
          role_level: roleById.get(authMemberRow.role_id)?.level ?? 5,
          designation: authMemberRow.designation,
          primary_vertical_id: authMemberRow.primary_vertical_id,
          joining_date: authMemberRow.joining_date,
          status: authMemberRow.status,
          is_newcomer: authMemberRow.is_newcomer,
          last_active_at: authMemberRow.updated_at || authMemberRow.created_at,
        }
      : null;

    const canViewPII = hasPermission(
      currentMember,
      "members.view_sensitive",
      permissionOverrides
    );

    // Enforce privacy masking before returning member list to client
    const members: Member[] = rawMembers.map((m) => {
      const rInfo = roleById.get(m.role_id) ?? { slug: "member" as RoleSlug, level: 5 as const };
      const isSelf = currentMember?.id === m.id;
      return {
        id: m.id,
        member_code: m.member_code,
        full_name: m.full_name,
        usn: canViewPII || isSelf ? m.usn : null,
        email: canViewPII || isSelf ? m.email : "",
        phone: canViewPII || isSelf ? m.phone : null,
        photo_url: m.photo_url,
        role_slug: rInfo.slug,
        role_level: rInfo.level,
        designation: m.designation,
        primary_vertical_id: m.primary_vertical_id,
        joining_date: m.joining_date,
        status: m.status,
        is_newcomer: m.is_newcomer,
        last_active_at: m.updated_at || m.created_at,
      };
    });

    const verticals: Vertical[] = (verticalRows || []).map((v) => ({
      id: v.id,
      name: v.name,
      slug: v.slug,
      type: v.type,
      description: v.description || "",
      lead_member_id: v.lead_member_id,
    }));

    const projects: Project[] = (projectRows || []).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description || "",
      category: p.category || "Engineering",
      status: p.status,
      vertical_ids: (projVertRows || [])
        .filter((pv) => pv.project_id === p.id)
        .map((pv) => pv.vertical_id),
      leader_member_id: p.leader_member_id,
      member_ids: (projMemRows || [])
        .filter((pm) => pm.project_id === p.id)
        .map((pm) => pm.member_id),
      start_date: p.start_date || "",
      expected_completion_date: p.expected_completion_date || "",
      milestones: Array.isArray(p.milestones) ? p.milestones : [],
      resources: Array.isArray(p.resources) ? p.resources : [],
    }));

    const canSeeAllTasks =
      hasPermission(currentMember, "tasks.manage", permissionOverrides) ||
      hasPermission(currentMember, "tasks.review", permissionOverrides);
    const canViewAllCredits = hasPermission(
      currentMember,
      "credits.view_all",
      permissionOverrides
    );
    const canAdjustCredits = hasPermission(
      currentMember,
      "credits.adjust",
      permissionOverrides
    );

    const allTasks: Task[] = (taskRows || []).map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description || "",
      project_id: t.project_id,
      vertical_id: t.vertical_id,
      assignee_ids: (taskAssignRows || [])
        .filter((ta) => ta.task_id === t.id)
        .map((ta) => ta.member_id),
      priority: t.priority,
      status: t.status,
      start_date: t.start_date || "",
      deadline: t.deadline || "",
      expected_deliverables: t.expected_deliverables || "",
      suggested_credits: t.suggested_credits,
      assigned_by: t.assigned_by,
      reviewer_id: t.reviewer_id,
      submissions: (taskSubRows || [])
        .filter((s) => s.task_id === t.id)
        .map((s) => ({
          id: s.id,
          task_id: s.task_id,
          submitted_by: s.submitted_by,
          notes: s.notes || "",
          evidence_urls: Array.isArray(s.evidence_urls) ? s.evidence_urls : [],
          reviewer_id: s.reviewer_id,
          review_status: s.review_status,
          review_notes: s.review_notes,
          submitted_at: s.submitted_at,
          reviewed_at: s.reviewed_at,
        })),
      created_at: t.created_at,
    }));

    const tasks: Task[] = !currentMember
      ? []
      : canSeeAllTasks
        ? allTasks
        : allTasks.filter((t) => t.assignee_ids.includes(currentMember.id));

    const categories: CreditCategory[] = (catRows || []) as CreditCategory[];
    const rawTransactions: CreditTransaction[] = (txRows || []) as CreditTransaction[];
    const transactions: CreditTransaction[] = !currentMember
      ? rawTransactions
          .filter((t) => t.status === "approved")
          .map((t) => ({ ...t, reason: "", evidence_url: null }))
      : canViewAllCredits
        ? rawTransactions
        : rawTransactions
            .filter((t) => t.member_id === currentMember.id || t.status === "approved")
            .map((t) =>
              t.member_id === currentMember.id
                ? t
                : { ...t, reason: "", evidence_url: null }
            );
    const disputes: CreditDispute[] = !currentMember
      ? []
      : canAdjustCredits
        ? ((disputeRows || []) as CreditDispute[])
        : ((disputeRows || []) as CreditDispute[]).filter(
            (d) => d.member_id === currentMember.id
          );
    const achievements: Achievement[] = (achRows || []) as Achievement[];
    const memberAchievements: MemberAchievement[] = (memAchRows || []) as MemberAchievement[];
    const announcements: Announcement[] = (annRows || []) as Announcement[];
    const notifications: NotificationItem[] = ((notifRows || []) as NotificationItem[]).filter(
      (n) => !currentMember || n.member_id === currentMember.id
    );
    const canViewAudit = hasPermission(currentMember, "audit.view", permissionOverrides);
    const auditLogs: AuditLog[] = canViewAudit ? ((auditRows || []) as AuditLog[]) : [];

    const clubIdentityRow = settingRows?.find((s) => s.key === "club_identity")?.value as
      | Partial<ClubIdentitySettings>
      | undefined;
    const inactivityRow = settingRows?.find((s) => s.key === "inactivity_policy")?.value as
      | { days_threshold?: number }
      | undefined;
    const awardPolicyRow = settingRows?.find((s) => s.key === "award_policy")?.value as
      | { founder_approval_threshold?: number }
      | undefined;

    const settings: ClubIdentitySettings = {
      ...SEED_SETTINGS,
      ...(clubIdentityRow || {}),
      inactivityDaysThreshold:
        inactivityRow?.days_threshold ?? SEED_SETTINGS.inactivityDaysThreshold,
      founderApprovalThreshold:
        awardPolicyRow?.founder_approval_threshold ?? SEED_SETTINGS.founderApprovalThreshold,
    };

    const hasLinkedAuthAccount = rawMembers.some((m) => Boolean(m.auth_user_id));

    return NextResponse.json({
      configured: true,
      schemaReady: true,
      needsFirstFounder: !hasLinkedAuthAccount,
      mustChangePassword: Boolean(user?.user_metadata?.must_change_password),
      currentMemberId: currentMember?.id ?? null,
      members,
      verticals,
      projects,
      tasks,
      categories,
      transactions,
      disputes,
      achievements,
      memberAchievements,
      announcements,
      notifications,
      auditLogs,
      settings,
      permissionOverrides,
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        schemaReady: false,
        message: err instanceof Error ? err.message : "Failed to connect to Supabase",
      },
      { status: 500 }
    );
  }
}
