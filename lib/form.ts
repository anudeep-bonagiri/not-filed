// Fill the state's own Form 50-114. Runs in the browser for a visitor's own home, so nothing typed has to leave the page.
import { PDFDocument } from "pdf-lib";
import { isLate } from "./law";
import type { Home } from "./rules";

export type FormInput = {
  years: number[];       // only the years being claimed, closed ones already left out
  today: Date;
  account?: string; owner?: string; address?: string;
  bought?: string; moved?: string; // yyyy-mm-dd, as a date box gives it
};

const us = (d?: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d ?? ""); return m ? `${m[2]}/${m[3]}/${m[1]}` : ""; };

// The form's font only has Western letters. "Nguyễn" becomes "Nguyen" instead of stopping the download.
const plain = (s?: string) => [...(s ?? "").trim()].map((c) => (c.charCodeAt(0) < 256 ? c : c.normalize("NFD").replace(/[^\x20-\xff]/g, ""))).join("");

export function formValues(f: FormInput) {
  const years = [...f.years].sort();
  return {
    county: "Dallas", account: f.account ?? "", late: years.some((y) => isLate(y, f.today)), taxYears: years.join(", "),
    owner: plain(f.owner), address: plain(f.address), bought: us(f.bought), moved: us(f.moved),
  };
}

// What the roll knows about a home, in the shape the form wants.
export function fromHome(h: Home): Pick<FormInput, "account" | "owner" | "address"> {
  const unit = h.u ? ` UNIT ${h.u}` : "";
  return { account: h.a, owner: h.o, address: `${[h.n, h.h, h.s].filter(Boolean).join(" ")}${unit}, ${h.c.replace(/\s*\(.*\)/, "")}, Dallas County, TX ${h.z}` };
}

export async function fillForm(blank: Uint8Array | ArrayBuffer, input: FormInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(blank);
  const f = pdf.getForm();
  const v = formValues(input);
  const put = (field: string, text: string) => { if (text) f.getTextField(field).setText(text); };
  put("Appraisal Districts County Name", v.county);
  put("Appraisal District Account Number if known", v.account);
  f.getRadioGroup("Are you filing a late application").select(v.late ? "Yes" : "No");
  put("Tax Years for Application", v.taxYears);
  f.getRadioGroup("Sect1-1").select("Yes_2"); // Do you live in the property: the page only gets here after a yes
  f.getCheckBox("General Residence Homestead Exemption").check();
  put("Name of Property Owner 1", v.owner);
  put("Physical Address ie street address not PO Box City County ZIP Code", v.address);
  put("Date you acquired this property", v.bought);
  put("Date you began occupying this property as your principal residence", v.moved);
  return pdf.save();
}
