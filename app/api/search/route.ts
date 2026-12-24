import { NextResponse } from "next/server";
import { ready, search, countyCount } from "@/lib/store";
import { card } from "@/lib/rules";
import { lastDayToClaim, daysLeft, schoolValueFloor, dollarFloor } from "@/lib/law";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return answer(new URL(req.url).searchParams.get("q") ?? "");
}

// The page sends a typed address here, in the body, so it is not part of the link. Nothing is written anywhere.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  return answer(typeof body?.q === "string" ? body.q : "");
}

function answer(text: string) {
  const q = text.slice(0, 120);
  if (!ready()) return NextResponse.json({ connected: false, results: [], count: null });
  const today = new Date();
  const results = search(q).map((h) => {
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
        schoolValue: schoolValueFloor(y.year, h.y[String(y.year)]?.v ?? null),
        dollars: dollarFloor(y.year, h.y[String(y.year)]?.v ?? null, h.isd),
      })),
    };
  });
  return NextResponse.json({ connected: true, results, count: countyCount() });
}
