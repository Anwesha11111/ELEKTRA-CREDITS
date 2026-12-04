import { describe, it, expect } from "vitest";
import { cn } from "@/lib/utils";

describe("smoke", () => {
  it("cn joins truthy classes", () => {
    expect(cn("a", false && "b")).toBe("a");
  });
});
