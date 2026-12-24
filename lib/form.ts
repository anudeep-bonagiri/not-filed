// Fill the state's own Form 50-114 from the roll. The owner still adds the ID number, dates and signature.
import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import type { Home } from "./rules";

export function formValues(h: Home, years: number[]) {
  const sorted = [...years].sort();
  const late = sorted.some((y) => y < 2026);
  const unit = h.u ? ` UNIT ${h.u}` : "";
  return {
    county: "Dallas",
    account: h.a,
    late,
    taxYears: sorted.join(", "),
    owner: h.o,
    address: `${[h.n, h.h, h.s].filter(Boolean).join(" ")}${unit}, ${h.c.replace(/\s*\(.*\)/, "")}, Dallas County, TX ${h.z}`,
  };
}

export async function fillForm(h: Home, years: number[], lang: "en" | "es"): Promise<Uint8Array> {
  const file = path.join(process.cwd(), "data", "forms", "50-114.pdf");
  const pdf = await PDFDocument.load(fs.readFileSync(file));
  const f = pdf.getForm();
  const v = formValues(h, years);
  f.getTextField("Appraisal Districts County Name").setText(v.county);
  f.getTextField("Appraisal District Account Number if known").setText(v.account);
  f.getRadioGroup("Are you filing a late application").select(v.late ? "Yes" : "No");
  f.getTextField("Tax Years for Application").setText(v.taxYears);
  f.getCheckBox("General Residence Homestead Exemption").check();
  f.getTextField("Name of Property Owner 1").setText(v.owner);
  f.getTextField("Physical Address ie street address not PO Box City County ZIP Code").setText(v.address);
  void lang; // The Spanish form (50-114-s) has different field names. Not mapped yet, so the English form is used.
  return pdf.save();
}
