// Read-only store over the local extract built by `npm run load` and `npm run count`.
// This stands in until the Supabase database is connected. Same data, same rules.
import fs from "node:fs";
import path from "node:path";
import { addrKey, type Home } from "./rules";

const DIR = path.join(process.cwd(), "data", "index");
type Ent = { key: string; unit: string; zip: string; off: number; len: number };
let byNum: Map<string, Ent[]> | null = null;
let byAcct: Map<string, Ent> | null = null;

export function ready(): boolean {
  return fs.existsSync(path.join(DIR, "search.tsv")) && fs.existsSync(path.join(DIR, "accounts.jsonl"));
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

// "100 SAMPLE ST, Duncanville 75137" -> homes whose street line starts with "100 SAMPLE ST"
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

export function countyCount(): { flagged2026: number; byYear: Record<string, number>; anyYear: number; homes: number; built: string } | null {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(DIR, "count.json"), "utf8"));
    return { flagged2026: c.flagged_by_year["2026"], byYear: c.flagged_by_year, anyYear: c.flagged_any_year, homes: c.homes, built: c.built };
  } catch { return null; }
}
