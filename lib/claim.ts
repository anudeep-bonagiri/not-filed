// What a person's answers mean for each tax year. Plain code, no network, so it runs in the browser and in the tests.
import { daysLeft } from "./law";

// full: owned it and lived in it on January 1. part: bought it later that year. no: neither.
export type When = "full" | "part" | "no";
export type Answers = { when: Partial<Record<number, When>>; main: boolean; other: boolean };

// The form is for the one home a person lives in. Either answer below stops it.
export function stopReason(a: Answers): "main" | "other" | null {
  return !a.main ? "main" : a.other ? "other" : null;
}

// The years that go on the form: a full year, and not past its last day.
export function claimYears(a: Answers, today: Date): number[] {
  if (stopReason(a)) return [];
  return Object.keys(a.when).map(Number).filter((y) => a.when[y] === "full" && daysLeft(y, today) >= 0).sort();
}

// A buyer after January 1 may get part of that year if the owner before had no homestead then (11.42(f)),
// and has to ask within a year of buying (11.43(d)). Whether a late claim still works is the district's call.
export function partYears(a: Answers): number[] {
  if (stopReason(a)) return [];
  return Object.keys(a.when).map(Number).filter((y) => a.when[y] === "part").sort();
}
