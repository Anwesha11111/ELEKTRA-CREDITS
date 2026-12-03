import { describe, it, expect } from "vitest";
import {
  computeAdminAwardSummary,
  computeMemberPointBreakdown,
  computeInactiveMembers,
  isCoreTeam,
} from "@/lib/insights";
import { computeMemberBalance } from "@/lib/ledger";
import type { CreditTransaction, Member } from "@/types/elektra";

function mkMember(id: string, overrides: Partial<Member> = {}): Member {
  return {
    id,
    member_code: `EK-${id}`,
    full_name: `Member ${id}`,
    usn: null,
    email: `${id}@elektra.club`,
    phone: null,
    photo_url: null,
    role_slug: "member",
    role_level: 5,
    designation: "Member",
    primary_vertical_id: "v-tech",
    joining_date: "2025-01-01",
    status: "active",
    is_newcomer: false,
    last_active_at: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

let txSeq = 1;
function mkTx(overrides: Partial<CreditTransaction> = {}): CreditTransaction {
  return {
    id: `tx-${txSeq++}`,
    member_id: "m1",
    vertical_id: "v-tech",
    category_id: null,
    project_id: null,
    task_id: null,
    tx_type: "award",
    amount: 10,
    reason: "Helped with event",
    evidence_url: null,
    parent_transaction_id: null,
    awarded_by: "admin1",
    status: "approved",
    created_at: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("computeAdminAwardSummary", () => {
  it("groups by awarded_by, excludes adjustments/pending/rejected, skips unknown awarders", () => {
    const admin1 = mkMember("admin1", { full_name: "Alice", role_level: 1, role_slug: "founder" });
    const admin2 = mkMember("admin2", { full_name: "Bob", role_level: 2, role_slug: "club_head" });
    const m1 = mkMember("m1", { full_name: "Charlie" });
    const m2 = mkMember("m2", { full_name: "Diana" });

    const members = [admin1, admin2, m1, m2];
    const txs: CreditTransaction[] = [
      mkTx({ awarded_by: "admin1", member_id: "m1", amount: 20 }),
      mkTx({ awarded_by: "admin1", member_id: "m1", amount: 20 }),
      mkTx({ awarded_by: "admin1", member_id: "m2", amount: 15 }),
      mkTx({ awarded_by: "admin2", member_id: "m2", amount: 60 }),
      // excluded
      mkTx({ awarded_by: "admin1", member_id: "m1", amount: -10, tx_type: "adjustment" }),
      mkTx({ awarded_by: "admin1", member_id: "m1", amount: 100, status: "pending_approval" }),
      mkTx({ awarded_by: "admin1", member_id: "m1", amount: 100, status: "rejected" }),
      mkTx({ awarded_by: "ghost", member_id: "m1", amount: 50 }),
    ];

    const summary = computeAdminAwardSummary(members, txs);
    expect(summary).toHaveLength(2);
    // sorted by totalAwarded desc: admin2 (60) then admin1 (55)
    expect(summary[0].admin.id).toBe("admin2");
    expect(summary[0].totalAwarded).toBe(60);
    expect(summary[0].txCount).toBe(1);

    expect(summary[1].admin.id).toBe("admin1");
    expect(summary[1].totalAwarded).toBe(55);
    expect(summary[1].txCount).toBe(3);
    expect(summary[1].recipients).toHaveLength(2);
    // m1 has 40 (2 txs), m2 has 15 (1 tx)
    expect(summary[1].recipients[0]).toEqual({ member: m1, total: 40, count: 2 });
    expect(summary[1].recipients[1]).toEqual({ member: m2, total: 15, count: 1 });
  });

  it("sorts ties by name", () => {
    const a = mkMember("a", { full_name: "Zara" });
    const b = mkMember("b", { full_name: "Aaron" });
    const m1 = mkMember("m1");
    const txs = [
      mkTx({ awarded_by: "a", member_id: "m1", amount: 10 }),
      mkTx({ awarded_by: "b", member_id: "m1", amount: 10 }),
    ];
    const summary = computeAdminAwardSummary([a, b, m1], txs);
    expect(summary.map((s) => s.admin.id)).toEqual(["b", "a"]);
  });
});

describe("computeMemberPointBreakdown", () => {
  it("counts approved rows only, matches computeMemberBalance, sorts newest first, handles unknown awarder", () => {
    const admin1 = mkMember("admin1", { full_name: "Alice" });
    const m1 = mkMember("m1");
    const txs: CreditTransaction[] = [
      mkTx({
        id: "t1",
        member_id: "m1",
        tx_type: "award",
        amount: 50,
        awarded_by: "admin1",
        reason: "Older award",
        created_at: "2026-11-01T10:00:00.000Z",
      }),
      mkTx({
        id: "t2",
        member_id: "m1",
        tx_type: "adjustment",
        amount: -10,
        awarded_by: "unknown-id",
        reason: "Penalty",
        created_at: "2026-12-01T10:00:00.000Z",
      }),
      mkTx({
        id: "t3",
        member_id: "m1",
        tx_type: "award",
        amount: 100,
        status: "pending_approval",
        created_at: "2026-12-02T10:00:00.000Z",
      }),
    ];

    const breakdown = computeMemberPointBreakdown("m1", txs, [admin1, m1]);
    expect(breakdown.total).toBe(40);
    expect(breakdown.total).toBe(computeMemberBalance("m1", txs).totalCredits);
    expect(breakdown.awards).toEqual({ count: 1, total: 50 });
    expect(breakdown.adjustments).toEqual({ count: 1, total: -10 });
    expect(breakdown.rows).toHaveLength(2);
    expect(breakdown.rows[0].txId).toBe("t2");
    expect(breakdown.rows[0].awardedByName).toBe("Unknown");
    expect(breakdown.rows[1].txId).toBe("t1");
    expect(breakdown.rows[1].awardedByName).toBe("Alice");
  });
});

describe("computeInactiveMembers", () => {
  it("includes inactive status and active members idle > thresholdDays, excludes alumni/suspended, sorts idleDays desc", () => {
    const now = new Date("2026-12-31T00:00:00.000Z");
    const exact30 = mkMember("m1", { status: "active", last_active_at: "2026-12-01T00:00:00.000Z" });
    const idle31 = mkMember("m2", { status: "active", last_active_at: "2026-11-30T00:00:00.000Z" });
    const inactive5 = mkMember("m3", { status: "inactive", last_active_at: "2026-12-26T00:00:00.000Z" });
    const alumni = mkMember("m4", { status: "alumni", last_active_at: "2025-01-01T00:00:00.000Z" });
    const suspended = mkMember("m5", { status: "suspended", last_active_at: "2025-01-01T00:00:00.000Z" });

    const res = computeInactiveMembers([exact30, idle31, inactive5, alumni, suspended], now, 30);
    expect(res.map((r) => r.member.id)).toEqual(["m2", "m3"]);
    expect(res[0].idleDays).toBe(31);
    expect(res[1].idleDays).toBe(5);
  });
});

describe("isCoreTeam", () => {
  it("returns true for active role_level 1..3 and false otherwise", () => {
    expect(isCoreTeam(mkMember("1", { role_level: 1, status: "active" }))).toBe(true);
    expect(isCoreTeam(mkMember("2", { role_level: 2, status: "active" }))).toBe(true);
    expect(isCoreTeam(mkMember("3", { role_level: 3, status: "active" }))).toBe(true);
    expect(isCoreTeam(mkMember("4", { role_level: 4, status: "active" }))).toBe(false);
    expect(isCoreTeam(mkMember("5", { role_level: 5, status: "active" }))).toBe(false);
    expect(isCoreTeam(mkMember("6", { role_level: 3, status: "inactive" }))).toBe(false);
  });
});
