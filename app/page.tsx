"use client";
import { useEffect, useRef, useState } from "react";
import { TEXT } from "@/lib/text";
import { SOURCES, daysLeft } from "@/lib/law";
import { Dater } from "./dater";
import { DAY, lastNum, localToday, longDate, todayNum, typedDate, type Lang } from "./dates";

type Verdict = keyof (typeof TEXT)["en"]["v"];
type Year = { year: number; verdict: Verdict; lastDay: string; daysLeft: number; schoolValue: number | null; dollars: number | null };
type Result = { account: string; address: string; isd: string; status: "amber" | "green" | "grey"; estate: boolean; years: Year[] };
type Data = { connected: boolean; results: Result[]; count: { flagged2026: number; byYear: Record<string, number>; homes: number; built: string } | null };

const YEARS = [2024, 2025, 2026];
// Shown before anyone types. A made-up home, never a real one: nobody's house belongs on this page unless they typed it.
const SAMPLE: Result = { account: "SAMPLE", address: "100 SAMPLE ST, DUNCANVILLE", isd: "", status: "amber", estate: false, years: YEARS.map((year) => ({ year, verdict: "not_on_record", lastDay: "", daysLeft: 0, schoolValue: null, dollars: null })) };
const NBC = "https://www.nbcdfw.com/news/local/thousands-of-dallas-county-homeowners-may-be-missing-a-property-tax-break/4072463/";
const money = (n: number) => "$" + n.toLocaleString("en-US");
const num = (n: number) => n.toLocaleString("en-US");
const Out = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

// The homestead box, drawn as the square checkbox on Form 50-114.
function Box({ kind }: { kind: "blank" | "marked" | "missing" }) {
  return (
    <svg className={"box " + kind} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="1.5" y="1.5" width="21" height="21" />
      {kind === "marked" && <path d="M6 6 L18 18 M18 6 L6 18" />}
    </svg>
  );
}

function Head({ lang }: { lang: Lang }) {
  const t = TEXT[lang];
  return <div className="cols-head" aria-hidden="true"><span>{t.colYear}</span><span>{t.colRoll}</span><span>{t.colBox}</span></div>;
}

// The sheet while nothing is loaded: three typed lines and no boxes, so it cannot be read as a verdict.
function Resting({ lang, today }: { lang: Lang; today: number }) {
  const t = TEXT[lang];
  const marks = YEARS.map((year) => ({ year, day: lastNum(year) })).filter((m) => m.day >= today);
  return (
    <>
      <Head lang={lang} />
      <ul className="rows">
        {YEARS.map((y, i) => (
          <li key={y}><div className="row"><span className="yr">{y}</span><span className="what wait">{i === 0 ? t.here : <span className="dots" aria-hidden="true">{". ".repeat(60)}</span>}</span></div></li>
        ))}
      </ul>
      {marks.length > 0 && <div className="rest-rule"><Dater resting min={today} max={marks[marks.length - 1].day + 60} day={today} setDay={() => {}} marks={marks} lang={lang} /></div>}
    </>
  );
}

function Found({ r, lang, today, example }: { r: Result; lang: Lang; today: number; example: boolean }) {
  const t = TEXT[lang];
  const [lived, setLived] = useState<null | boolean>(null);
  const [day, setDay] = useState(today);
  const anim = useRef(0);
  const years = [...r.years].sort((a, b) => a.year - b.year);
  const flagged = years.filter((y) => y.verdict === "not_on_record");
  const stamped = lived === true;
  const left = (year: number) => daysLeft(year, new Date(day * DAY));
  const max = Math.max(...flagged.map((y) => lastNum(y.year)), today) + 60;
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  // Slide the stamp to a day, so the rows close one by one on the way.
  const go = (target: number) => {
    cancelAnimationFrame(anim.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setDay(target);
    const from = day, t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 280), e = 1 - (1 - k) ** 3;
      setDay(Math.round(from + (target - from) * e));
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  const drag = (d: number) => { cancelAnimationFrame(anim.current); setDay(d); };

  const open = flagged.filter((y) => left(y.year) >= 0).map((y) => y.year);
  const shut = flagged.filter((y) => left(y.year) < 0).map((y) => y.year);

  return (
    <div id="result" data-status={r.status}>
      {example && <p className="tag">{t.exTag}</p>}
      {!example && <p className="acct"><Out href={`https://www.dallascad.org/AcctDetailRes.aspx?ID=${r.account}`}>{t.record}: {t.account.toLowerCase()} {r.account}</Out></p>}
      <p className="addr">{r.address}</p>
      <h2 className={"verdict " + r.status}>{t[r.status]}</h2>
      {r.status === "grey" && <p className="note">{t.greyWhy}</p>}
      <Head lang={lang} />
      <ul className="rows">
        {years.map((y) => {
          const mine = y.verdict === "not_on_record";
          const n = left(y.year);
          const inner = (
            <>
              <span className="yr">{y.year}</span>
              <span className="what">
                {t.v[y.verdict]}
                {mine && stamped && <span className="due">{t.lastDay}: {typedDate(lastNum(y.year), lang).line}. {n < 0 ? t.closed : `${n} ${t.days}`}</span>}
              </span>
              <Box kind={y.verdict === "on_record" ? "marked" : mine ? "missing" : "blank"} />
            </>
          );
          return (
            <li key={y.year} className={mine && stamped && n < 0 ? "shut" : undefined}>
              {mine && stamped ? <button type="button" className="row" onClick={() => go(lastNum(y.year))}>{inner}</button> : <div className="row">{inner}</div>}
            </li>
          );
        })}
      </ul>
      {r.estate && <p className="note">{t.estate} <Out href="https://www.dallascad.org/Forms/Exemptions.pdf">dallascad.org</Out></p>}

      {flagged.length > 0 && lived === null && (
        <div className="ask">
          {example && <p className="pre">{t.exAsk}</p>}
          <p>{t.ask} ({flagged.map((y) => y.year).join(", ")})</p>
          <div className="pair">
            <button type="button" className="act" onClick={() => setLived(true)}>{example ? t.exYes : t.yes}</button>
            {!example && <button type="button" className="plain" onClick={() => setLived(false)}>{t.no}</button>}
          </div>
        </div>
      )}
      {lived === false && <p className="note" role="status">{t.noAns}</p>}

      {stamped && (
        <div className="claim">
          <Dater min={today} max={max} day={day} setDay={drag} marks={flagged.map((y) => ({ year: y.year, day: lastNum(y.year) }))} lang={lang} />
          <p className="said" aria-live="polite">
            {t.filedOn(longDate(day, lang))} {open.length ? `${t.open}: ${open.join(", ")}.` : t.noneOpen}{shut.length > 0 && ` ${t.shut}: ${shut.join(", ")}.`}
            {day !== today && <> <button type="button" className="link" onClick={() => go(today)}>{t.today}</button></>}
          </p>
          <p className="fine">{t.daterHelp} {t.rule} (<Out href={SOURCES.late.url}>{SOURCES.late.label}</Out>, <Out href={SOURCES.delinquency.url}>{SOURCES.delinquency.label}</Out>). {t.ruleNote}</p>
          <p className="note">{t.idAsk}</p>
          {example ? <p className="note held">{t.exForm}</p> : <a className="act" href={`/api/form?a=${r.account}&lived=yes&lang=${lang}`}>{t.form}</a>}
          <p className="fine">{t.formNote}</p>
          <details>
            <summary>{t.moreValue}</summary>
            {flagged.map((y) => (
              <p key={y.year} className="fine">
                <b>{y.year}</b>:{" "}
                {y.schoolValue != null && <>{money(y.schoolValue)} {t.value} (<Out href={SOURCES.school.url}>{SOURCES.school.label}</Out>, <Out href={SOURCES.roll.url}>{SOURCES.roll.label}</Out>). </>}
                {y.dollars != null ? money(y.dollars) : t.noRate}
              </p>
            ))}
          </details>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  const [lang, setLang] = useState<Lang>("en");
  const [q, setQ] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [asked, setAsked] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [today, setToday] = useState(todayNum);
  const t = TEXT[lang];
  const run = async (query: string, typed = true) => {
    const r = await fetch("/api/search?q=" + encodeURIComponent(query));
    const d: Data = await r.json();
    setData(d); setAsked(typed); setPicked(d.results.length === 1 ? d.results[0].account : null);
    // On a phone the file sits below the box, so bring it up once there is something in it.
    if (typed && query && window.innerWidth < 900) requestAnimationFrame(() => document.getElementById("file")?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  };
  useEffect(() => { setToday(localToday()); run("", false); }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  // Before a lookup, and when no county file is loaded, the sheet holds the made-up sample.
  const results = asked && data?.connected ? data.results : [];
  const sample = !asked || !data?.connected;
  const found = sample ? SAMPLE : results.find((r) => r.account === picked) ?? null;
  const openYear = YEARS.find((y) => lastNum(y) >= today);
  const by = data?.count?.byYear;
  const built = data?.count?.built ? new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Chicago" }).format(new Date(data.count.built)) : null;
  const openHow = () => { (document.getElementById("how") as HTMLDetailsElement).open = true; };

  return (
    <>
      <main className="sheet">
        <header className="top">
          <span className="brand">{t.title}</span>
          <span className="lang">
            <button type="button" lang="en" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
            <button type="button" lang="es" aria-pressed={lang === "es"} onClick={() => setLang("es")}>Español</button>
          </span>
        </header>

        <div className="cols">
          <div className="left">
            <h1>{t.headline}</h1>
            {by && <p className="why">{t.whyA} <a href="#how" onClick={openHow}>{t.whyNum(num(by["2025"]))}</a> {t.whyB} {t.whyC} <Out href={NBC}>{t.whyEst}</Out> {t.whyD}</p>}
            {openYear && <p className="deadline">{t.deadline(openYear, longDate(lastNum(openYear), lang))} <Out href={SOURCES.late.url}>{SOURCES.late.label}</Out></p>}
            <p className="lead">{t.lead}</p>
            <form id="lookup" onSubmit={(e) => { e.preventDefault(); run(q); }}>
              <input id="address" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.placeholder} maxLength={120} aria-label={t.inputLabel} autoComplete="street-address" enterKeyHint="search" />
              <button className={asked && found?.status === "amber" ? "act quiet" : "act"}>{t.go}</button>
            </form>
          </div>

          <section className="file" id="file" aria-live="polite">
            {asked && data?.connected && results.length === 0 && <p className="note" role="status">{t.none}</p>}
            {results.length > 1 && !found && (
              <div className="pick">
                <p className="note">{results.length} {t.pick}</p>
                <ul>{results.map((r) => <li key={r.account}><button type="button" onClick={() => setPicked(r.account)}>{r.address}</button></li>)}</ul>
              </div>
            )}
            {results.length > 1 && found && <p className="fine"><button type="button" className="link ink" onClick={() => setPicked(null)}>{t.change} ({results.length})</button></p>}
            {found ? <Found key={found.account} r={found} lang={lang} today={today} example={sample} /> : results.length > 1 ? null : <Resting lang={lang} today={today} />}
          </section>
        </div>

        <footer className="county" id="count">
          {by && <p className="count">{t.countMore(num(by["2026"]), num(by["2024"]))}</p>}
          {data && <p className="state" role="status">{data.connected ? <>{built && <><Out href={SOURCES.roll.url}>{t.source(built)}</Out> </>}{t.notConnected}</> : t.noData}</p>}
        </footer>
      </main>

      <section className="below">
        <details id="how">
          <summary>{t.howCount}</summary>
          <p>{t.countRule}</p>
          <p>{t.countNote}</p>
          {data?.count && <p>{num(data.count.homes)} {t.countHomes}.</p>}
          <p>{t.estimateSrc}</p>
          <p className="links"><Out href={NBC}>nbcdfw.com</Out></p>
        </details>
        <details id="sources">
          <summary>{t.src}</summary>
          <ul className="links">{Object.values(SOURCES).map((s) => <li key={s.url}><Out href={s.url}>{s.label}</Out></li>)}</ul>
        </details>
      </section>
    </>
  );
}
