import { describe, it, expect } from "vitest";
import { formValues } from "../lib/form";
import type { Home } from "../lib/rules";

const h = { a: "123", o: "DOE JANE", n: "410", h: "", s: "TEST ST", u: "", c: "GARLAND (DALLAS CO)", z: "75041" } as Home;
describe("form values", () => {
  it("marks a late application when a past year is claimed", () => {
    const v = formValues(h, [2026, 2024]);
    expect(v.late).toBe(true); expect(v.taxYears).toBe("2024, 2026");
    expect(v.address).toBe("410 TEST ST, GARLAND, Dallas County, TX 75041");
  });
  it("is not late for the current year only", () => { expect(formValues(h, [2026]).late).toBe(false); });
});
