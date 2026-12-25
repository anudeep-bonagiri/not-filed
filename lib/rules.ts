// The rules that decide what the card may say. Plain code, no network, no guesses.

export type YearRow = {
  hs: boolean; ox: boolean; o: string; biz: string; m: string[]; mz: string; v: number | null;
  t?: number | null; i?: string; p?: number; // for the county total only: value the school taxed, its name that year, the first owner's share
} | null;
export type Home = {
  a: string; o: string; biz: string; m: string[]; mc: string; ms: string; mz: string;
  n: string; h: string; s: string; b: string; u: string; c: string; z: string; d: string;
  sp: string; v: number; isd: string; city: string; y: Record<string, YearRow>;
};

export const YEARS = [2026, 2025, 2024] as const;

// Words that mean the owner on the roll is not a person living in the home.
const NOT_PERSON = /\b(LLC|L L C|LC|INC|INCORPORATED|CORP|CORPORATION|CO|COMPANY|LP|L P|LLP|LLLP|LTD|PLLC|PC|TRUST|TR|TRUSTEE|TRUSTEES|TRS|ESTATE|EST|BANK|CHURCH|CITY|COUNTY|STATE|ISD|HOMES|HOME|PROPERTIES|PROPERTY|PROP|INVESTMENTS|INVESTMENT|INVESTORS|HOLDINGS|PARTNERS|PARTNERSHIP|ASSOCIATION|ASSOC|ASSN|FOUNDATION|HOUSING|AUTHORITY|FUND|CAPITAL|REALTY|REAL ESTATE|VENTURES|GROUP|ENTERPRISES|SERIES|BORROWER|MINISTRIES|RENTALS|RENTAL|LEASING|DEVELOPMENT|BUILDERS|CONSTRUCTION|MANAGEMENT|MGMT|RESIDENTIAL|ASSETS|EQUITY|FINANCIAL|MORTGAGE|SFR|REO|HUD|VETERANS AFFAIRS|HABITAT)\b/;

export function norm(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

export function isPerson(owner: string, biz = ""): boolean {
  if (biz.trim()) return false;
  const n = norm(owner);
  if (!n) return false;
  return !NOT_PERSON.test(n);
}

export function isEstate(owner: string): boolean {
  return /\b(ESTATE OF|EST OF|ESTATE|HEIRS)\b/.test(norm(owner));
}

const SUFFIX: Record<string, string> = {
  STREET: "ST", AVENUE: "AVE", DRIVE: "DR", ROAD: "RD", LANE: "LN", COURT: "CT", CIRCLE: "CIR", BOULEVARD: "BLVD",
  PLACE: "PL", TRAIL: "TRL", PARKWAY: "PKWY", HIGHWAY: "HWY", TERRACE: "TER", NORTH: "N", SOUTH: "S", EAST: "E", WEST: "W",
};
export function addrKey(s: string): string {
  return norm(s).split(" ").map((w) => SUFFIX[w] ?? w).join(" ");
}

export function situsLine(h: Pick<Home, "n" | "h" | "s">): string {
  return addrKey([h.n, h.h, h.s].filter(Boolean).join(" "));
}

// True when the tax bill goes to the home itself: same street number and street, same ZIP,
// and for a condo the unit shows up in the mailing lines.
export function mailedToHome(h: Pick<Home, "n" | "h" | "s" | "u" | "z">, mail: string[], mailZip: string): boolean {
  if (!h.n || !h.s || !h.z || h.z !== mailZip) return false;
  const want = situsLine(h);
  const lines = mail.map(addrKey).filter(Boolean);
  const hit = lines.some((l) => l === want || l.startsWith(want + " "));
  if (!hit) return false;
  if (h.u) {
    const unit = norm(h.u);
    const all = " " + lines.join(" ") + " ";
    if (!all.includes(" " + unit + " ")) return false;
  }
  return true;
}

export function parseDeed(d: string): Date | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d.trim());
  return m ? new Date(Date.UTC(+m[3], +m[1] - 1, +m[2])) : null;
}

export type YearVerdict =
  | "on_record"        // homestead exemption is on the roll that year
  | "other_exemption"  // another residence exemption (over 65, disability, veteran) is on the roll
  | "not_on_record"    // no homestead, owner is a person, bill mailed to the home, same owner, owned on Jan 1
  | "different_owner"  // the roll shows another owner that year, or the deed is dated after Jan 1
  | "not_a_person"     // owner is a company, trust or estate
  | "mailed_elsewhere" // bill goes to another address
  | "no_record";       // account not in that year's file

export function yearVerdict(h: Home, year: number): YearVerdict {
  const r = h.y[String(year)];
  if (!r) return "no_record";
  if (r.hs) return "on_record";
  if (r.ox) return "other_exemption";
  if (!isPerson(h.o, h.biz) || !isPerson(r.o, r.biz)) return "not_a_person";
  if (norm(r.o) !== norm(h.o)) return "different_owner";
  const deed = parseDeed(h.d);
  if (deed && deed.getTime() > Date.UTC(year, 0, 1)) return "different_owner";
  if (!mailedToHome(h, r.m, r.mz)) return "mailed_elsewhere";
  return "not_on_record";
}

export type Card = {
  status: "amber" | "green" | "grey";
  years: { year: number; verdict: YearVerdict }[];
  flaggedYears: number[];
  estate: boolean;
};

export function card(h: Home): Card {
  const years = YEARS.map((year) => ({ year, verdict: yearVerdict(h, year) }));
  const flaggedYears = years.filter((y) => y.verdict === "not_on_record").map((y) => y.year);
  const now = years[0].verdict;
  const status = flaggedYears.length ? "amber" : now === "on_record" || now === "other_exemption" ? "green" : "grey";
  return { status, years, flaggedYears, estate: isEstate(h.o) };
}
