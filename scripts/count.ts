// County-wide count using the same rules as the card. Writes data/index/count.json and a byte-offset search index.
import fs from "node:fs";
import readline from "node:readline";
import { card, situsLine, type Home } from "../lib/rules";

const src = "data/index/accounts.jsonl";
const rl = readline.createInterface({ input: fs.createReadStream(src, { encoding: "utf8" }), crlfDelay: Infinity });
let offset = 0, homes = 0;
const flagged: Record<string, number> = { "2026": 0, "2025": 0, "2024": 0 };
const verdict2026: Record<string, number> = {};
let anyYear = 0, noHs2026 = 0;
const byZip: Record<string, number> = {};
const idx = fs.createWriteStream("data/index/search.tsv");
for await (const line of rl) {
  const len = Buffer.byteLength(line, "utf8");
  const h = JSON.parse(line) as Home;
  const c = card(h);
  homes++;
  verdict2026[c.years[0].verdict] = (verdict2026[c.years[0].verdict] ?? 0) + 1;
  if (!h.y["2026"]?.hs) noHs2026++;
  for (const y of c.flaggedYears) flagged[String(y)]++;
  if (c.flaggedYears.length) anyYear++;
  if (c.flaggedYears.includes(2026)) byZip[h.z] = (byZip[h.z] ?? 0) + 1;
  idx.write(`${h.a}\t${situsLine(h)}\t${h.u}\t${h.z}\t${offset}\t${len}\n`);
  offset += len + 1;
}
idx.end();
const out = { built: new Date().toISOString(), homes, homes_without_homestead_2026: noHs2026, verdict_2026: verdict2026, flagged_by_year: flagged, flagged_any_year: anyYear, flagged_2026_by_zip: byZip };
fs.writeFileSync("data/index/count.json", JSON.stringify(out, null, 1));
const { flagged_2026_by_zip, ...short } = out;
console.log(JSON.stringify(short, null, 1));
