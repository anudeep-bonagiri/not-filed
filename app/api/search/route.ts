import { NextResponse } from "next/server";
import { ready, search, countyCount } from "@/lib/store";
import { card } from "@/lib/rules";
import { lastDayToClaim, daysLeft, schoolValueFloor, dollarFloor } from "@/lib/law";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 120);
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
