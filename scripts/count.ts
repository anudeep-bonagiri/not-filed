// County-wide count using the same rules as the card. Writes data/index/count.json and a byte-offset search index.
// Also writes lib/county.json: totals only, no home in it. That file is committed, so the public page can show the count.
import fs from "node:fs";
import readline from "node:readline";
import { card, norm, type Home } from "../lib/rules";
import { schoolRate, schoolValueFloor } from "../lib/law";
import { indexLine } from "../lib/store";

const src = "data/index/accounts.jsonl";
const rl = readline.createInterface({ input: fs.createReadStream(src, { encoding: "utf8" }), crlfDelay: Infinity });
let offset = 0, homes = 0;
const flagged: Record<string, number> = { "2026": 0, "2025": 0, "2024": 0 };
const verdicts: Record<string, Record<string, number>> = { "2026": {}, "2025": {}, "2024": {} };
let anyYear = 0, noHs2026 = 0;
const byZip: Record<string, number> = {};
// Owner names that have a homestead on some home, and the owner names of flagged homes, per year.
// A flagged home whose owner name also has a homestead elsewhere may be a second home, or just a common name.
const claimed: Record<string, Set<string>> = { "2026": new Set(), "2025": new Set(), "2024": new Set() };
const flaggedNames: Record<string, string[]> = { "2026": [], "2025": [], "2024": [] };
// School tax each flagged home would have saved that year: the value the exemption takes off, times the owner's share, times
// that district's rate. Kept in the same order as flaggedNames so the shared names can be left out at the end.
const saved: Record<string, number[]> = { "2026": [], "2025": [], "2024": [] };
const idx = fs.createWriteStream("data/index/search.tsv");
for await (const line of rl) {
  const len = Buffer.byteLength(line, "utf8");
  const h = JSON.parse(line) as Home;
  const c = card(h);
  homes++;
  for (const y of c.years) verdicts[String(y.year)][y.verdict] = (verdicts[String(y.year)][y.verdict] ?? 0) + 1;
  if (!h.y["2026"]?.hs) noHs2026++;
  for (const y of c.flaggedYears) flagged[String(y)]++;
  for (const y of Object.keys(claimed)) if (h.y[y]?.hs) claimed[y].add(norm(h.y[y]!.o));
  for (const y of c.flaggedYears) {
    const r = h.y[String(y)]!, isd = r.i ?? h.isd, rate = schoolRate(y, isd), off = schoolValueFloor(y, r.t ?? null, isd);
    if (rate == null && (r.t ?? 0) > 0) throw new Error(`no school rate for ${isd} in ${y}`);
    flaggedNames[String(y)].push(norm(r.o));
    saved[String(y)].push(((off ?? 0) * ((r.p ?? 100) / 100) * (rate ?? 0)) / 100);
  }
  if (c.flaggedYears.length) anyYear++;
  if (c.flaggedYears.includes(2026)) byZip[h.z] = (byZip[h.z] ?? 0) + 1;
  idx.write(indexLine(h, offset, len));
  offset += len + 1;
}
idx.end();
const shared = Object.fromEntries(Object.keys(claimed).map((y) => [y, flaggedNames[y].filter((n) => claimed[y].has(n)).length]));
const total = (y: string, all: boolean) => Math.round(saved[y].reduce((sum, d, i) => sum + (all || !claimed[y].has(flaggedNames[y][i]) ? d : 0), 0));
const tax = Object.fromEntries(Object.keys(saved).map((y) => [y, { all: total(y, true), without_shared_names: total(y, false) }]));
const out = { built: new Date().toISOString(), homes, homes_without_homestead_2026: noHs2026, verdict_2026: verdicts["2026"], verdict_by_year: verdicts, flagged_by_year: flagged, flagged_any_year: anyYear, flagged_with_owner_name_on_a_homestead: shared, school_tax_if_all_qualify: tax, flagged_2026_by_zip: byZip };
fs.writeFileSync("data/index/count.json", JSON.stringify(out, null, 1));
const { flagged_2026_by_zip, ...short } = out;
fs.writeFileSync("lib/county.json", JSON.stringify({ built: out.built, homes, flagged_by_year: flagged, flagged_any_year: anyYear, flagged_with_owner_name_on_a_homestead: shared, school_tax_if_all_qualify: tax, verdict_by_year: verdicts }, null, 1) + "\n");
console.log(JSON.stringify(short, null, 1));
