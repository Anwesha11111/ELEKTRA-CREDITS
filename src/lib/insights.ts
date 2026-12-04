import type { CreditTransaction, Member } from "@/types/elektra";

export interface AdminAwardRecipient {
  member: Member;
  total: number;
  count: number;
}

export interface AdminAwardSummary {
  admin: Member;
  totalAwarded: number;
  txCount: number;
  recipients: AdminAwardRecipient[];
}

export interface PointBreakdownRow {
  txId: string;
  date: string;
  reason: string;
  amount: number;
  awardedByName: string;
  type: "award" | "adjustment";
}

export interface PointBreakdown {
  total: number;
  awards: { count: number; total: number };
  adjustments: { count: number; total: number };
  rows: PointBreakdownRow[];
}

export interface InactiveMember {
  member: Member;
  idleDays: number;
}

/**
 * Summarizes approved `award` transactions grouped by awarding admin,
 * sorted by totalAwarded descending then admin name.
 */
export function computeAdminAwardSummary(
  members: Member[],
  transactions: CreditTransaction[]
): AdminAwardSummary[] {
  const memberById = new Map<string, Member>();
  for (const m of members) {
    memberById.set(m.id, m);
  }

  const adminMap = new Map<
    string,
    {
      admin: Member;
      totalAwarded: number;
      txCount: number;
      recipientMap: Map<string, AdminAwardRecipient>;
    }
  >();

  for (const tx of transactions) {
    if (tx.tx_type !== "award" || tx.status !== "approved") continue;
    const admin = memberById.get(tx.awarded_by);
    if (!admin) continue;
    const recipient = memberById.get(tx.member_id);
    if (!recipient) continue;

    let entry = adminMap.get(admin.id);
    if (!entry) {
      entry = {
        admin,
        totalAwarded: 0,
        txCount: 0,
        recipientMap: new Map(),
      };
      adminMap.set(admin.id, entry);
    }

    entry.totalAwarded += tx.amount;
    entry.txCount += 1;

    const recEntry = entry.recipientMap.get(recipient.id);
    if (recEntry) {
      recEntry.total += tx.amount;
      recEntry.count += 1;
    } else {
      entry.recipientMap.set(recipient.id, {
        member: recipient,
        total: tx.amount,
        count: 1,
      });
    }
  }

  const summaries: AdminAwardSummary[] = [];
  for (const entry of adminMap.values()) {
    const recipients = Array.from(entry.recipientMap.values()).sort(
      (a, b) =>
        b.total - a.total ||
        a.member.full_name.localeCompare(b.member.full_name)
    );
    summaries.push({
      admin: entry.admin,
      totalAwarded: entry.totalAwarded,
      txCount: entry.txCount,
      recipients,
    });
  }

  return summaries.sort(
    (a, b) =>
      b.totalAwarded - a.totalAwarded ||
      a.admin.full_name.localeCompare(b.admin.full_name)
  );
}

/**
 * Computes a member's approved ledger breakdown (awards + adjustments),
 * sorted newest first. Total equals computeMemberBalance().totalCredits.
 */
export function computeMemberPointBreakdown(
  memberId: string,
  transactions: CreditTransaction[],
  members: Member[]
): PointBreakdown {
  const memberById = new Map<string, Member>();
  for (const m of members) {
    memberById.set(m.id, m);
  }

  const approved = transactions
    .filter((tx) => tx.member_id === memberId && tx.status === "approved")
    .sort((a, b) => (b.created_at > a.created_at ? 1 : b.created_at < a.created_at ? -1 : 0));

  let total = 0;
  let awardCount = 0;
  let awardTotal = 0;
  let adjCount = 0;
  let adjTotal = 0;
  const rows: PointBreakdownRow[] = [];

  for (const tx of approved) {
    total += tx.amount;
    if (tx.tx_type === "award") {
      awardCount += 1;
      awardTotal += tx.amount;
    } else {
      adjCount += 1;
      adjTotal += tx.amount;
    }

    const awarder = memberById.get(tx.awarded_by);
    rows.push({
      txId: tx.id,
      date: tx.created_at,
      reason: tx.reason,
      amount: tx.amount,
      awardedByName: awarder ? awarder.full_name : "Unknown",
      type: tx.tx_type,
    });
  }

  return {
    total,
    awards: { count: awardCount, total: awardTotal },
    adjustments: { count: adjCount, total: adjTotal },
    rows,
  };
}

/**
 * Returns members who are `inactive` or `active` with idleDays > thresholdDays,
 * excluding alumni and suspended members, sorted by idleDays descending.
 */
export function computeInactiveMembers(
  members: Member[],
  now: Date,
  thresholdDays: number
): InactiveMember[] {
  const nowMs = now.getTime();
  const result: InactiveMember[] = [];

  for (const m of members) {
    if (m.status === "alumni" || m.status === "suspended") continue;
    const lastMs = new Date(m.last_active_at).getTime();
    const idleDays = Math.floor((nowMs - lastMs) / 86400000);
    if (m.status === "inactive" || (m.status === "active" && idleDays > thresholdDays)) {
      result.push({ member: m, idleDays });
    }
  }

  return result.sort((a, b) => b.idleDays - a.idleDays);
}

/**
 * Core team means active members with role_level <= 3 (Founder, Club Head, Core Team).
 */
export function isCoreTeam(m: Member): boolean {
  return m.status === "active" && m.role_level <= 3;
}
