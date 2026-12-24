import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { formValues, fillForm } from "../lib/form";
import { card, type Home } from "../lib/rules";
import { SAMPLE_HOME } from "../lib/sample";
import { dollarFloor } from "../lib/law";

const h = { a: "123", o: "DOE JANE", n: "410", h: "", s: "TEST ST", u: "", c: "GARLAND (DALLAS CO)", z: "75041" } as Home;
describe("form values", () => {
  it("marks a late application when a past year is claimed", () => {
    const v = formValues(h, [2026, 2024]);
    expect(v.late).toBe(true); expect(v.taxYears).toBe("2024, 2026");
    expect(v.address).toBe("410 TEST ST, GARLAND, Dallas County, TX 75041");
  });
  it("is not late for the current year only", () => { expect(formValues(h, [2026]).late).toBe(false); });
});

describe("the made-up home", () => {
  it("is flagged in all three years by the same rules", () => { expect(card(SAMPLE_HOME).flaggedYears).toEqual([2026, 2025, 2024]); });
  it("gets a school tax figure from the Duncanville ISD rates", () => {
    expect(dollarFloor(2024, 250000, "DUNCANVILLE ISD")).toBe(1106);
    expect(dollarFloor(2025, 250000, "DUNCANVILLE ISD")).toBe(1548);
    expect(dollarFloor(2026, 250000, "DUNCANVILLE ISD")).toBe(1526);
  });
});

describe("the filled Form 50-114", () => {
  it("has the fields filled from the home", async () => {
    const f = (await PDFDocument.load(await fillForm(SAMPLE_HOME, [2026, 2025, 2024], "en"))).getForm();
    expect(f.getTextField("Appraisal Districts County Name").getText()).toBe("Dallas");
    expect(f.getTextField("Appraisal District Account Number if known").getText()).toBe("SAMPLE");
    expect(f.getRadioGroup("Are you filing a late application").getSelected()).toBe("Yes");
    expect(f.getTextField("Tax Years for Application").getText()).toBe("2024, 2025, 2026");
    expect(f.getCheckBox("General Residence Homestead Exemption").isChecked()).toBe(true);
    expect(f.getTextField("Name of Property Owner 1").getText()).toBe("SAMPLE OWNER");
    expect(f.getTextField("Physical Address ie street address not PO Box City County ZIP Code").getText()).toBe("100 SAMPLE ST, DUNCANVILLE, Dallas County, TX 75137");
  });
});
