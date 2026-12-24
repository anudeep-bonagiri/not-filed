// Dates and amounts, each tied to the text it was read from.

export const SOURCES = {
  late: { label: "Tax Code 11.431(a)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.11.htm#11.431" },
  delinquency: { label: "Tax Code 31.02(a)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.31.htm#31.02" },
  school: { label: "Tax Code 11.13(b)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.11.htm#11.13" },
  roll: { label: "DCAD certified data files", url: "https://www.dallascad.org/DataProducts.aspx" },
  rates: { label: "DCAD tax rate sheets, 2024 to 2026", url: "https://www.dallascad.org/TaxRates.aspx" },
  form: { label: "Texas Comptroller Form 50-114", url: "https://comptroller.texas.gov/forms/50-114.pdf" },
};

// 31.02(a): taxes are delinquent if not paid before February 1 of the year after the tax year.
export function delinquencyDate(taxYear: number): Date {
  return new Date(Date.UTC(taxYear + 1, 1, 1));
}

// 11.431(a): a late homestead application is accepted if filed "not later than two years
// after the delinquency date for the taxes on the homestead".
// A tax bill mailed late can push the delinquency date later (31.04), so this is the earliest last day.
export function lastDayToClaim(taxYear: number): Date {
  return new Date(Date.UTC(taxYear + 3, 1, 1));
}

export function daysLeft(taxYear: number, today: Date): number {
  const t = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.round((lastDayToClaim(taxYear).getTime() - t) / 86400000);
}

// School district homestead amount per tax year.
// Read from the DCAD roll: the most common ISD_APPLD_VAL on HOMESTEAD EXEMPTION rows in each year's file
// (data/index/meta.json, written by scripts/load_roll.py). 2025 and 2026 also match the current 11.13(b) text,
// and all three match the "General Hmstd" column for school districts on DCAD's rate sheets.
export const SCHOOL_AMOUNT: Record<number, number> = { 2026: 140000, 2025: 140000, 2024: 100000 };

// Value the school district would not have taxed. It cannot be more than the home's value.
export function schoolValueFloor(taxYear: number, homeValue: number | null): number | null {
  const amt = SCHOOL_AMOUNT[taxYear];
  if (amt == null || homeValue == null || homeValue <= 0) return null;
  return Math.min(amt, homeValue);
}

// School tax rates per $100 by district and tax year, keyed by the district name the roll uses (ISD_JURIS_DESC).
// Read from DCAD's "Ad Valorem Tax Rates for Dallas County" sheets for 2024, 2025 and 2026 (2024TaxRate.pdf and so on,
// linked from SOURCES.rates). Each sheet prints that year's rate and the year before. The two years that overlap agree
// for every district below. A district that is not listed gets no dollar figure.
export const SCHOOL_RATE: Record<string, Record<number, number>> = {
  "CARROLLTON-FARMERS BRANCH ISD": { 2024: 0.983600, 2025: 0.948100, 2026: 0.948100 },
  "CEDAR HILL ISD": { 2024: 1.127900, 2025: 1.127900, 2026: 1.119500 },
  "COPPELL ISD": { 2024: 1.002600, 2025: 0.981900, 2026: 0.985700 },
  "DALLAS ISD": { 2024: 0.997235, 2025: 0.993835, 2026: 0.985735 },
  "DESOTO ISD": { 2024: 1.065200, 2025: 1.225200, 2026: 1.212500 },
  "DUNCANVILLE ISD": { 2024: 1.105700, 2025: 1.105700, 2026: 1.090300 },
  "FERRIS ISD": { 2024: 1.140800, 2025: 1.230800, 2026: 1.196700 },
  "GARLAND ISD": { 2024: 1.050900, 2025: 1.170900, 2026: 1.139300 },
  "GRAND PRAIRIE ISD": { 2024: 1.057700, 2025: 1.062687, 2026: 1.003119 },
  "HIGHLAND PARK ISD": { 2024: 0.866900, 2025: 0.834700, 2026: 0.812800 },
  "IRVING ISD": { 2024: 1.015900, 2025: 1.015900, 2026: 0.988400 },
  "LANCASTER ISD": { 2024: 1.224400, 2025: 1.224400, 2026: 1.179100 },
  "MESQUITE ISD": { 2024: 1.096900, 2025: 1.106900, 2026: 1.086200 },
  "RICHARDSON ISD": { 2024: 1.105200, 2025: 1.105200, 2026: 1.131900 },
  "SUNNYVALE ISD": { 2024: 1.186900, 2025: 1.216900, 2026: 1.194000 },
};

export function schoolRate(taxYear: number, isd: string): number | null {
  return SCHOOL_RATE[isd]?.[taxYear] ?? null;
}

// School tax on the value the exemption would have removed. City, county and other taxes are not counted.
export function dollarFloor(taxYear: number, homeValue: number | null, isd: string): number | null {
  const rate = SCHOOL_RATE[isd]?.[taxYear];
  const val = schoolValueFloor(taxYear, homeValue);
  if (rate == null || val == null) return null;
  return Math.round((val * rate) / 100);
}
