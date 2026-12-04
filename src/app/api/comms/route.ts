import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient, getAuthenticatedActor, requirePermission } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const admin = createAdminSupabaseClient();

    if (body.action === "publish_announcement") {
      const auth = await requirePermission("announcements.manage");
      if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

      const { data: ann, error } = await admin
        .from("announcements")
        .insert({
          title: body.title,
          description: body.description,
          priority: body.priority || "normal",
          target_scope: body.target_scope || "all",
          target_ids: body.target_ids || [],
          event_at: body.event_at || null,
          expires_at: body.expires_at || null,
          created_by: auth.actor.id,
        })
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      const { data: activeMembers } = await admin
        .from("members")
        .select("id, primary_vertical_id")
        .eq("status", "active");

      const recipients = (activeMembers || []).filter((m) => {
        if (ann.target_scope === "all") return true;
        if (ann.target_scope === "verticals")
          return (ann.target_ids || []).includes(m.primary_vertical_id);
        return (ann.target_ids || []).includes(m.id);
      });

      if (recipients.length > 0) {
        await admin.from("notifications").insert(
          recipients.map((m) => ({
            member_id: m.id,
            event_type: "announcement",
            title: ann.title,
            message: String(ann.description || "").slice(0, 120),
            link: "/announcements",
          }))
        );
      }

      return NextResponse.json({ ok: true });
    }

    if (body.action === "grant_achievement") {
      const auth = await requirePermission("achievements.award");
      if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

      const { error } = await admin.from("member_achievements").insert({
        member_id: body.memberId,
        achievement_id: body.achievementId,
        awarded_by: auth.actor.id,
        awarded_reason: body.reason || "Special recognition",
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "mark_notifications_read") {
      const ctx = await getAuthenticatedActor();
      if (!ctx.member) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      if (body.notifId) {
        await admin
          .from("notifications")
          .update({ is_read: true })
          .eq("id", body.notifId)
          .eq("member_id", ctx.member.id);
      } else {
        await admin
          .from("notifications")
          .update({ is_read: true })
          .eq("member_id", ctx.member.id);
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "toggle_permission_override") {
      const ctx = await getAuthenticatedActor();
      if (!ctx.member || ctx.member.role_level !== 1) {
        return NextResponse.json({ error: "Founders only" }, { status: 403 });
      }
      const { data: perm } = await admin
        .from("permissions")
        .select("id")
        .eq("code", body.permission)
        .single();
      if (!perm) return NextResponse.json({ error: "Permission not found" }, { status: 404 });

      if (body.value === null) {
        await admin
          .from("member_permission_overrides")
          .delete()
          .eq("member_id", body.targetMemberId)
          .eq("permission_id", perm.id);
      } else {
        await admin.from("member_permission_overrides").upsert(
          {
            member_id: body.targetMemberId,
            permission_id: perm.id,
            granted: Boolean(body.value),
            updated_by: ctx.member.id,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "member_id,permission_id" }
        );
      }

      await admin.from("audit_logs").insert({
        actor_member_id: ctx.member.id,
        action: "permission_override_updated",
        entity_type: "member",
        entity_id: body.targetMemberId,
        details: { permission: body.permission, value: body.value },
      });

      return NextResponse.json({ ok: true });
    }

    if (body.action === "update_vertical") {
      const auth = await requirePermission("verticals.manage");
      if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

      const { error } = await admin
        .from("verticals")
        .update({
          name: body.vertical.name,
          description: body.vertical.description,
          lead_member_id: body.vertical.lead_member_id || null,
        })
        .eq("id", body.vertical.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "update_category") {
      const ctx = await getAuthenticatedActor();
      if (!ctx.member || ctx.member.role_level > 2) {
        return NextResponse.json({ error: "Admins only" }, { status: 403 });
      }
      const { error } = await admin
        .from("credit_categories")
        .update(body.patch)
        .eq("id", body.catId);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "update_settings") {
      const ctx = await getAuthenticatedActor();
      if (!ctx.member || ctx.member.role_level !== 1) {
        return NextResponse.json({ error: "Founders only" }, { status: 403 });
      }
      if (typeof body.patch?.inactivityDaysThreshold === "number") {
        await admin.from("app_settings").upsert({
          key: "inactivity_policy",
          value: { days_threshold: body.patch.inactivityDaysThreshold, auto_penalize: false },
          updated_by: ctx.member.id,
          updated_at: new Date().toISOString(),
        });
      }
      if (typeof body.patch?.founderApprovalThreshold === "number") {
        await admin.from("app_settings").upsert({
          key: "award_policy",
          value: { founder_approval_threshold: body.patch.founderApprovalThreshold },
          updated_by: ctx.member.id,
          updated_at: new Date().toISOString(),
        });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Request failed" },
      { status: 500 }
    );
  }
}
