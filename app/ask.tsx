"use client";
// The question card. One person, their own answers, one year at a time. Used for a visitor's own home, and for a home
// looked up offline. Nothing here is sent anywhere: the answers live in the page until it is closed.
import { useEffect, useRef, useState } from "react";
import { TEXT } from "@/lib/text";
import { SCHOOL_RATE, SOURCES } from "@/lib/law";
import type { Answers, When } from "@/lib/claim";
import type { Lang } from "./dates";

export type Own = { isd: string; value: number | null; owner: string; address: string; bought: string; moved: string };
export const NO_OWN: Own = { isd: "", value: null, owner: "", address: "", bought: "", moved: "" };
const nice = (isd: string) => isd.replace(/[A-Z]+/g, (w) => (w === "ISD" ? w : w[0] + w.slice(1).toLowerCase()));

function Choice<T extends string>({ name, legend, value, set, options }: { name: string; legend: React.ReactNode; value: T | undefined; set: (v: T) => void; options: [T, string][] }) {
  return (
    <fieldset className="choice" data-missing={value === undefined || undefined}>
      <legend>{legend}</legend>
      <div>
        {options.map(([v, label]) => (
          <label key={v}><input type="radio" name={name} checked={value === v} onChange={() => set(v)} /><span>{label}</span></label>
        ))}
      </div>
    </fieldset>
  );
}

export function Ask({ lang, years, own, first, home, onDone, onBack }: {
  lang: Lang; years: number[]; own: Own | null; first: Answers | null; home: string | null;
  onDone: (a: Answers, own: Own | null) => void; onBack: () => void;
}) {
  const t = TEXT[lang].ask;
  const top = useRef<HTMLHeadingElement>(null);
  const [when, setWhen] = useState<Partial<Record<number, When>>>(first?.when ?? {});
  const [main, setMain] = useState<"yes" | "no" | undefined>(first ? (first.main ? "yes" : "no") : undefined);
  const [other, setOther] = useState<"yes" | "no" | undefined>(first ? (first.other ? "yes" : "no") : undefined);
  const [o, setO] = useState<Own>(own ?? NO_OWN);
  const [price, setPrice] = useState(own?.value ? own.value.toLocaleString("en-US") : "");
  const [need, setNeed] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { top.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, []);

  const value = Number(price.replace(/[^0-9.]/g, "")) || null;
  const dollarsOff = o.isd === "?"; // not one of the 15 districts with a rate: dates and form still work
  const ready = years.every((y) => when[y]) && main && other && (!own || dollarsOff || (o.isd && value));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) {
      setNeed(true);
      requestAnimationFrame(() => { const m = form.current?.querySelector<HTMLElement>("[data-missing] input, [data-missing] select, input[data-missing], select[data-missing]"); m?.focus(); m?.scrollIntoView({ block: "center" }); });
      return;
    }
    onDone({ when, main: main === "yes", other: other === "yes" }, own ? { ...o, value } : null);
  };
  const text = (k: "owner" | "address" | "bought" | "moved", type = "text", auto = "off") => (
    <label className="line">{t[k]}<input type={type} value={o[k]} autoComplete={auto} maxLength={120} onChange={(e) => setO({ ...o, [k]: e.target.value })} /></label>
  );

  return (
    <form className={need && !ready ? "ask-card need" : "ask-card"} ref={form} onSubmit={submit} noValidate>
      <h2 ref={top} tabIndex={-1}>{own ? t.title : home}</h2>
      <p className="note">{own ? t.stays : ""} {t.advice}</p>

      {own && (
        <div className="pair-in">
          <label className="line">{t.district}
            <select value={o.isd} data-missing={!o.isd || undefined} onChange={(e) => setO({ ...o, isd: e.target.value })}>
              <option value="" disabled>{t.pick}</option>
              {Object.keys(SCHOOL_RATE).map((k) => <option key={k} value={k}>{nice(k)}</option>)}
              <option value="?">{t.unsure}</option>
            </select>
          </label>
          <label className="line">{t.value}
            <span className="money"><i aria-hidden="true">$</i><input inputMode="numeric" value={price} data-missing={(!dollarsOff && !value) || undefined} placeholder="250,000" autoComplete="off" onChange={(e) => { const n = e.target.value.replace(/[^0-9]/g, "").slice(0, 9); setPrice(n ? Number(n).toLocaleString("en-US") : ""); }} /></span>
          </label>
          <p className="note">{t.valueNote}</p>
        </div>
      )}

      <p className="q">{t.jan1}</p>
      {years.map((y) => <Choice key={y} name={`y${y}`} legend={y} value={when[y]} set={(v) => setWhen({ ...when, [y]: v })} options={[["full", t.yes], ["part", t.part], ["no", t.no]]} />)}
      <p className="note">{t.partNote}</p>

      <Choice name="main" legend={t.main} value={main} set={setMain} options={[["yes", t.yes], ["no", t.no]]} />
      <Choice name="other" legend={t.other} value={other} set={setOther} options={[["yes", t.yes], ["no", t.no]]} />

      {own && (
        <details>
          <summary>{t.more}</summary>
          <p className="note">{t.moreNote}</p>
          {text("owner", "text", "name")}{text("address", "text", "street-address")}{text("bought", "date")}{text("moved", "date")}
        </details>
      )}

      <p className="oath">{t.oath} <a href={SOURCES.exemptions.url} target="_blank" rel="noopener noreferrer">{SOURCES.exemptions.label}</a>, <a href={SOURCES.taxedBack.url} target="_blank" rel="noopener noreferrer">{SOURCES.taxedBack.label}</a></p>
      {need && !ready && <p className="alert" role="alert">{t.missing}</p>}
      <button type="submit" className="go">{t.show}</button>
      <button type="button" className="link" onClick={onBack}>{t.back}</button>
    </form>
  );
}
