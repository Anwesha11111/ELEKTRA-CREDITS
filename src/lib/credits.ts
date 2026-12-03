export interface BulkAwardInput {
  memberIds: string[];
  amount: number;
  reason: string;
}

export type BulkAwardCheck =
  | { ok: true; memberIds: string[]; amount: number; reason: string }
  | { ok: false; error: string };

/**
 * Validates a bulk credit award submission: deduplicates recipients,
 * rejects self-awards, ensures positive rounded amount, and requires a >=5-char reason.
 */
export function validateBulkAward(
  input: BulkAwardInput,
  actorId: string
): BulkAwardCheck {
  const uniqueIds = Array.from(new Set(input.memberIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { ok: false, error: "Select at least one member." };
  }
  if (uniqueIds.includes(actorId)) {
    return { ok: false, error: "You cannot award Skill Credits to yourself." };
  }
  const rounded = Math.round(Number(input.amount));
  if (!Number.isFinite(rounded) || rounded <= 0) {
    return { ok: false, error: "Credit award amount must be greater than 0." };
  }
  const trimmedReason = (input.reason ?? "").trim();
  if (trimmedReason.length < 5) {
    return {
      ok: false,
      error: "A clear contribution justification (min 5 chars) is required.",
    };
  }
  return {
    ok: true,
    memberIds: uniqueIds,
    amount: rounded,
    reason: trimmedReason,
  };
}

/**
 * Founders (role_level 1) are never gated. Non-founders need founder approval
 * when amount is strictly above threshold.
 */
export function resolveAwardStatus(
  amount: number,
  actorRoleLevel: number,
  threshold: number
): "approved" | "pending_approval" {
  if (actorRoleLevel === 1) return "approved";
  return amount > threshold ? "pending_approval" : "approved";
}

/**
 * Returns a new Set with visibleIds added (checked=true) or removed (checked=false),
 * preserving any hidden selections.
 */
export function toggleVisible(
  selected: ReadonlySet<string>,
  visibleIds: string[],
  checked: boolean
): Set<string> {
  const next = new Set(selected);
  for (const id of visibleIds) {
    if (checked) {
      next.add(id);
    } else {
      next.delete(id);
    }
  }
  return next;
}
