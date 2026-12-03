import { describe, it, expect } from "vitest";
import {
  validateBulkAward,
  resolveAwardStatus,
  toggleVisible,
} from "@/lib/credits";

describe("validateBulkAward", () => {
  it("deduplicates memberIds, rounds amount, trims reason", () => {
    const res = validateBulkAward(
      { memberIds: ["m1", "m2", "m1"], amount: 12.6, reason: "  Reel posting  " },
      "admin1"
    );
    expect(res).toEqual({
      ok: true,
      memberIds: ["m1", "m2"],
      amount: 13,
      reason: "Reel posting",
    });
  });

  it("rejects empty memberIds", () => {
    expect(
      validateBulkAward({ memberIds: [], amount: 10, reason: "Valid reason" }, "admin1")
    ).toEqual({ ok: false, error: "Select at least one member." });
  });

  it("rejects self", () => {
    expect(
      validateBulkAward(
        { memberIds: ["m1", "admin1"], amount: 10, reason: "Valid reason" },
        "admin1"
      )
    ).toEqual({ ok: false, error: "You cannot award Skill Credits to yourself." });
  });

  it("rejects non-positive or NaN amounts", () => {
    for (const amount of [0, -5, Number.NaN]) {
      expect(
        validateBulkAward({ memberIds: ["m1"], amount, reason: "Valid reason" }, "admin1")
      ).toEqual({ ok: false, error: "Credit award amount must be greater than 0." });
    }
  });

  it("rejects short reason after trimming", () => {
    expect(
      validateBulkAward({ memberIds: ["m1"], amount: 10, reason: "abc " }, "admin1")
    ).toEqual({
      ok: false,
      error: "A clear contribution justification (min 5 chars) is required.",
    });
  });
});

describe("resolveAwardStatus", () => {
  it("approves founders immediately and gates all non-founders", () => {
    expect(resolveAwardStatus(51, 2, 50)).toBe("pending_approval");
    expect(resolveAwardStatus(50, 2, 50)).toBe("pending_approval");
    expect(resolveAwardStatus(10, 3, 50)).toBe("pending_approval");
    expect(resolveAwardStatus(500, 1, 50)).toBe("approved");
    expect(resolveAwardStatus(10, 1, 50)).toBe("approved");
  });
});

describe("toggleVisible", () => {
  it("adds or removes visible ids without mutating input set", () => {
    const start = new Set(["a", "z"]);
    const added = toggleVisible(start, ["a", "b"], true);
    expect(Array.from(added).sort()).toEqual(["a", "b", "z"]);
    expect(Array.from(start).sort()).toEqual(["a", "z"]);

    const removed = toggleVisible(start, ["a", "b"], false);
    expect(Array.from(removed).sort()).toEqual(["z"]);
    expect(Array.from(start).sort()).toEqual(["a", "z"]);
  });
});
