import { NextResponse } from "next/server";
import { ready, search, countyCount } from "@/lib/store";
import { card, type Home } from "@/lib/rules";
import { lastDayToClaim, daysLeft, schoolValueFloor, schoolRate, dollarFloor } from "@/lib/law";
import { SAMPLE_HOME } from "@/lib/sample";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return answer(new URL(req.url).searchParams.get("q") ?? "");
}

// The page sends a typed address here, in the body, so it is not part of the link. Nothing is written anywhere.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  return answer(typeof body?.q === "string" ? body.q : "");
}

function result(h: Home, today: Date) {
  const c = card(h);
  return {
    account: h.a,
    address: `${[h.n, h.h, h.s].filter(Boolean).join(" ")}${h.u ? " #" + h.u : ""}, ${h.c.replace(/\s*\(.*\)/, "")} ${h.z}`,
    isd: h.isd,
    status: c.status,
    estate: c.estate,
    years: c.years.map((y) => ({
      ...y,
      lastDay: lastDayToClaim(y.year).toISOString().slice(0, 10),
      daysLeft: daysLeft(y.year, today),
      schoolValue: schoolValueFloor(y.year, h.y[String(y.year)]?.v ?? null, h.isd),
      rate: schoolRate(y.year, h.isd),
      dollars: dollarFloor(y.year, h.y[String(y.year)]?.v ?? null, h.isd),
    })),
  };
}

// connected is true only on a computer that holds the roll extract. The public site has county totals and the made-up home.
function answer(text: string) {
  const today = new Date();
  const connected = ready();
  const results = connected ? search(text.slice(0, 120)).map((h) => result(h, today)) : [];
  return NextResponse.json({ connected, results, count: countyCount(), sample: result(SAMPLE_HOME, today) });
}
