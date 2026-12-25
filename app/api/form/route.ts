import fs from "node:fs";
import path from "node:path";
import { ready, getHome } from "@/lib/store";
import { card } from "@/lib/rules";
import { fillForm, fromHome } from "@/lib/form";
import { daysLeft } from "@/lib/law";
import { SAMPLE_HOME, SAMPLE_ID } from "@/lib/sample";

export const dynamic = "force-dynamic";
const PDF = { "content-type": "application/pdf", "cache-control": "no-store" };

// ?blank=1 is the state's empty form. A visitor's own home is filled in the browser from that, so no answer is sent here.
// ?a=SAMPLE or, on a computer that holds the roll, ?a=<account> fills it from the home, for the years answered yes.
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const blank = fs.readFileSync(path.join(process.cwd(), "data", "forms", "50-114.pdf"));
  if (p.has("blank")) return new Response(new Uint8Array(blank), { headers: PDF });
  const acct = p.get("a") ?? "";
  const sample = acct === SAMPLE_ID;
  if (!sample && (!/^[0-9A-Z]{17}$/.test(acct) || !ready())) return new Response("Not found", { status: 404 });
  const h = sample ? SAMPLE_HOME : getHome(acct);
  if (!h) return new Response("Not found", { status: 404 });
  const today = new Date(), asked = (p.get("years") ?? "").split(",").map(Number);
  const years = card(h).flaggedYears.filter((y) => asked.includes(y) && daysLeft(y, today) >= 0);
  if (!years.length) return new Response("No open year to claim", { status: 400 });
  const pdf = await fillForm(blank, { ...fromHome(h), years, today });
  return new Response(Buffer.from(pdf), { headers: { ...PDF, "content-disposition": `attachment; filename="50-114-${sample ? "made-up-sample" : acct}.pdf"` } });
}
