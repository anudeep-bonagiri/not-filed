import fs from "node:fs";
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { formValues, fillForm, fromHome, type FormInput } from "../lib/form";
import { card, type Home } from "../lib/rules";
import { SAMPLE_HOME } from "../lib/sample";
import { dollarFloor } from "../lib/law";

const today = new Date("2026-12-24T12:00:00Z");
const blank = fs.readFileSync("data/forms/50-114.pdf");
const filled = async (f: Partial<FormInput>) => (await PDFDocument.load(await fillForm(blank, { years: [2024, 2025, 2026], today, ...f }))).getForm();

describe("form values", () => {
  it("writes the address the way the form asks for it", () => {
    expect(fromHome({ a: "123", o: "DOE JANE", n: "410", h: "", s: "TEST ST", u: "", c: "GARLAND (DALLAS CO)", z: "75000" } as Home).address).toBe("410 TEST ST, GARLAND, Dallas County, TX 75000");
  });
  it("keeps Spanish letters and drops the marks the form cannot print", () => {
    expect(formValues({ years: [2026], today, owner: " Peña Nguyễn " }).owner).toBe("Peña Nguyen");
  });
  it("is a late application for 2026 too, once April 30, 2026 has passed", () => {
    expect(formValues({ years: [2026], today }).late).toBe(true);
    expect(formValues({ years: [2026], today: new Date("2026-04-15T12:00:00Z") }).late).toBe(false);
  });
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
  it("has the fields filled from the made-up home", async () => {
    const f = await filled(fromHome(SAMPLE_HOME));
    expect(f.getTextField("Appraisal Districts County Name").getText()).toBe("Dallas");
    expect(f.getTextField("Appraisal District Account Number if known").getText()).toBe("SAMPLE");
    expect(f.getRadioGroup("Are you filing a late application").getSelected()).toBe("Yes");
    expect(f.getTextField("Tax Years for Application").getText()).toBe("2024, 2025, 2026");
    expect(f.getRadioGroup("Sect1-1").getSelected()).toBe("Yes_2");
    expect(f.getCheckBox("General Residence Homestead Exemption").isChecked()).toBe(true);
    expect(f.getTextField("Name of Property Owner 1").getText()).toBe("SAMPLE OWNER");
    expect(f.getTextField("Physical Address ie street address not PO Box City County ZIP Code").getText()).toBe("100 SAMPLE ST, DUNCANVILLE, Dallas County, TX 75137");
  });
  it("fills only what a visitor gave and leaves the rest empty", async () => {
    const f = await filled({ years: [2025], bought: "2019-06-03" });
    expect(f.getTextField("Tax Years for Application").getText()).toBe("2025");
    expect(f.getTextField("Date you acquired this property").getText()).toBe("06/03/2019");
    for (const n of ["Name of Property Owner 1", "Drivers License or Personal ID Certificate", "Birth Date mmddyyyy", "Date 1"]) expect(f.getTextField(n).getText()).toBeUndefined();
    expect(f.getCheckBox("Person Age 65 or Older or Surviving Spouse").isChecked()).toBe(false);
  });
});
