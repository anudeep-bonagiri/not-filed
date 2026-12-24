// Spike: one real value from each thing the idea rests on. No mock, no sample file.
// Usage: node spike/spike.mjs <17 character DCAD account number>, or set SPIKE_ACCOUNT. No account is kept in this file.
// Needs: the three DCAD ZIPs unzipped under data/raw/<year>/x, the form in data/forms, the statute in data/law.
import fs from "node:fs";
import readline from "node:readline";
import { PDFDocument } from "pdf-lib";

const fail = (m) => { console.log("MISSING: " + m); process.exit(1); };
const ACCT = process.argv[2] ?? process.env.SPIKE_ACCOUNT ?? fail("an account number (pass one as the first argument or set SPIKE_ACCOUNT)");
const t0 = Date.now();

function parse(line) { return line.slice(1, -1).split('","'); }
async function find(file, acct, extra = () => true) {
  if (!fs.existsSync(file)) fail(file + " (download the ZIP from dallascad.org/DataProducts.aspx and unzip it there)");
  const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: "latin1" }) });
  let head = null; const hits = [];
  for await (const line of rl) {
    if (!head) { head = parse(line); continue; }
    if (line.startsWith('"' + acct + '"')) { const v = parse(line); const o = Object.fromEntries(head.map((k, i) => [k, v[i]])); if (extra(o)) hits.push(o); }
  }
  return hits;
}

for (const y of ["2026", "2025", "2024"]) {
  const d = `data/raw/${y}/x/`;
  const [info] = await find(d + "ACCOUNT_INFO.CSV", ACCT);
  if (!info) fail(`account ${ACCT} not in the ${y} file`);
  const hs = await find(d + "ACCT_EXEMPT_VALUE.CSV", ACCT, (o) => o.EXEMPTION_CD === "1");
  const mail = [info.OWNER_ADDRESS_LINE1, info.OWNER_ADDRESS_LINE2, info.OWNER_ADDRESS_LINE3, info.OWNER_ADDRESS_LINE4].filter(Boolean).join(" ");
  console.log(`${y} account ${ACCT}: property "${info.STREET_NUM} ${info.FULL_STREET_NAME.trim()}, ${info.PROPERTY_CITY} ${info.PROPERTY_ZIPCODE.slice(0, 5)}" | mailing "${mail}, ${info.OWNER_CITY} ${info.OWNER_ZIPCODE.slice(0, 5)}" | owner name present (${info.OWNER_NAME1.length} chars) | homestead row: ${hs.length ? "yes, school amount " + hs[0].ISD_APPLD_VAL : "none"}`);
}
console.log(`roll: first value after ${((Date.now() - t0) / 1000).toFixed(1)} s for three years`);

for (const f of ["50-114.pdf", "50-114-s.pdf"]) {
  const p = "data/forms/" + f;
  if (!fs.existsSync(p)) fail(p + " (download from comptroller.texas.gov/forms/" + f + ")");
  const pdf = await PDFDocument.load(fs.readFileSync(p), { ignoreEncryption: true });
  const fields = pdf.getForm().getFields();
  console.log(`${f}: ${pdf.getPageCount()} pages, ${fields.length} form fields, encrypted: ${pdf.isEncrypted}`);
  if (f === "50-114.pdf") console.log("  first fields: " + fields.slice(0, 12).map((x) => `${x.constructor.name.replace("PDF", "")}:${x.getName()}`).join(" | "));
}

const law = "data/law/TX.11.htm";
if (!fs.existsSync(law)) fail(law + " (Tax Code chapter 11 from tcss.legis.texas.gov/resources/TX/htm/TX.11.htm)");
const text = fs.readFileSync(law, "utf8").replace(/<[^>]+>/g, "").replace(/&nbsp;|\u00a0/g, " ").replace(/\s+/g, " ");
const m = /Sec\. 11\.431\. LATE APPLICATION FOR HOMESTEAD EXEMPTION\. \(a\).*?on the homestead\./.exec(text);
if (!m) fail("section 11.431(a) not found in the statute file");
console.log("statute: " + m[0]);
