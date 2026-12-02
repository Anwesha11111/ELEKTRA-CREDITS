import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient, getAuthenticatedActor, requirePermission } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  const ctx = await getAuthenticatedActor();
  if (!ctx.member) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const admin = createAdminSupabaseClient();
  const { error } = await admin.from("credit_disputes").insert({
    transaction_id: body.transactionId || null,
    member_id: ctx.member.id,
    reason: String(body.reason || "").trim(),
    evidence_url: body.evidenceUrl || null,
    status: "open",
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission("credits.adjust");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const admin = createAdminSupabaseClient();
  const { data: dispute } = await admin
    .from("credit_disputes")
    .select("*")
    .eq("id", body.disputeId)
    .single();

  if (!dispute) return NextResponse.json({ error: "Dispute not found" }, { status: 404 });

  const { error } = await admin
    .from("credit_disputes")
    .update({
      status: body.decision,
      resolution_notes: body.notes,
      resolved_by: auth.actor.id,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", body.disputeId);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (body.decision === "resolved_approved" && body.adjustmentAmount > 0) {
    const { data: target } = await admin
      .from("members")
      .select("primary_vertical_id")
      .eq("id", dispute.member_id)
      .single();

    await admin.from("credit_transactions").insert({
      member_id: dispute.member_id,
      vertical_id: target?.primary_vertical_id ?? null,
      amount: Math.round(Number(body.adjustmentAmount)),
      tx_type: "award",
      status: "approved",
      reason: `Dispute resolved (#${dispute.id}): ${body.notes}`,
      evidence_url: dispute.evidence_url,
      parent_transaction_id: dispute.transaction_id,
      awarded_by: auth.actor.id,
    });
  }

  await admin.from("audit_logs").insert({
    actor_member_id: auth.actor.id,
    action: "dispute_resolved",
    entity_type: "credit_dispute",
    entity_id: body.disputeId,
    details: { decision: body.decision, notes: body.notes },
  });

  return NextResponse.json({ ok: true });
}
