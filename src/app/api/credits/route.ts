import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient, requirePermission } from "@/lib/supabase/admin";

async function syncAutoBadges(admin: ReturnType<typeof createAdminSupabaseClient>, memberId: string) {
  const [{ data: balRow }, { data: txCountRows }, { data: achs }, { data: existing }] =
    await Promise.all([
      admin.from("member_credit_balances").select("total_credits").eq("member_id", memberId).single(),
      admin
        .from("credit_transactions")
        .select("id")
        .eq("member_id", memberId)
        .eq("status", "approved"),
      admin.from("achievements").select("*").eq("is_auto", true).eq("is_active", true),
      admin.from("member_achievements").select("achievement_id").eq("member_id", memberId),
    ]);

  const owned = new Set((existing || []).map((e) => e.achievement_id));
  const totalCredits = balRow?.total_credits ?? 0;
  const txCount = (txCountRows || []).length;

  for (const ach of achs || []) {
    if (owned.has(ach.id)) continue;
    const hit =
      (ach.criteria_type === "tx_count" && txCount >= ach.criteria_threshold) ||
      (ach.criteria_type === "total_credits" && totalCredits >= ach.criteria_threshold);
    if (hit) {
      await admin.from("member_achievements").insert({
        member_id: memberId,
        achievement_id: ach.id,
        awarded_reason: `Auto-unlocked: ${ach.description}`,
      });
      await admin.from("notifications").insert({
        member_id: memberId,
        event_type: "achievement_earned",
        title: `Badge Unlocked: ${ach.name}`,
        message: ach.description,
        link: "/profile",
      });
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const admin = createAdminSupabaseClient();

    if (body.action === "adjust") {
      const auth = await requirePermission("credits.adjust");
      if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
      if (body.memberId === auth.actor.id) {
        return NextResponse.json({ error: "Cannot adjust your own ledger." }, { status: 400 });
      }
      const amt = -Math.abs(Math.round(Number(body.amount || 0)));
      if (amt >= 0) {
        return NextResponse.json({ error: "Adjustment deduction must be > 0." }, { status: 400 });
      }
      const { data: target } = await admin
        .from("members")
        .select("primary_vertical_id")
        .eq("id", body.memberId)
        .single();

      const { error } = await admin.from("credit_transactions").insert({
        member_id: body.memberId,
        vertical_id: target?.primary_vertical_id ?? null,
        amount: amt,
        tx_type: "adjustment",
        status: "approved",
        reason: String(body.reason || "").trim(),
        parent_transaction_id: body.parentTransactionId || null,
        awarded_by: auth.actor.id,
      });

      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await admin.from("notifications").insert({
        member_id: body.memberId,
        event_type: "credit_adjusted",
        title: `Credit Adjustment (${amt} SC)`,
        message: `${auth.actor.full_name}: ${body.reason}`,
        link: "/credits",
      });

      return NextResponse.json({ ok: true });
    }

    // Default: Award credits
    const auth = await requirePermission("credits.award");
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
    if (body.memberId === auth.actor.id) {
      return NextResponse.json(
        { error: "Members cannot award Skill Credits to themselves." },
        { status: 400 }
      );
    }

    let needsFounderApproval = false;
    if (body.categoryId && auth.actor.role_level > 1) {
      const { data: cat } = await admin
        .from("credit_categories")
        .select("requires_founder_approval")
        .eq("id", body.categoryId)
        .single();
      needsFounderApproval = Boolean(cat?.requires_founder_approval);
    }

    const txStatus = needsFounderApproval ? "pending_approval" : "approved";
    const { error } = await admin.from("credit_transactions").insert({
      member_id: body.memberId,
      vertical_id: body.verticalId || null,
      category_id: body.categoryId || null,
      project_id: body.projectId || null,
      task_id: body.taskId || null,
      amount: Math.round(Number(body.amount || 0)),
      tx_type: "award",
      status: txStatus,
      reason: String(body.reason || "").trim(),
      evidence_url: body.evidenceUrl || null,
      awarded_by: auth.actor.id,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await admin.from("notifications").insert({
      member_id: body.memberId,
      event_type: "credits_awarded",
      title:
        txStatus === "approved"
          ? `+${body.amount} SC Awarded`
          : `+${body.amount} SC Pending Founder Approval`,
      message: `${auth.actor.full_name}: ${body.reason}`,
      link: "/credits",
    });

    if (txStatus === "approved") {
      await syncAutoBadges(admin, body.memberId);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Credit operation failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission("credits.approve");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const admin = createAdminSupabaseClient();
    const { data: tx, error: fetchErr } = await admin
      .from("credit_transactions")
      .select("*")
      .eq("id", body.txId)
      .single();

    if (fetchErr || !tx) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    const { error } = await admin
      .from("credit_transactions")
      .update({ status: body.decision })
      .eq("id", body.txId);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await admin.from("audit_logs").insert({
      actor_member_id: auth.actor.id,
      action: `credit_${body.decision}`,
      entity_type: "credit_transaction",
      entity_id: body.txId,
      details: { member_id: tx.member_id, amount: tx.amount },
    });

    if (body.decision === "approved") {
      await syncAutoBadges(admin, tx.member_id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Review failed" },
      { status: 500 }
    );
  }
}
