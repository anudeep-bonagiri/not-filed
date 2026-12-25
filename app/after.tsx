"use client";
// Below the mailbox once the questions are answered: what is left on the form, where it goes, and where the dollars and
// dates come from. Every fact about sending it is from the appraisal district's own pages, read on December 24, 2026.
import { TEXT } from "@/lib/text";
import { DISTRICT, SOURCES, sendBy } from "@/lib/law";
import { DAY, longDate, type Lang } from "./dates";

export type Row = { year: number; schoolValue: number | null; rate: number | null; dollars: number | null };
const Out = ({ s, children }: { s: { label: string; url: string }; children?: React.ReactNode }) => <a href={s.url} target="_blank" rel="noopener noreferrer">{children ?? s.label}</a>;
const money = (n: number) => "$" + n.toLocaleString("en-US");

export function After({ lang, claim, part, rows, known, sample, shy, share }: {
  lang: Lang; claim: number[]; part: number[]; rows: Row[]; known: { owner: boolean; address: boolean; dates: boolean }; sample: boolean; shy: boolean; share?: number;
}) {
  const t = TEXT[lang].after;
  const day = (d: Date) => longDate(d.getTime() / DAY, lang);
  return (
    <div className="notes">
      {part.length > 0 && <div className="maybe"><h2>{t.maybe(part.join(", "))}</h2><p>{t.maybeWhy} (<Out s={SOURCES.partYear} />, <Out s={SOURCES.taxedBack} />)</p></div>}
      {claim.length > 0 && (
        <>
          <h2>{t.left}</h2>
          <ul className="todo">
            <li>{known.owner ? t.id : t.nameId}</li>
            <li>{t.share}</li>
            {(!known.address || !known.dates) && <li>{known.address ? t.dates : known.dates ? t.address : t.addressDates}</li>}
            <li>{t.yesNo}</li>
            <li>{t.sign}</li>
            <li><b>{t.copy}</b> {t.match}</li>
          </ul>
          {lang === "es" && <p>{t.english} <a href="https://comptroller.texas.gov/forms/50-114-s.pdf" target="_blank" rel="noopener noreferrer">50-114-s</a></p>}
          <p>{t.older} (<Out s={SOURCES.older} />)</p>

          <h2>{t.send}</h2>
          <ul className="todo">
            <li><b>{t.online}</b> {t.onlineHow} <Out s={SOURCES.search} /></li>
            <li><b>{t.mail}</b> {DISTRICT.name}, {DISTRICT.street}, {DISTRICT.city}</li>
            <li><b>{t.call}</b> <a href={`tel:+1${DISTRICT.phone.replace(/\D/g, "")}`}>{DISTRICT.phone}</a></li>
          </ul>
          <p>{t.free} (<Out s={SOURCES.notice} />, <Out s={SOURCES.contact} />)</p>
        </>
      )}

      {!shy && rows.length > 0 && (
        <details id="dollars" open>
          <summary>{t.money}</summary>
          <p>{sample && t.sampleValue} {t.value}</p>
          <ul className="sums">
            {rows.map((y) => (
              <li key={y.year}><b>{y.year}</b>{" "}
                {y.schoolValue != null && y.dollars != null && y.rate != null ? <><span>{money(y.schoolValue)} {t.rate(String(y.rate))}</span> <b>{money(y.dollars)}</b></> : <span>{t.noRate}</span>}
              </li>
            ))}
          </ul>
          {share && <p>{t.share10(String(share * 100))}</p>}
          <p>{t.schoolOnly} {t.refund}</p>
          <p className="links row">{[SOURCES.late, SOURCES.school, SOURCES.rates, ...(share ? [SOURCES.local] : [])].map((s) => <Out key={s.label} s={s} />)}</p>
        </details>
      )}
      {claim.length > 0 && (
        <details>
          <summary>{t.why}</summary>
          <p>{t.whyDistrict} <Out s={SOURCES.notice} /></p>
          <p>{t.whyLaw} <Out s={SOURCES.late} />, <Out s={SOURCES.delinquency} /></p>
          <p>{t.whyForm} <Out s={SOURCES.form} /></p>
          <p>{t.whySend} {claim.map((y) => `${y}: ${day(sendBy(y))}`).join(". ")}.</p>
        </details>
      )}
    </div>
  );
}
