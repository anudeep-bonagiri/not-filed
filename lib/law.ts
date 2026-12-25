// Dates and amounts, each tied to the text it was read from.

export const SOURCES = {
  late: { label: "Tax Code 11.431(a)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.11.htm#11.431" },
  delinquency: { label: "Tax Code 31.02(a)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.31.htm#31.02" },
  school: { label: "Tax Code 11.13(b)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.11.htm#11.13" },
  roll: { label: "DCAD certified data files", url: "https://www.dallascad.org/DataProducts.aspx" },
  rates: { label: "DCAD tax rate sheets, 2024 to 2026", url: "https://www.dallascad.org/TaxRates.aspx" },
  form: { label: "Texas Comptroller Form 50-114", url: "https://comptroller.texas.gov/forms/50-114.pdf" },
  older: { label: "Tax Code 11.13(c)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.11.htm#11.13" },
  local: { label: "Tax Code 11.13(n)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.11.htm#11.13" },
  map: { label: "Child Poverty Action Lab map", url: "https://dallashomesteads.tools.cpal.org" },
  partYear: { label: "Tax Code 11.42(f)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.11.htm#11.42" },
  taxedBack: { label: "Tax Code 11.43(d) and (i)", url: "https://statutes.capitol.texas.gov/Docs/TX/htm/TX.11.htm#11.43" },
  // The appraisal district's own pages, read on December 24, 2026.
  notice: { label: "DCAD homestead filing notice", url: "https://www.dallascad.org/News.aspx?ID=1" },
  exemptions: { label: "DCAD exemptions page", url: "https://www.dallascad.org/Exemptions.aspx" },
  contact: { label: "DCAD contact page", url: "https://www.dallascad.org/Contact.aspx" },
  search: { label: "DCAD property search", url: "https://www.dallascad.org/SearchAddr.aspx" },
};

// The district's address and phone, from its contact page.
export const DISTRICT = { name: "Dallas Central Appraisal District", street: "2949 North Stemmons Freeway", city: "Dallas, Texas 75247", phone: "214-631-0910" };

// 31.02(a): taxes are delinquent if not paid before February 1 of the year after the tax year.
export function delinquencyDate(taxYear: number): Date {
  return new Date(Date.UTC(taxYear + 1, 1, 1));
}

// The appraisal district's notice (SOURCES.notice): "You may file your late homestead exemption application for 2024
// until January 31, 2027." The district decides, so the page uses its day, and the same day for the later years.
// The law reads a day later: 11.431(a) accepts a late homestead application filed "not later than two years after the
// delinquency date", which 31.02(a) puts at February 1 of the year after the tax year.
export function lastDayToClaim(taxYear: number): Date {
  return new Date(Date.UTC(taxYear + 3, 0, 31));
}

// The last weekday on or before that day. January 31, 2027 is a Sunday, so 2024 has to be sent by Friday the 29th.
export function sendBy(taxYear: number): Date {
  const d = lastDayToClaim(taxYear);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
  return d;
}

// The normal filing deadline is April 30 of the tax year (11.43(d): "before May 1"). After it, the application is a late one.
export function isLate(taxYear: number, today: Date): boolean {
  return today.getTime() >= Date.UTC(taxYear, 4, 1);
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

// Three districts take a share of the home's value off as well (Tax Code 11.13(n), at least $5,000).
// Read from the "Hmstd" percent column of the same rate sheets, the same in 2024, 2025 and 2026. Checked against the
// roll: on 98 of 100 homesteads or more, the exemption on record is the flat amount plus this share, up to the value.
export const SCHOOL_SHARE: Record<string, number> = { "DALLAS ISD": 0.1, "RICHARDSON ISD": 0.1, "HIGHLAND PARK ISD": 0.2 };

// Value the school district would not have taxed. It cannot be more than the home's value.
export function schoolValueFloor(taxYear: number, homeValue: number | null, isd: string): number | null {
  const amt = SCHOOL_AMOUNT[taxYear], share = SCHOOL_SHARE[isd];
  if (amt == null || homeValue == null || homeValue <= 0) return null;
  return Math.min(amt + (share ? Math.max(5000, Math.round(homeValue * share)) : 0), homeValue);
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
  const val = schoolValueFloor(taxYear, homeValue, isd);
  if (rate == null || val == null) return null;
  return Math.round((val * rate) / 100);
}
