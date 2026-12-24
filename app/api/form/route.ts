import { ready, getHome } from "@/lib/store";
import { card } from "@/lib/rules";
import { fillForm } from "@/lib/form";
import { SAMPLE_HOME, SAMPLE_ID } from "@/lib/sample";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const acct = p.get("a") ?? "";
  const sample = acct === SAMPLE_ID;
  if (!sample && (!/^[0-9A-Z]{17}$/.test(acct) || !ready())) return new Response("Not found", { status: 404 });
  if (p.get("lived") !== "yes") return new Response("Answer the January 1 question first", { status: 400 });
  const h = sample ? SAMPLE_HOME : getHome(acct);
  if (!h) return new Response("Not found", { status: 404 });
  const c = card(h);
  if (!c.flaggedYears.length) return new Response("This home is not flagged", { status: 400 });
  const pdf = await fillForm(h, c.flaggedYears, p.get("lang") === "es" ? "es" : "en");
  return new Response(Buffer.from(pdf), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="50-114-${sample ? "made-up-sample" : acct}.pdf"`, "cache-control": "no-store" } });
}
