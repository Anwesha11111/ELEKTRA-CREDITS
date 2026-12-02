import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient, requirePermission } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  const auth = await requirePermission("projects.manage");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const admin = createAdminSupabaseClient();

    const { data: proj, error } = await admin
      .from("projects")
      .insert({
        name: String(body.name || "").trim(),
        description: String(body.description || "").trim(),
        category: String(body.category || "Engineering"),
        status: body.status || "active",
        leader_member_id: body.leader_member_id || auth.actor.id,
        start_date: body.start_date || new Date().toISOString().slice(0, 10),
        expected_completion_date: body.expected_completion_date || null,
        milestones: body.milestones || [],
        resources: body.resources || [],
        created_by: auth.actor.id,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    for (const vid of body.vertical_ids || []) {
      await admin.from("project_verticals").insert({ project_id: proj.id, vertical_id: vid });
    }
    for (const mid of body.member_ids || []) {
      await admin.from("project_members").insert({ project_id: proj.id, member_id: mid });
    }

    return NextResponse.json({ ok: true, project: proj });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Project creation failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission("projects.manage");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const admin = createAdminSupabaseClient();
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.status) patch.status = body.status;
  if (body.milestones) patch.milestones = body.milestones;

  const { error } = await admin.from("projects").update(patch).eq("id", body.projectId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
