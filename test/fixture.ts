// Made-up homes for the tests. None of these streets or owners is on the roll.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Home } from "../lib/rules";

const row = (o: Partial<NonNullable<Home["y"][string]>> = {}) => ({ hs: false, ox: false, o: "DOE JANE", biz: "", m: ["410 FIXTURE ST", "", "", ""], mz: "75137", v: 200000, ...o });
const home = (o: Partial<Home>): Home => ({
  a: "00000000000000001", o: "DOE JANE", biz: "", m: ["410 FIXTURE ST", "", "", ""], mc: "DUNCANVILLE", ms: "TX", mz: "75137",
  n: "410", h: "", s: "FIXTURE ST", b: "", u: "", c: "DUNCANVILLE", z: "75137", d: "08/03/1988",
  sp: "A11", v: 200000, isd: "DUNCANVILLE ISD", city: "DUNCANVILLE", y: { "2026": row(), "2025": row(), "2024": row() }, ...o,
});
const away = { m: ["PO BOX 1", "", "", ""], mz: "75001" };
export const HOMES: Home[] = [
  home({}),
  home({ a: "00000000000000002", o: "ROE RICHARD", n: "403", ...away, y: { "2026": row({ o: "ROE RICHARD", ...away }), "2025": row({ o: "ROE RICHARD", ...away }), "2024": row({ o: "ROE RICHARD", ...away }) } }),
  home({ a: "00000000000000003", n: "410", s: "FIXTURE ST", c: "GARLAND (DALLAS CO)", z: "75041", y: { "2026": row({ hs: true }), "2025": row({ hs: true }), "2024": row({ hs: true }) } }),
];

// Writes the same two files `npm run load` and `npm run count` write, into a new temp folder.
export async function writeFixture(): Promise<string> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "not-filed-"));
  process.env.ROLL_DIR = dir;
  const { indexLine } = await import("../lib/store");
  let offset = 0, jsonl = "", tsv = "";
  for (const h of HOMES) {
    const line = JSON.stringify(h), len = Buffer.byteLength(line, "utf8");
    jsonl += line + "\n"; tsv += indexLine(h, offset, len); offset += len + 1;
  }
  fs.writeFileSync(path.join(dir, "accounts.jsonl"), jsonl);
  fs.writeFileSync(path.join(dir, "search.tsv"), tsv);
  return dir;
}
