// Days are whole UTC days since 1970, the same clock lib/law.ts uses.
import { lastDayToClaim } from "@/lib/law";

export type Lang = "en" | "es";
export const DAY = 86400000;
export const todayNum = () => Math.floor(Date.now() / DAY);
// The reader's own calendar date, as a day number. A stamp set to "today" must show the date on their wall.
export const localToday = () => { const n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / DAY; };
export const lastNum = (taxYear: number) => Math.round(lastDayToClaim(taxYear).getTime() / DAY);
const loc = (lang: Lang) => (lang === "es" ? "es-US" : "en-US");

// "February 1, 2027"
export function longDate(day: number, lang: Lang): string {
  return new Intl.DateTimeFormat(loc(lang), { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(day * DAY));
}

// "Friday, January 29, 2027"
export function weekdayDate(d: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(loc(lang), { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(d);
}

// The way a dater prints it: "FEB 1" over "2027".
export function typedDate(day: number, lang: Lang): { top: string; year: string; line: string } {
  const d = new Date(day * DAY);
  const m = new Intl.DateTimeFormat(loc(lang), { month: "short", timeZone: "UTC" }).format(d).replace(".", "").toUpperCase();
  const top = lang === "es" ? `${d.getUTCDate()} ${m}` : `${m} ${d.getUTCDate()}`;
  const year = String(d.getUTCFullYear());
  return { top, year, line: `${top} ${year}` };
}
