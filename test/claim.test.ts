import { describe, it, expect } from "vitest";
import { claimYears, partYears, stopReason, type Answers } from "../lib/claim";

const day = new Date("2026-12-24T12:00:00Z");
const a = (o: Partial<Answers> = {}): Answers => ({ when: { 2024: "full", 2025: "full", 2026: "full" }, main: true, other: false, ...o });

describe("answers, year by year", () => {
  it("claims the years owned and lived in on January 1", () => {
    expect(claimYears(a(), day)).toEqual([2024, 2025, 2026]);
    expect(claimYears(a({ when: { 2024: "no", 2025: "part", 2026: "full" } }), day)).toEqual([2026]);
  });
  it("leaves out a year whose last day has passed", () => {
    expect(claimYears(a(), new Date("2027-01-31T12:00:00Z"))).toEqual([2024, 2025, 2026]);
    expect(claimYears(a(), new Date("2027-02-01T12:00:00Z"))).toEqual([2025, 2026]);
  });
  it("sends a year bought after January 1 to the district instead of claiming or refusing it", () => {
    expect(partYears(a({ when: { 2024: "no", 2025: "part", 2026: "full" } }))).toEqual([2025]);
  });
  it("stops when it is not the main home, or another homestead is claimed", () => {
    expect(stopReason(a())).toBeNull();
    expect(stopReason(a({ main: false }))).toBe("main");
    expect(stopReason(a({ other: true }))).toBe("other");
    expect(claimYears(a({ other: true }), day)).toEqual([]);
    expect(partYears(a({ main: false, when: { 2025: "part" } }))).toEqual([]);
  });
});
