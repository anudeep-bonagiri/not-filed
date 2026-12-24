import { describe, it, expect } from "vitest";
import { ready, search } from "../lib/store";
import { card } from "../lib/rules";

// Runs against the real roll extract when it is on this machine. Skipped where the data is not present.
describe.skipIf(!ready())("search on the real extract", () => {
  it("finds a home with the city typed after the street, no comma", () => {
    const r = search("100 SAMPLE ST duncanville");
    expect(r.length).toBe(1); expect(r[0].z).toBe("75137");
    expect(card(r[0]).status).toBe("amber");
  });
  it("finds by partial street name", () => { expect(search("100 SAMPLE ST").some((h) => h.c.startsWith("DUNCANVILLE"))).toBe(true); });
  it("returns nothing without a street number", () => { expect(search("SAMPLE st")).toEqual([]); });
  it("does not flag a home whose bill goes elsewhere", () => { expect(card(search("403 SAMPLE st, duncanville")[0]).status).toBe("grey"); });
});
