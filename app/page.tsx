"use client";
// One scene: the brick mailbox column at the curb. Pull the door, the box opens, one envelope per tax year sits as deep as it has days left to claim.
import { useEffect, useRef, useState } from "react";
import { TEXT } from "@/lib/text";
import { SOURCES, daysLeft } from "@/lib/law";
import { Ruler } from "./ruler";
import { play, setSound } from "./sound";
import { DAY, lastNum, localToday, longDate, todayNum, typedDate, type Lang } from "./dates";

type Verdict = keyof (typeof TEXT)["en"]["v"];
type Year = { year: number; verdict: Verdict; lastDay: string; daysLeft: number; schoolValue: number | null; rate: number | null; dollars: number | null };
type Result = { account: string; address: string; isd: string; status: "amber" | "green" | "grey"; estate: boolean; years: Year[] };
type Data = { connected: boolean; results: Result[]; sample: Result; count: { flagged2026: number; byYear: Record<string, number>; homes: number; built: string; leftOut2025: number } };

const YEARS = [2024, 2025, 2026];
// Shown before anyone types. A made-up home, never a real one: nobody's house belongs on this page unless they typed it.
// The server sends the same home worked through the real rules (lib/sample.ts). This copy only fills the first paint.
const SAMPLE: Result = { account: "SAMPLE", address: "100 SAMPLE ST, DUNCANVILLE 75137", isd: "", status: "amber", estate: false, years: YEARS.map((year) => ({ year, verdict: "not_on_record", lastDay: "", daysLeft: 0, schoolValue: null, rate: null, dollars: null })) };
const COUNTY_SEARCH = "https://www.dallascad.org/SearchAddr.aspx";
const NBC = "https://www.nbcdfw.com/news/local/thousands-of-dallas-county-homeowners-may-be-missing-a-property-tax-break/4072463/";
const money = (n: number) => "$" + n.toLocaleString("en-US");
const num = (n: number) => n.toLocaleString("en-US");
const Out = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const rot = (a: number) => `rotateX(${-a}deg)`;
const FALL = 35;      // degrees: past this the door drops on its own weight
const SIDE = [-0.13, 0.11, 0]; // each year stands a little to one side so the far ones show

// The homestead box, drawn as the square checkbox on Form 50-114.
function Box({ kind }: { kind: "blank" | "marked" | "missing" }) {
  return (
    <svg className={"box " + kind} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="1.5" y="1.5" width="21" height="21" />
      {kind === "marked" && <path d="M6 6 L18 18 M18 6 L6 18" />}
    </svg>
  );
}

export default function Page() {
  const [lang, setLang] = useState<Lang>("en");
  const [q, setQ] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [today, setToday] = useState(todayNum);
  const [open, setOpen] = useState(false);
  const [mail, setMail] = useState<"out" | "coming" | "in">("out");
  const [lived, setLived] = useState<null | boolean>(null);
  const [day, setDay] = useState(today);
  const [front, setFront] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const [sound, setSnd] = useState(false);
  const [idle, setIdle] = useState(true);
  const [need, setNeed] = useState(false);
  const [hide, setHide] = useState(false); // ?hide in the link: for a screen recording of a real lookup, no address or account is drawn
  const t = TEXT[lang];

  const wall = useRef<HTMLElement>(null);
  const door = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const grip = useRef<{ y: number; a: number; moved: boolean } | null>(null);
  const anim = useRef(0);
  const timers = useRef<number[]>([]);
  const later = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };

  const run = async (query: string, typed = true) => {
    setBusy(typed);
    try {
      // A typed address goes in the body, not the link, so it stays out of the host's request log.
      const r = typed ? await fetch("/api/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q: query }) }) : await fetch("/api/search");
      const d: Data = await r.json();
      setData(d); setAsked(typed); setPicked(d.results.length === 1 ? d.results[0].account : null);
    } finally { setBusy(false); }
  };
  useEffect(() => { const n = localToday(); setToday(n); setDay(n); setHide(new URLSearchParams(location.search).has("hide")); run("", false); return () => { timers.current.forEach(clearTimeout); cancelAnimationFrame(anim.current); }; }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  // Before a lookup the box holds the made-up home. A typed address on a site with no roll gets a plain "not looked up", never the sample.
  const results = asked && data?.connected ? data.results : [];
  const sample = !asked;
  const offline = asked && !!data && !data.connected;
  const found = sample ? data?.sample ?? SAMPLE : results.find((r) => r.account === picked) ?? null;
  const years = found ? [...found.years].sort((a, b) => a.year - b.year) : [];
  const flagged = years.filter((y) => y.verdict === "not_on_record");
  const stamped = lived === true && flagged.length > 0;
  const left = (year: number) => daysLeft(year, new Date(day * DAY));
  const span = lastNum(YEARS[YEARS.length - 1]) - today;
  const max = Math.max(...flagged.map((y) => lastNum(y.year)), today) + 60;
  const openYears = flagged.filter((y) => left(y.year) >= 0).map((y) => y.year);
  const shutYears = flagged.filter((y) => left(y.year) < 0).map((y) => y.year);
  const flagUp = open && stamped && openYears.length > 0;
  const emptyBox = !!found && found.status === "grey" && years[years.length - 1]?.verdict === "mailed_elsewhere";
  const formHref = found ? `/api/form?a=${found.account}&lived=yes&lang=${lang}` : "";
  const formText = sample ? t.exFormGet : t.form;
  const openYear = YEARS.find((y) => lastNum(y) >= today);
  const by = data?.count?.byYear;
  const built = data?.count?.built ? new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Chicago" }).format(new Date(data.count.built)) : null;
  const openHow = () => { (document.getElementById("how") as HTMLDetailsElement).open = true; };

  // The flag clacks when it goes up, and an envelope thuds when its year closes.
  const wasUp = useRef(false), wasShut = useRef(0);
  useEffect(() => { if (flagUp && !wasUp.current) play("flag", 0.28); wasUp.current = flagUp; }, [flagUp]);
  useEffect(() => { if (shutYears.length > wasShut.current) play("thud"); wasShut.current = shutYears.length; }, [shutYears.length]);

  const fresh = () => { setLived(null); setDay(today); setFront(null); };

  // The door. Its angle is set by hand while the knob is held, and by one animation once it is let go.
  const settle = (frames: Keyframe[], ms: number, end: number, done?: () => void) => {
    const d = door.current!;
    const a = d.animate(frames, { duration: ms, fill: "forwards" });
    a.onfinish = () => { d.style.transform = rot(end); a.cancel(); done?.(); };
  };
  const swing = (from: number) => {
    const quick = still();
    setIdle(false); setOpen(true); fresh();
    play("hinge");
    if (quick) { door.current!.style.transform = rot(90); setMail("in"); file.current?.focus({ preventScroll: true }); return; }
    settle([
      { transform: rot(from), easing: "cubic-bezier(.55,0,1,.5)" },
      { transform: rot(90), offset: 0.65, easing: "ease-out" },
      { transform: rot(82), offset: 0.775, easing: "ease-in" },
      { transform: rot(90), offset: 0.875, easing: "ease-out" },
      { transform: rot(87), offset: 0.94, easing: "ease-in" },
      { transform: rot(90) },
    ], 800, 90);
    later(520, () => {
      play("clap"); play("paper", 0.1);
      wall.current?.animate([{ transform: "translateY(0)" }, { transform: "translateY(3px)" }, { transform: "translateY(0)" }], { duration: 110 });
      setMail("coming");
      file.current?.focus({ preventScroll: true });
    });
    later(520 + 380 + 2 * 140 + 60, () => setMail("in"));
  };
  const shut = (from: number, ms = 360) => {
    timers.current.forEach(clearTimeout); timers.current = [];
    setMail("out"); setOpen(false);
    if (still()) { door.current!.style.transform = rot(0); setIdle(true); return; }
    settle([
      { transform: rot(from), easing: "cubic-bezier(.5,0,1,.6)" },
      { transform: rot(0), offset: 0.7, easing: "ease-out" },
      { transform: rot(4), offset: 0.82, easing: "ease-in" },
      { transform: rot(0), offset: 0.91, easing: "ease-out" },
      { transform: rot(1.2), offset: 0.96, easing: "ease-in" },
      { transform: rot(0) },
    ], ms, 0, () => setIdle(true));
    play("clap", (ms * 0.7) / 1000);
  };
  // An empty box never opens the door by itself: the sample has its own labelled link.
  const pull = (from = 0, useSample = false) => {
    const text = q.trim();
    if (!text && !useSample) {
      setNeed(true);
      if (from > 0) shut(from, 220); else setIdle(true);
      input.current?.focus({ preventScroll: true });
      return;
    }
    setNeed(false);
    if (useSample) { setQ(""); setAsked(false); } else { setPicked(null); run(text); }
    swing(from);
  };
  const walk = () => { setQ(""); setAsked(false); fresh(); };
  const again = () => { shut(90); later(380, () => input.current?.focus({ preventScroll: true })); };

  const knobDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (open) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current = { y: e.clientY, a: 0, moved: false };
    setIdle(false);
    door.current!.style.transform = rot(0);
  };
  const knobMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const g = grip.current; if (!g) return;
    const dy = e.clientY - g.y;
    if (Math.abs(dy) > 4) g.moved = true;
    g.a = Math.min(60, Math.max(0, dy * 0.42));
    door.current!.style.transform = rot(g.a);
    if (g.a >= FALL) { grip.current = null; e.currentTarget.releasePointerCapture(e.pointerId); pull(g.a); }
  };
  const knobUp = () => {
    const g = grip.current; if (!g) return;
    grip.current = null;
    if (!g.moved) pull(0);
    else shut(g.a, 220);
  };
  // The page took the touch back to scroll: let the door go, look nothing up.
  const knobCancel = () => {
    const g = grip.current; if (!g) return;
    grip.current = null;
    if (g.a > 0) shut(g.a, 220); else setIdle(true);
  };

  // Slide the ring to a day, so the years close one by one on the way.
  const go = (target: number) => {
    cancelAnimationFrame(anim.current);
    if (still()) return setDay(target);
    const from = day, t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 320), e = 1 - (1 - k) ** 3;
      setDay(Math.round(from + (target - from) * e));
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  const drag = (d: number) => { cancelAnimationFrame(anim.current); setDay(d); };
  const answer = (yes: boolean) => { setLived(yes); if (yes) play("paper"); };
  const toggleSound = () => { const v = !sound; setSnd(v); setSound(v); };

  const oldest = openYears[0];
  const flagBody = (
    <span className="arm">
      <span className="head">{flagUp && <span className="fcount"><b>{left(oldest)}</b><i>{t.flagDays}</i></span>}</span>
    </span>
  );
  const flagLabel = flagUp ? t.flagUp(left(oldest), oldest) + ". " + formText : t.flagDown;

  // One switch, shown in the cap on a laptop and below the curb on a phone, where the raised flag needs the corner.
  const sndBtn = (
    <button type="button" className="snd" aria-label={t.sound} aria-pressed={sound} onClick={toggleSound}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path className="cone" d="M3 9h4l6-5v16l-6-5H3z" />{sound ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 5.5a9 9 0 0 1 0 13" /> : <path d="M16 9l6 6M22 9l-6 6" />}</svg>
            <span>{sound ? t.soundOn : t.soundOff}</span>
          </button>
  );

  return (
    <>
      <main className="wall" ref={wall} data-open={open} data-status={found?.status}>
        <div className="cap">
        <p className="brand"><b>{t.title}</b> <span>{t.place}</span></p>
        <header className="top">
          <button type="button" lang="en" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
          <button type="button" lang="es" aria-pressed={lang === "es"} onClick={() => setLang("es")}>Español</button>
          {sndBtn}
        </header>
        </div>

        <div className="stage">
          {/* The flag: one steel bar on one pivot, screwed into a mortar joint. Up only when something has to go out. */}
          {flagUp
            ? <a className="flag up" href={formHref} aria-label={flagLabel}>{flagBody}</a>
            : <div className="flag" role="img" aria-label={flagLabel}>{flagBody}</div>}
          {!flagUp && <p className="flagnote" aria-hidden="true">{t.flagDown}</p>}

          <div className="frame">
            <div className="inside" id="file" ref={file} tabIndex={-1} inert={!open} aria-live="polite">
              <span className="peek" aria-hidden="true" />
              <svg className="depth" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path className="floor" d="M0 100 L35 56.6 L65 56.6 L100 100 Z" />
                <path d="M0 100 L35 56.6 L65 56.6 L100 100" />
              </svg>

              <div className="back" id="result" data-status={found?.status}>
                <button type="button" className="again" onClick={again}>{t.another}</button>
                {busy && !found && <p className="wallnote" role="status">{t.looking}</p>}
                {!busy && asked && data?.connected && results.length === 0 && <p className="wallnote" role="status">{t.none}</p>}
                {!busy && offline && (
                  <div className="off" role="status">
                    <p className="wallnote">{t.offTitle}</p>
                    <p>{t.offWhy}</p>
                    <p><Out href={COUNTY_SEARCH}>{t.offCounty}</Out></p>
                    <p><button type="button" className="link" onClick={walk}>{t.offSample}</button></p>
                  </div>
                )}
                {!busy && results.length > 1 && !found && (
                  <div className="pick">
                    <p>{results.length} {t.pick}</p>
                    <ul>{results.map((r) => <li key={r.account}><button type="button" onClick={() => { setPicked(r.account); fresh(); }}>{hide ? `${t.match} ${results.indexOf(r) + 1}` : r.address}</button></li>)}</ul>
                  </div>
                )}
                {found && (
                  <>
                    {sample && <p className="tag">{t.exTag}</p>}
                    <p className="addr">{hide && !sample ? t.hidden : found.address}</p>
                    {!sample && !hide && <p className="acct"><Out href={`https://www.dallascad.org/AcctDetailRes.aspx?ID=${found.account}`}>{t.record}: {t.account.toLowerCase()} {found.account}</Out></p>}
                    {results.length > 1 && <p className="acct"><button type="button" className="link" onClick={() => { setPicked(null); fresh(); }}>{t.change} ({results.length})</button></p>}
                    {emptyBox ? <h2 className="verdict painted">{t.mailedAway}</h2> : <h2 className="verdict">{t[found.status]}</h2>}
                    {emptyBox && <ul className="plain-years">{years.map((y) => <li key={y.year}><b>{y.year}</b> {t.v[y.verdict]}</li>)}</ul>}
                  </>
                )}
              </div>

              {found && !emptyBox && (
                <ul className={`mail ${mail}${held ? " held" : ""}`}>
                  {years.map((y, i) => {
                    const mine = y.verdict === "not_on_record";
                    const n = left(y.year);
                    const gone = mine && stamped && n < 0;
                    const isFront = front === y.year;
                    const depth = 0.45 + 0.55 * Math.min(1, Math.max(0, n / span));
                    const s = isFront ? 1 : gone ? 0.3 : 0.82 * depth;
                    const z = isFront ? 50 : Math.round(s * 40);
                    return (
                      <li key={y.year} className={"env" + (gone ? " gone" : "") + (isFront ? " front" : "") + (mine ? " mine" : "")} style={{ "--s": s, "--dx": isFront ? 0 : SIDE[i] ?? 0, "--i": years.length - 1 - i, zIndex: z } as React.CSSProperties}>
                        <button type="button" aria-pressed={isFront} aria-label={`${y.year}. ${t.v[y.verdict]}${mine && stamped ? `. ${t.lastDay}: ${longDate(lastNum(y.year), lang)}. ${n < 0 ? t.closed : `${n} ${t.days}`}` : ""}`} onClick={() => setFront(isFront ? null : y.year)}>
                          <span className="yr">{y.year}</span>
                          <Box kind={y.verdict === "on_record" ? "marked" : mine ? "missing" : "blank"} />
                          <span className="window">{t.v[y.verdict]}</span>
                          {mine && stamped && <span className="due">{gone ? t.closed : <>{t.lastDay}: {typedDate(lastNum(y.year), lang).line}. {n} {t.days}</>}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {stamped && <a className="reply" href={formHref}><small>{t.replyTo}</small>{formText}</a>}
            </div>

            <div className={idle && !q ? "door idle" : "door"} ref={door}>
              <form id="lookup" className="face" inert={open} onSubmit={(e) => { e.preventDefault(); if (!open) pull(0); }}>
                <h1>{t.headline.split(/(?<=\.) /).map((line) => <span key={line}>{line} </span>)}</h1>
                <p className="sub">{t.sub}</p>
                <label htmlFor="address">{t.inputLabel}</label>
                <input id="address" ref={input} value={q} onChange={(e) => { setQ(e.target.value); setNeed(false); }} placeholder={t.placeholder} aria-describedby="trust" maxLength={120} style={hide ? ({ WebkitTextSecurity: "disc" } as React.CSSProperties) : undefined} autoComplete="street-address" enterKeyHint="search" autoCapitalize="characters" spellCheck={false} />
                <p className="tag" id="trust">{need ? <b role="alert">{t.needAddr}</b> : <>{t.trust}{data && <> {data.connected ? t.trustOn : t.trustOff}</>}</>}</p>
                {/* The pull: one cream bar with the knob set in it. Tap it, or drag it down and the door follows the thumb. */}
                <button type="button" className="pull" onPointerDown={knobDown} onPointerMove={knobMove} onPointerUp={knobUp} onPointerCancel={knobCancel} onClick={(e) => { if (e.detail === 0 && !open) pull(0); }}>
                  <span className="knob" aria-hidden="true" />
                  {t.pull}
                </button>
                <button type="button" className="link sample" onClick={() => { if (!open) pull(0, true); }}>{t.trySample}</button>
              </form>
              <span className="face rear" aria-hidden="true" />
            </div>
          </div>

          <aside className="plate" id="count">
            {by ? <p>{t.platePre} <a href="#how" onClick={openHow}>{t.plateHomes(num(by["2025"]))}</a> {t.plateOurs} {t.plateTheirs} <Out href={NBC}>{t.plateEst}</Out> {t.plateMay}</p> : null}
            {openYear && <p>{t.closes(openYear, longDate(lastNum(openYear), lang))} <Out href={SOURCES.late.url}>{SOURCES.late.label}</Out></p>}
          </aside>

          {/* The fallen door is the sill: the January 1 question, then the day ruler. */}
          <div className={mail === "out" ? "sill" : "sill on"} inert={!open}>
            {found && flagged.length > 0 && lived === null && (
              <div className="ask">
                <p>{t.ask} ({flagged.map((y) => y.year).join(", ")})</p>
                <div className="pair">
                  <button type="button" className="act" onClick={() => answer(true)}>{sample ? t.exYes : t.yes}</button>
                  {!sample && <button type="button" className="quiet" onClick={() => answer(false)}>{t.no}</button>}
                </div>
              </div>
            )}
            {lived === false && <p className="sillnote" role="status">{t.noAns}</p>}
            {found && flagged.length === 0 && found.status === "grey" && <p className="sillnote">{t.greyWhy}</p>}
            {stamped && (
              <>
                <Ruler min={today} max={max} day={day} setDay={drag} onGrab={setHeld} marks={flagged.map((y) => ({ year: y.year, day: lastNum(y.year) }))} lang={lang} />
                <p className="said" aria-live="polite">
                  {openYears.length ? `${t.open}: ${openYears.join(", ")}.` : t.noneOpen}{shutYears.length > 0 && ` ${t.shut}: ${shutYears.join(", ")}.`}
                  {day !== today && <> <button type="button" className="link" onClick={() => go(today)}>{t.today}</button></>}
                </p>
              </>
            )}
          </div>
        </div>
        <a className="curb" href="#how" onClick={openHow}>{t.curb} <span aria-hidden="true">↓</span></a>
      </main>

      <section className="below">
        <p className="sndrow">{sndBtn}</p>
        {found && stamped && (
          <div className="notes">
            <h2>{t.before}</h2>
            <p>{t.idAsk}</p>
            <p>{t.formNote}</p>
            <p>{t.daterHelp} {t.rule} (<Out href={SOURCES.late.url}>{SOURCES.late.label}</Out>, <Out href={SOURCES.delinquency.url}>{SOURCES.delinquency.label}</Out>). {t.ruleNote}</p>
            <details open>
              <summary>{t.moreValue}</summary>
              {sample && <p>{t.exValue}</p>}
              {flagged.map((y) => (
                <p key={y.year}>
                  <b>{y.year}</b>:{" "}
                  {y.schoolValue != null && <>{money(y.schoolValue)} {t.value} (<Out href={SOURCES.school.url}>{SOURCES.school.label}</Out>, <Out href={SOURCES.roll.url}>{SOURCES.roll.label}</Out>). </>}
                  {y.dollars != null && y.rate != null ? <>{t.schoolTax(y.year, String(y.rate), money(y.dollars))} (<Out href={SOURCES.rates.url}>{SOURCES.rates.label}</Out>)</> : t.noRate}
                </p>
              ))}
            </details>
          </div>
        )}
        {open && found?.estate && <p className="notes">{t.estate} <Out href="https://www.dallascad.org/Forms/Exemptions.pdf">dallascad.org</Out></p>}
        {data?.connected && <p className="lead">{t.lead}</p>}
        {by && <p className="count">{t.whyA} {t.whyNum(num(by["2025"]))} {t.whyB} {t.whyLeft(num(data!.count.leftOut2025))} {t.countMore(num(by["2026"]), num(by["2024"]))}</p>}
        {data && <p className="state" role="status">{data.connected ? <>{built && <><Out href={SOURCES.roll.url}>{t.source(built)}</Out> </>}{t.notConnected}</> : t.noData}</p>}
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
