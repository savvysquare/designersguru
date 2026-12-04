import { describe, expect, it } from "vitest";
import { ledgerWithRunningBalance, memberPrice, tierForTopups, type CardSettings, type LedgerEntry } from "./card";

const settings = {
  bronze_discount: 5,
  silver_discount: 8,
  gold_discount: 12,
  silver_threshold: 25_000_000,
  gold_threshold: 100_000_000,
} as CardSettings;

describe("Guru Card commercial rules", () => {
  it("applies the requested Bronze, Silver and Gold member discounts", () => {
    expect(memberPrice(10_000_000, "bronze", settings)).toBe(9_500_000);
    expect(memberPrice(10_000_000, "silver", settings)).toBe(9_200_000);
    expect(memberPrice(10_000_000, "gold", settings)).toBe(8_800_000);
  });

  it("upgrades at exactly ₦250,000 and ₦1,000,000 in total top-ups", () => {
    expect(tierForTopups(24_999_999, settings)).toBe("bronze");
    expect(tierForTopups(25_000_000, settings)).toBe("silver");
    expect(tierForTopups(99_999_999, settings)).toBe("silver");
    expect(tierForTopups(100_000_000, settings)).toBe("gold");
  });

  it("calculates an accurate running balance from permanent ledger entries", () => {
    const entries = [
      { id: "2", type: "purchase", amount: -300_000, reference: null, note: null, created_at: "2026-01-02" },
      { id: "1", type: "topup", amount: 1_000_000, reference: null, note: null, created_at: "2026-01-01" },
    ] as LedgerEntry[];
    const result = ledgerWithRunningBalance(entries, 700_000);
    expect(result[0].runningBalance).toBe(700_000);
    expect(result[1].runningBalance).toBe(1_000_000);
  });
});
