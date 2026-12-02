import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient, requirePermission } from "@/lib/supabase/admin";
import { RoleSlug } from "@/types/elektra";

export async function POST(req: NextRequest) {
  const auth = await requirePermission("members.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const admin = createAdminSupabaseClient();
    const { data: roles } = await admin.from("roles").select("id, slug");
    const roleMap = new Map((roles || []).map((r) => [r.slug as RoleSlug, r.id as string]));

    // Bulk CSV / Excel import
    if (body.action === "bulk_import" && Array.isArray(body.rows)) {
      let imported = 0;
      let skipped = 0;

      for (let i = 0; i < body.rows.length; i++) {
        const row = body.rows[i];
        const email = String(row.email || "").trim().toLowerCase();
        const fullName = String(row.full_name || "").trim();
        if (!email || !fullName) {
          skipped++;
          continue;
        }
        const roleId = roleMap.get((row.role_slug as RoleSlug) || "member") || roleMap.get("member")!;
        const code =
          row.member_code ||
          `ELK-2026-${String(Date.now()).slice(-4)}${String(i).padStart(2, "0")}`;

        const { error: insErr } = await admin.from("members").insert({
          member_code: code,
          full_name: fullName,
          usn: row.usn || null,
          email,
          phone: row.phone || null,
          role_id: roleId,
          designation: row.designation || "Member",
          primary_vertical_id: row.primary_vertical_id || null,
          status: row.status || "active",
          is_newcomer: row.is_newcomer ?? true,
        });
        if (insErr) {
          skipped++;
        } else {
          imported++;
        }
      }

      await admin.from("audit_logs").insert({
        actor_member_id: auth.actor.id,
        action: "members_bulk_imported",
        entity_type: "member",
        entity_id: "bulk",
        details: { imported, skipped },
      });

      return NextResponse.json({ ok: true, imported, skipped });
    }

    // Single invite-only member creation
    const email = String(body.email || "").trim().toLowerCase();
    const fullName = String(body.full_name || "").trim();
    if (!email || !fullName) {
      return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
    }

    let authUserId: string | null = null;
    const { data: inviteData } = await admin.auth.admin.inviteUserByEmail(email);
    if (inviteData?.user) {
      authUserId = inviteData.user.id;
    }

    const roleId = roleMap.get((body.role_slug as RoleSlug) || "member") || roleMap.get("member")!;
    const { data: inserted, error } = await admin
      .from("members")
      .insert({
        auth_user_id: authUserId,
        member_code: body.member_code,
        full_name: fullName,
        usn: body.usn || null,
        email,
        phone: body.phone || null,
        role_id: roleId,
        designation: body.designation || "Member",
        primary_vertical_id: body.primary_vertical_id || null,
        status: "active",
        is_newcomer: Boolean(body.is_newcomer),
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await admin.from("audit_logs").insert({
      actor_member_id: auth.actor.id,
      action: "member_created",
      entity_type: "member",
      entity_id: inserted.id,
      details: { full_name: fullName, email, role_slug: body.role_slug || "member" },
    });

    return NextResponse.json({ ok: true, member: inserted });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save member" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission("members.manage");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const admin = createAdminSupabaseClient();
    const memberId = String(body.memberId || "");
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (body.status) patch.status = body.status;
    if (body.primary_vertical_id) patch.primary_vertical_id = body.primary_vertical_id;
    if (body.designation) patch.designation = body.designation;
    if (body.role_slug) {
      const { data: r } = await admin
        .from("roles")
        .select("id")
        .eq("slug", body.role_slug)
        .single();
      if (r) patch.role_id = r.id;
    }

    const { error } = await admin.from("members").update(patch).eq("id", memberId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await admin.from("audit_logs").insert({
      actor_member_id: auth.actor.id,
      action: body.status ? "member_status_updated" : "member_updated",
      entity_type: "member",
      entity_id: memberId,
      details: patch,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
