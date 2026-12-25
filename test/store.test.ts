import { describe, it, expect, beforeAll } from "vitest";
import { card } from "../lib/rules";
import { writeFixture } from "./fixture";

// Runs on a small made-up extract, so it works on any clone. No real home is in the tests.
let store: typeof import("../lib/store");
beforeAll(async () => { await writeFixture(); store = await import("../lib/store"); });

describe("search on the made-up extract", () => {
  it("is ready when both files are there", () => { expect(store.ready()).toBe(true); });
  it("finds a home with the city typed after the street, no comma", () => {
    const r = store.search("410 fixture st duncanville 75000");
    expect(r.length).toBe(1); expect(r[0].z).toBe("75000");
    expect(card(r[0]).status).toBe("amber");
  });
  it("finds by partial street name", () => { expect(store.search("410 fix").some((h) => h.c.startsWith("DUNCANVILLE"))).toBe(true); });
  it("returns both homes when the same street line is in two ZIPs", () => { expect(store.search("410 fixture st").length).toBe(2); });
  it("returns nothing without a street number", () => { expect(store.search("fixture st")).toEqual([]); });
  it("does not flag a home whose bill goes elsewhere", () => { expect(card(store.search("403 fixture st, duncanville")[0]).status).toBe("grey"); });
  it("reads a home back by account", () => { expect(store.getHome("00000000000000003")?.z).toBe("75041"); });
  it("has county totals with no home in them", () => {
    const c = store.countyCount();
    expect(c.byYear["2025"]).toBeGreaterThan(0);
    expect(Object.keys(c).sort()).toEqual(["anyYear", "built", "byYear", "flagged2026", "homes", "leftOut2025", "shared2025", "tax2025"]);
  });
});
