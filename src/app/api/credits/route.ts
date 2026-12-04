import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient, requirePermission } from "@/lib/supabase/admin";
import { resolveAwardStatus, validateBulkAward } from "@/lib/credits";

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

    if (body.action === "bulk_award") {
      const auth = await requirePermission("credits.award");
      if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

      const check = validateBulkAward(
        {
          memberIds: Array.isArray(body.memberIds) ? body.memberIds : [],
          amount: Number(body.amount),
          reason: String(body.reason ?? ""),
        },
        auth.actor.id
      );
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }

      const { data: targetMembers, error: memErr } = await admin
        .from("members")
        .select("id, primary_vertical_id, status")
        .in("id", check.memberIds);

      if (memErr) {
        return NextResponse.json({ error: memErr.message }, { status: 400 });
      }
      const memberMap = new Map(
        (targetMembers || []).map((m) => [m.id, m])
      );
      const allValid = check.memberIds.every((id) => {
        const m = memberMap.get(id);
        return Boolean(m && m.status === "active");
      });
      if (!allValid) {
        return NextResponse.json(
          { error: "One or more selected members cannot receive credits." },
          { status: 400 }
        );
      }

      const { data: policyRow } = await admin
        .from("app_settings")
        .select("value")
        .eq("key", "award_policy")
        .single();
      const threshold = Number(
        (policyRow?.value as { founder_approval_threshold?: number } | null)
          ?.founder_approval_threshold ?? 50
      );
      const txStatus = resolveAwardStatus(
        check.amount,
        auth.actor.role_level,
        threshold
      );

      const txRows = check.memberIds.map((id) => ({
        member_id: id,
        vertical_id: memberMap.get(id)?.primary_vertical_id ?? null,
        category_id: null,
        project_id: null,
        task_id: null,
        amount: check.amount,
        tx_type: "award" as const,
        status: txStatus,
        reason: check.reason,
        evidence_url: null,
        awarded_by: auth.actor.id,
      }));

      const { error: txErr } = await admin.from("credit_transactions").insert(txRows);
      if (txErr) return NextResponse.json({ error: txErr.message }, { status: 400 });

      const notifTitle =
        txStatus === "approved"
          ? `+${check.amount} SC Awarded`
          : `+${check.amount} SC Pending Founder Approval`;
      const notifRows = check.memberIds.map((id) => ({
        member_id: id,
        event_type: "credits_awarded",
        title: notifTitle,
        message: `${auth.actor.full_name}: ${check.reason}`,
        link: "/credits",
      }));
      await admin.from("notifications").insert(notifRows);

      if (txStatus === "approved") {
        await Promise.all(check.memberIds.map((id) => syncAutoBadges(admin, id)));
      }

      return NextResponse.json({
        ok: true,
        count: check.memberIds.length,
        status: txStatus,
      });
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

    const roundedAmount = Math.round(Number(body.amount || 0));
    const { data: policyRow } = await admin
      .from("app_settings")
      .select("value")
      .eq("key", "award_policy")
      .single();
    const threshold = Number(
      (policyRow?.value as { founder_approval_threshold?: number } | null)
        ?.founder_approval_threshold ?? 50
    );
    const txStatus = resolveAwardStatus(roundedAmount, auth.actor.role_level, threshold);
    const { error } = await admin.from("credit_transactions").insert({
      member_id: body.memberId,
      vertical_id: body.verticalId || null,
      category_id: body.categoryId || null,
      project_id: body.projectId || null,
      task_id: body.taskId || null,
      amount: roundedAmount,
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
