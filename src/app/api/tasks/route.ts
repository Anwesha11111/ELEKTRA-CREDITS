import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient, getAuthenticatedActor, requirePermission } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const admin = createAdminSupabaseClient();

    if (body.action === "submit_evidence") {
      const ctx = await getAuthenticatedActor();
      if (!ctx.member) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

      const { data: task } = await admin
        .from("tasks")
        .select("*")
        .eq("id", body.taskId)
        .single();
      if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

      const { error: subErr } = await admin.from("task_submissions").insert({
        task_id: body.taskId,
        submitted_by: ctx.member.id,
        notes: String(body.notes || "").trim(),
        evidence_urls: Array.isArray(body.evidenceUrls) ? body.evidenceUrls : [],
        reviewer_id: task.reviewer_id,
        review_status: "pending",
      });
      if (subErr) return NextResponse.json({ error: subErr.message }, { status: 400 });

      await admin.from("tasks").update({ status: "submitted" }).eq("id", body.taskId);
      if (task.reviewer_id) {
        await admin.from("notifications").insert({
          member_id: task.reviewer_id,
          event_type: "task_submitted",
          title: "Task Submitted for Review",
          message: `${ctx.member.full_name} submitted '${task.title}'.`,
          link: "/tasks",
        });
      }
      return NextResponse.json({ ok: true });
    }

    // Create task
    const auth = await requirePermission("tasks.manage");
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const { data: created, error } = await admin
      .from("tasks")
      .insert({
        title: String(body.title || "").trim(),
        description: String(body.description || "").trim(),
        project_id: body.projectId || null,
        vertical_id: body.verticalId || null,
        priority: body.priority || "medium",
        status: "not_started",
        start_date: new Date().toISOString().slice(0, 10),
        deadline: body.deadline || null,
        expected_deliverables: String(body.expectedDeliverables || "").trim(),
        suggested_credits: Number(body.suggestedCredits || 10),
        assigned_by: auth.actor.id,
        reviewer_id: body.reviewerId || auth.actor.id,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    const assignees: string[] = Array.isArray(body.assigneeIds) ? body.assigneeIds : [];
    for (const mid of assignees) {
      await admin.from("task_assignments").insert({ task_id: created.id, member_id: mid });
      await admin.from("notifications").insert({
        member_id: mid,
        event_type: "task_assigned",
        title: `New Task Assigned: ${created.title}`,
        message: `Due ${created.deadline || "TBD"} · Suggested ${created.suggested_credits} SC`,
        link: "/tasks",
      });
    }

    return NextResponse.json({ ok: true, task: created });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Task operation failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const admin = createAdminSupabaseClient();

    if (body.action === "start") {
      const ctx = await getAuthenticatedActor();
      if (!ctx.member) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      await admin.from("tasks").update({ status: "in_progress" }).eq("id", body.taskId);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "review") {
      const auth = await requirePermission("tasks.review");
      if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

      const { data: task } = await admin.from("tasks").select("*").eq("id", body.taskId).single();
      const { data: sub } = await admin
        .from("task_submissions")
        .select("*")
        .eq("id", body.submissionId)
        .single();

      if (!task || !sub) {
        return NextResponse.json({ error: "Submission not found" }, { status: 404 });
      }

      const nextStatus = body.decision === "approved" ? "approved" : "revision_required";
      await admin.from("tasks").update({ status: nextStatus }).eq("id", task.id);
      await admin
        .from("task_submissions")
        .update({
          review_status: body.decision,
          review_notes: body.reviewNotes || "",
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", sub.id);

      if (body.decision === "approved") {
        const creditAmount = Number(body.awardCreditsAmount ?? task.suggested_credits ?? 0);
        if (creditAmount > 0 && sub.submitted_by !== auth.actor.id) {
          await admin.from("credit_transactions").insert({
            member_id: sub.submitted_by,
            vertical_id: task.vertical_id,
            project_id: task.project_id,
            task_id: task.id,
            amount: creditAmount,
            tx_type: "award",
            status: "approved",
            reason: `Approved task: ${task.title}`,
            evidence_url: sub.evidence_urls?.[0] ?? null,
            awarded_by: auth.actor.id,
          });
        }
        await admin.from("notifications").insert({
          member_id: sub.submitted_by,
          event_type: "task_approved",
          title: `Task Approved (+${creditAmount} SC)`,
          message: `${auth.actor.full_name} approved '${task.title}'.`,
          link: "/tasks",
        });
      } else {
        await admin.from("notifications").insert({
          member_id: sub.submitted_by,
          event_type: "task_revision_requested",
          title: `Revision Requested: ${task.title}`,
          message: body.reviewNotes || "Reviewer requested updates.",
          link: "/tasks",
        });
      }

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Task update failed" },
      { status: 500 }
    );
  }
}
