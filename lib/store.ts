// Read-only store over the local extract built by `npm run load` and `npm run count`.
// The extract names real owners, so it stays on the computer that built it. It is never committed or deployed.
// ROLL_DIR points the store at another folder. The tests use it to read a made-up fixture.
import fs from "node:fs";
import path from "node:path";
import { addrKey, situsLine, type Home } from "./rules";
import totals from "./county.json";

const DIR = process.env.ROLL_DIR ?? path.join(process.cwd(), "data", "index");
type Ent = { key: string; unit: string; zip: string; off: number; len: number };
let byNum: Map<string, Ent[]> | null = null;
let byAcct: Map<string, Ent> | null = null;

export function ready(): boolean {
  return fs.existsSync(path.join(DIR, "search.tsv")) && fs.existsSync(path.join(DIR, "accounts.jsonl"));
}

// One line of search.tsv: where a home sits in accounts.jsonl. scripts/count.ts writes these.
export function indexLine(h: Home, offset: number, len: number): string {
  return `${h.a}\t${situsLine(h)}\t${h.u}\t${h.z}\t${offset}\t${len}\n`;
}

function load() {
  if (byNum) return;
  byNum = new Map(); byAcct = new Map();
  for (const line of fs.readFileSync(path.join(DIR, "search.tsv"), "utf8").split("\n")) {
    if (!line) continue;
    const [a, key, unit, zip, off, len] = line.split("\t");
    const e = { key, unit, zip, off: +off, len: +len };
    byAcct.set(a, e);
    const num = key.split(" ")[0];
    const arr = byNum.get(num); if (arr) arr.push(e); else byNum.set(num, [e]);
  }
}

function read(e: Ent): Home {
  const fd = fs.openSync(path.join(DIR, "accounts.jsonl"), "r");
  try { const b = Buffer.alloc(e.len); fs.readSync(fd, b, 0, e.len, e.off); return JSON.parse(b.toString("utf8")); }
  finally { fs.closeSync(fd); }
}

export function getHome(acct: string): Home | null {
  load();
  const e = byAcct!.get(acct);
  return e ? read(e) : null;
}

// "100 SAMPLE ST, Duncanville 75137" -> homes whose street line starts with "100 SAMPLE"
export function search(q: string, limit = 8): Home[] {
  load();
  const zip = /\b(\d{5})\b(?!.*\b\d{5}\b)/.exec(q.replace(/^\s*\d+/, ""))?.[1];
  const first = addrKey(q.split(",")[0]).replace(/\b(APT|UNIT|STE|SUITE)\b.*$/, "").trim();
  const words = first.split(" ");
  if (words.length < 2 || !/^\d+$/.test(words[0])) return [];
  const cands = byNum!.get(words[0]) ?? [];
  // Try the full text first, then drop trailing words (a city name or ZIP typed without a comma).
  let hits: Ent[] = [];
  for (let n = words.length; n >= 2 && !hits.length; n--) {
    const k = words.slice(0, n).join(" ");
    hits = cands.filter((e) => e.key === k);
    if (!hits.length && n === words.length) hits = cands.filter((e) => e.key.startsWith(k));
  }
  if (zip && hits.some((e) => e.zip === zip)) hits = hits.filter((e) => e.zip === zip);
  return hits.slice(0, limit).map(read);
}

// County totals only, from lib/county.json (written by scripts/count.ts). No home is in that file, so it can be public.
export function countyCount() {
  return { flagged2026: totals.flagged_by_year["2026"], byYear: totals.flagged_by_year as Record<string, number>, anyYear: totals.flagged_any_year, homes: totals.homes, built: totals.built, leftOut2025: totals.verdict_by_year["2025"].different_owner, shared2025: totals.flagged_with_owner_name_on_a_homestead["2025"], tax2025: totals.school_tax_if_all_qualify["2025"] };
}
