import { describe, it, expect } from "vitest";
import { isPerson, mailedToHome, yearVerdict, card, addrKey, type Home } from "../lib/rules";
import { lastDayToClaim, sendBy, isLate, daysLeft, schoolValueFloor, dollarFloor } from "../lib/law";
import { SAMPLE_HOME } from "../lib/sample";

const row = (o: Partial<NonNullable<Home["y"][string]>> = {}) => ({ hs: false, ox: false, o: "DOE JANE", biz: "", m: ["", "410 TEST ST", "", ""], mz: "75000", v: 200000, ...o });
const home = (o: Partial<Home> = {}): Home => ({
  a: "1", o: "DOE JANE", biz: "", m: ["", "410 TEST ST", "", ""], mc: "DUNCANVILLE", ms: "TEXAS", mz: "75000",
  n: "410", h: "", s: "TEST ST", b: "", u: "", c: "DUNCANVILLE", z: "75000", d: "02/29/1904",
  sp: "A11", v: 200000, isd: "DUNCANVILLE ISD", city: "DUNCANVILLE", y: { "2026": row(), "2025": row(), "2024": row() }, ...o,
});

describe("owner is a person", () => {
  it("accepts people", () => { expect(isPerson("DOE JOHN & JANE MARIE")).toBe(true); });
  it("rejects companies, trusts and estates", () => {
    for (const n of ["SAMPLE TECHNOLOGY GROUP LLC", "SMITH FAMILY TRUST", "JONES MARY EST OF", "AMH 2014-2 BORROWER LP", "FIRST BAPTIST CHURCH"]) expect(isPerson(n)).toBe(false);
  });
  it("rejects when a business name is set", () => { expect(isPerson("DOE JANE", "DOE RENTALS")).toBe(false); });
});

describe("bill mailed to the home", () => {
  const h = { n: "410", h: "", s: "TEST ST", u: "", z: "75000" };
  it("matches the same address", () => { expect(mailedToHome(h, ["", "410 TEST ST", "", ""], "75000")).toBe(true); });
  it("matches spelled-out suffix", () => { expect(mailedToHome(h, ["410 Test Street"], "75000")).toBe(true); expect(addrKey("410 Test Street")).toBe("410 TEST ST"); });
  it("fails on another address", () => { expect(mailedToHome(h, ["", "900 FIXTURE ST", "", ""], "75154")).toBe(false); });
  it("fails on same street text in another ZIP", () => { expect(mailedToHome(h, ["410 TEST ST"], "75001")).toBe(false); });
  it("does not match a longer street number", () => { expect(mailedToHome(h, ["4100 TEST ST"], "75000")).toBe(false); });
  it("needs the unit for a condo", () => {
    const c = { ...h, u: "204" };
    expect(mailedToHome(c, ["410 TEST ST"], "75000")).toBe(false);
    expect(mailedToHome(c, ["APT 204", "410 TEST ST"], "75000")).toBe(true);
    expect(mailedToHome(c, ["410 TEST ST UNIT 204"], "75000")).toBe(true);
  });
});

describe("year verdict", () => {
  it("flags a person-owned home with the bill mailed there and no exemption", () => {
    const c = card(home());
    expect(c.status).toBe("amber"); expect(c.flaggedYears).toEqual([2026, 2025, 2024]);
  });
  it("never flags a rental: bill mailed elsewhere", () => {
    const r = row({ m: ["", "9 OTHER RD", "", ""], mz: "75001" });
    const c = card(home({ m: r.m, mz: r.mz, y: { "2026": r, "2025": r, "2024": r } }));
    expect(c.status).toBe("grey"); expect(c.flaggedYears).toEqual([]);
  });
  it("never flags a company owner", () => {
    const r = row({ o: "ABC HOMES LLC" });
    expect(card(home({ o: "ABC HOMES LLC", y: { "2026": r, "2025": r, "2024": r } })).status).toBe("grey");
  });
  it("is green when the exemption is on record", () => {
    const r = row({ hs: true });
    expect(card(home({ y: { "2026": r, "2025": r, "2024": r } })).status).toBe("green");
  });
  it("still flags a past year when this year is filed", () => {
    const c = card(home({ y: { "2026": row({ hs: true }), "2025": row({ hs: true }), "2024": row() } }));
    expect(c.status).toBe("amber"); expect(c.flaggedYears).toEqual([2024]);
  });
  it("does not flag a year before the owner bought", () => {
    const h = home({ d: "06/15/2025", y: { "2026": row(), "2025": row(), "2024": row({ o: "OLD OWNER" }) } });
    expect(yearVerdict(h, 2026)).toBe("not_on_record");
    expect(yearVerdict(h, 2025)).toBe("different_owner");
    expect(yearVerdict(h, 2024)).toBe("different_owner");
  });
  it("handles a year with no record", () => { expect(yearVerdict(home({ y: { "2026": row(), "2025": row(), "2024": null } }), 2024)).toBe("no_record"); });
});

describe("dates and amounts", () => {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  it("uses the appraisal district's last day, January 31", () => {
    expect([2024, 2025, 2026].map((y) => iso(lastDayToClaim(y)))).toEqual(["2027-01-31", "2028-01-31", "2029-01-31"]);
  });
  it("says to send it by the last weekday: 2024 ends on a Sunday", () => {
    expect([2024, 2025, 2026].map((y) => iso(sendBy(y)))).toEqual(["2027-01-29", "2028-01-31", "2029-01-31"]);
    expect(sendBy(2024).getUTCDay()).toBe(5);
  });
  it("counts days left", () => { expect(daysLeft(2024, new Date("2026-12-24T12:00:00Z"))).toBe(38); });
  it("is a late application once April 30 of the tax year has passed", () => {
    expect(isLate(2026, new Date("2026-04-30T12:00:00Z"))).toBe(false);
    expect(isLate(2026, new Date("2026-05-01T12:00:00Z"))).toBe(true);
  });
  it("caps the school amount at the home value", () => {
    expect(schoolValueFloor(2024, 250000, "GARLAND ISD")).toBe(100000);
    expect(schoolValueFloor(2026, 90000, "GARLAND ISD")).toBe(90000);
  });
  it("adds the share Dallas, Richardson and Highland Park ISD take off on top", () => {
    expect(schoolValueFloor(2025, 300000, "DALLAS ISD")).toBe(170000);
    expect(schoolValueFloor(2025, 1000000, "HIGHLAND PARK ISD")).toBe(340000);
    expect(schoolValueFloor(2024, 40000, "RICHARDSON ISD")).toBe(40000);
    expect(schoolValueFloor(2025, 145000, "DALLAS ISD")).toBe(145000);
  });
  it("gives no dollar figure when the rate is not loaded", () => { expect(dollarFloor(2026, 250000, "NO SUCH ISD")).toBeNull(); });
});

describe("the made-up home on the public page", () => {
  it("adds up to the total the page shows, and the total drops when 2024 closes", () => {
    const due = [2024, 2025, 2026].map((y) => dollarFloor(y, SAMPLE_HOME.y[String(y)]!.v, SAMPLE_HOME.isd)!);
    expect(due).toEqual([1106, 1548, 1526]);
    expect(due[0] + due[1] + due[2]).toBe(4180);
    expect(daysLeft(2024, new Date(Date.UTC(2027, 0, 31)))).toBe(0);
    expect(daysLeft(2024, new Date(Date.UTC(2027, 1, 1)))).toBe(-1);
  });
});
