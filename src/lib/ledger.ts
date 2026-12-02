import { CreditTransaction, Member } from "@/types/elektra";
import { isSameMonth, isSameQuarter } from "@/lib/utils";

export interface MemberBalanceSummary {
  memberId: string;
  totalCredits: number;
  monthlyCredits: number;
  quarterlyCredits: number;
  approvedTxCount: number;
  lastCreditAt: string | null;
}

export interface LeaderboardEntry {
  rank: number;
  previousRank: number;
  rankDelta: number; // positive = moved up
  member: Member;
  score: number;
  totalCredits: number;
  monthlyCredits: number;
  quarterlyCredits: number;
}

/**
 * Computes member credit balances strictly from approved immutable ledger records.
 */
export function computeMemberBalance(
  memberId: string,
  transactions: CreditTransaction[],
  refDate = new Date()
): MemberBalanceSummary {
  const approved = transactions.filter(
    (t) => t.member_id === memberId && t.status === "approved"
  );

  let totalCredits = 0;
  let monthlyCredits = 0;
  let quarterlyCredits = 0;
  let lastCreditAt: string | null = null;

  for (const tx of approved) {
    totalCredits += tx.amount;
    if (isSameMonth(tx.created_at, refDate)) {
      monthlyCredits += tx.amount;
    }
    if (isSameQuarter(tx.created_at, refDate)) {
      quarterlyCredits += tx.amount;
    }
    if (!lastCreditAt || tx.created_at > lastCreditAt) {
      lastCreditAt = tx.created_at;
    }
  }

  return {
    memberId,
    totalCredits,
    monthlyCredits,
    quarterlyCredits,
    approvedTxCount: approved.length,
    lastCreditAt,
  };
}

export type LeaderboardMode =
  | "overall"
  | "monthly"
  | "quarterly"
  | "vertical"
  | "project"
  | "newcomers";

export function computeLeaderboard(
  members: Member[],
  transactions: CreditTransaction[],
  options: {
    mode: LeaderboardMode;
    verticalId?: string;
    projectId?: string;
    refDate?: Date;
  }
): LeaderboardEntry[] {
  const refDate = options.refDate ?? new Date();
  const prevMonthRef = new Date(refDate.getFullYear(), refDate.getMonth() - 1, 15);

  const eligible = members.filter((m) => {
    if (m.status === "suspended") return false;
    if (options.mode === "vertical" && options.verticalId) {
      return m.primary_vertical_id === options.verticalId;
    }
    if (options.mode === "newcomers") {
      return m.is_newcomer;
    }
    return true;
  });

  const scored = eligible.map((member) => {
    const bal = computeMemberBalance(member.id, transactions, refDate);

    let score = bal.totalCredits;
    if (options.mode === "monthly") score = bal.monthlyCredits;
    if (options.mode === "quarterly") score = bal.quarterlyCredits;
    if (options.mode === "project" && options.projectId) {
      score = transactions
        .filter(
          (t) =>
            t.member_id === member.id &&
            t.status === "approved" &&
            t.project_id === options.projectId
        )
        .reduce((acc, t) => acc + t.amount, 0);
    }

    // Historical score up to previous month to derive rank movement indicator
    const prevScore = transactions
      .filter(
        (t) =>
          t.member_id === member.id &&
          t.status === "approved" &&
          new Date(t.created_at) <= prevMonthRef &&
          (options.mode !== "project" || t.project_id === options.projectId)
      )
      .reduce((acc, t) => acc + t.amount, 0);

    return {
      member,
      score,
      prevScore,
      totalCredits: bal.totalCredits,
      monthlyCredits: bal.monthlyCredits,
      quarterlyCredits: bal.quarterlyCredits,
    };
  });

  const prevSorted = [...scored].sort(
    (a, b) => b.prevScore - a.prevScore || a.member.full_name.localeCompare(b.member.full_name)
  );
  const prevRankMap = new Map<string, number>();
  prevSorted.forEach((item, idx) => prevRankMap.set(item.member.id, idx + 1));

  const currentSorted = [...scored].sort(
    (a, b) =>
      b.score - a.score ||
      b.totalCredits - a.totalCredits ||
      a.member.full_name.localeCompare(b.member.full_name)
  );

  return currentSorted.map((item, idx) => {
    const rank = idx + 1;
    const previousRank = prevRankMap.get(item.member.id) ?? rank;
    return {
      rank,
      previousRank,
      rankDelta: previousRank - rank,
      member: item.member,
      score: item.score,
      totalCredits: item.totalCredits,
      monthlyCredits: item.monthlyCredits,
      quarterlyCredits: item.quarterlyCredits,
    };
  });
}
