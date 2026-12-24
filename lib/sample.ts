// The made-up home. No such street is on the roll. It goes through the same rules, dates and form code as a real lookup,
// so the public page can show every step without putting anyone's house on screen.
import type { Home } from "./rules";

const mail = ["100 SAMPLE ST", "", "", ""];
const year = () => ({ hs: false, ox: false, o: "SAMPLE OWNER", biz: "", m: mail, mz: "75137", v: 250000 });
export const SAMPLE_ID = "SAMPLE";
export const SAMPLE_HOME: Home = {
  a: SAMPLE_ID, o: "SAMPLE OWNER", biz: "", m: mail, mc: "DUNCANVILLE", ms: "TX", mz: "75137",
  n: "100", h: "", s: "SAMPLE ST", b: "", u: "", c: "DUNCANVILLE", z: "75137", d: "",
  sp: "A11", v: 250000, isd: "DUNCANVILLE ISD", city: "DUNCANVILLE", y: { "2026": year(), "2025": year(), "2024": year() },
};
