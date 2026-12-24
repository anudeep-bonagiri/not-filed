// Dates and amounts, each tied to the text it was read from.

export const SOURCES = {
  late: { label: "Tax Code 11.431(a)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.11.htm#11.431" },
  delinquency: { label: "Tax Code 31.02(a)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.31.htm#31.02" },
  school: { label: "Tax Code 11.13(b)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.11.htm#11.13" },
  roll: { label: "DCAD certified data files", url: "https://www.dallascad.org/DataProducts.aspx" },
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
// (data/index/meta.json, written by scripts/load_roll.py). 2025 and 2026 also match the current 11.13(b) text.
export const SCHOOL_AMOUNT: Record<number, number> = { 2026: 140000, 2025: 140000, 2024: 100000 };

// Value the school district would not have taxed. It cannot be more than the home's value.
export function schoolValueFloor(taxYear: number, homeValue: number | null): number | null {
  const amt = SCHOOL_AMOUNT[taxYear];
  if (amt == null || homeValue == null || homeValue <= 0) return null;
  return Math.min(amt, homeValue);
}

// School tax rates per $100 by district and year. Empty until each rate is read from the DCAD rate sheet and linked.
export const SCHOOL_RATE: Record<string, Record<number, number>> = {};

export function dollarFloor(taxYear: number, homeValue: number | null, isd: string): number | null {
  const rate = SCHOOL_RATE[isd]?.[taxYear];
  const val = schoolValueFloor(taxYear, homeValue);
  if (rate == null || val == null) return null;
  return Math.round((val * rate) / 100);
}
