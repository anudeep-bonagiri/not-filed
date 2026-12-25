"use client";
// One scene: the brick mailbox column at the curb. Pull the door, the box opens, one envelope per tax year. The year that closes first stands nearest, and each one comes closer as its last day does.
import { useEffect, useRef, useState } from "react";
import { TEXT } from "@/lib/text";
import { DISTRICT, SCHOOL_SHARE, SOURCES, daysLeft, dollarFloor, schoolRate, schoolValueFloor, sendBy } from "@/lib/law";
import { claimYears, partYears, stopReason, type Answers } from "@/lib/claim";
import { After } from "./after";
import { Ask, NO_OWN, type Own } from "./ask";
import { Ruler } from "./ruler";
import { play, setSound } from "./sound";
import { DAY, lastNum, localToday, longDate, todayNum, typedDate, weekdayDate, type Lang } from "./dates";

type Verdict = keyof (typeof TEXT)["en"]["v"];
type Year = { year: number; verdict: Verdict; schoolValue: number | null; rate: number | null; dollars: number | null };
type Result = { account: string; address: string; isd: string; status: "amber" | "green" | "grey"; estate: boolean; years: Year[] };
type Data = { connected: boolean; results: Result[]; sample: Result; count: { flagged2026: number; byYear: Record<string, number>; homes: number; built: string; leftOut2025: number; shared2025: number; tax2025: { all: number; without_shared_names: number } } };

const YEARS = [2024, 2025, 2026];
// Shown before anyone types. A made-up home, never a real one: nobody's house belongs on this page unless they typed it.
// The server sends the same home worked through the real rules (lib/sample.ts). This copy only fills the first paint.
const SAMPLE: Result = { account: "SAMPLE", address: "100 SAMPLE ST, DUNCANVILLE 75137", isd: "", status: "amber", estate: false, years: YEARS.map((year) => ({ year, verdict: "not_on_record", schoolValue: null, rate: null, dollars: null })) };
const ALL_YES: Answers = { when: { 2024: "full", 2025: "full", 2026: "full" }, main: true, other: false };
const NBC = "https://www.nbcdfw.com/news/local/thousands-of-dallas-county-homeowners-may-be-missing-a-property-tax-break/4072463/";
// The city's own 2025-26 budget ordinance: Library, $43,410,031.
const LIBRARY = "https://dallascityhall.com/government/citymanager/Documents/Council%20Materials/26-2959A%20Ordinance.pdf";
const millions = (n: number) => String(Math.round(n / 1e6));
const money = (n: number) => "$" + n.toLocaleString("en-US");
const num = (n: number) => n.toLocaleString("en-US");
const Out = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
// Both addresses below start at the root right after href={ and fetch(, the two shapes deploy/prepare.mjs moves under the public path.
// While recording a real home the browser prints a link's address in its corner, account number and all, so that copy has no address to print.
function FormLink({ account, years, secret, children, ...rest }: { account: string; years: number[]; secret: boolean } & React.ComponentProps<"a">) {
  const go = async () => { const r = await fetch(`/api/form?a=${account}&years=${years.join(",")}`); if (r.ok) save(await r.blob()); };
  if (secret) return <a role="button" tabIndex={0} onClick={go} onKeyDown={(e) => { if (e.key === "Enter") go(); }} {...rest}>{children}</a>;
  return <a href={`/api/form?a=${account}&years=${years.join(",")}`} {...rest}>{children}</a>;
}
const save = (b: Blob) => { const url = URL.createObjectURL(b); Object.assign(document.createElement("a"), { href: url, download: "50-114.pdf" }).click(); setTimeout(() => URL.revokeObjectURL(url), 10000); };
// A visitor's own form is filled here, in the browser. The only thing fetched is the state's empty form.
async function ownForm(own: Own, years: number[]) {
  const [{ fillForm }, r] = await Promise.all([import("@/lib/form"), fetch("/api/form?blank=1")]);
  const pdf = await fillForm(await r.arrayBuffer(), { ...own, years, today: new Date(localToday() * DAY) });
  save(new Blob([pdf as BlobPart], { type: "application/pdf" }));
}
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const rot = (a: number) => `rotateX(${-a}deg)`;
const FALL = 35;      // degrees: past this the door drops on its own weight
const SIDE = [0, -0.11, 0.13]; // each year stands a little to one side so the far ones show
const BACK = [0.82, 0.58, 0.37]; // size by place in line. A claimed year grows past it as its last day comes closer
const SHUT_SIDE = [-0.2, 0, 0.2]; // a closed year goes to the back wall, in order

// The homestead box, drawn as the square checkbox on Form 50-114.
function Box({ kind }: { kind: "blank" | "marked" | "missing" }) {
  return (
    <svg className={"box " + kind} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="1.5" y="1.5" width="21" height="21" />
      {kind === "marked" && <path d="M6 6 L18 18 M18 6 L6 18" />}
    </svg>
  );
}

export function Mailbox({ hasRoll, missing }: { hasRoll: boolean; missing: number }) {
  const [lang, setLang] = useState<Lang>("en");
  const [q, setQ] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [mode, setMode] = useState<"sample" | "lookup" | "own">("sample");
  const [asking, setAsking] = useState<null | "lookup" | "own">(null); // the question card stands in front of the mailbox
  const [ans, setAns] = useState<Answers | null>(null);
  const [own, setOwn] = useState<Own>(NO_OWN);
  const [ownAns, setOwnAns] = useState<Answers | null>(null); // kept, so an answer can be changed without starting over
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [today, setToday] = useState(todayNum);
  const [open, setOpen] = useState(false);
  const [mail, setMail] = useState<"out" | "coming" | "in">("out");
  const [day, setDay] = useState(today);
  const [front, setFront] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const [sound, setSnd] = useState(false);
  const [idle, setIdle] = useState(true);
  const [need, setNeed] = useState(false);
  const [hide, setHide] = useState(false); // ?hide in the link: for a screen recording of a real lookup, no address or account is drawn
  const t = TEXT[lang];
  // With the roll, the door carries the address box. Without it (the public page) one button opens the made-up home.
  const roll = data?.connected ?? hasRoll;

  const wall = useRef<HTMLElement>(null);
  const door = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLDivElement>(null);
  const flag = useRef<HTMLDivElement>(null);
  const sill = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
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
      setData(d); setMode(typed ? "lookup" : "sample"); setPicked(d.results.length === 1 ? d.results[0].account : null);
    } finally { setBusy(false); }
  };
  useEffect(() => { const n = localToday(); setToday(n); setDay(n); setHide(new URLSearchParams(location.search).has("hide")); run("", false); return () => { timers.current.forEach(clearTimeout); cancelAnimationFrame(anim.current); }; }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  // Three things can be in the box: the made-up home, a home looked up offline, or the visitor's own answers.
  const sample = mode === "sample", mine = mode === "own";
  const results = mode === "lookup" && data ? data.results : [];
  const looked = sample ? data?.sample ?? SAMPLE : results.find((r) => r.account === picked) ?? null;
  const found: Result | null = mine ? {
    account: "OWN", address: t.ownHome, isd: own.isd, status: "amber", estate: false,
    years: YEARS.map((year) => ({ year, verdict: "not_on_record", schoolValue: schoolValueFloor(year, own.value, own.isd), rate: schoolRate(year, own.isd), dollars: dollarFloor(year, own.value, own.isd) })),
  } : looked;
  const years = found ? [...found.years].sort((a, b) => a.year - b.year) : [];
  const flagged = years.filter((y) => y.verdict === "not_on_record");
  const stop = ans && stopReason(ans);
  const stamped = !!ans && !stop && flagged.some((y) => ans.when[y.year] === "full");
  const claimed = flagged.filter((y) => (ans ? !stop && ans.when[y.year] === "full" : true)); // before any answer, every flagged year is still a maybe
  const part = ans ? partYears(ans).filter((y) => flagged.some((f) => f.year === y)) : [];
  const onForm = ans ? claimYears(ans, new Date(today * DAY)).filter((y) => claimed.some((c) => c.year === y)) : [];
  const left = (year: number) => daysLeft(year, new Date(day * DAY));
  const span = lastNum(YEARS[YEARS.length - 1]) - today;
  const max = Math.max(...claimed.map((y) => lastNum(y.year)), today) + 60;
  const openYears = claimed.filter((y) => left(y.year) >= 0).map((y) => y.year);
  const shutYears = claimed.filter((y) => left(y.year) < 0).map((y) => y.year);
  // Who stands in front: the claimed year that closes first, then the later ones, then a part year, then the rest.
  const rank = (year: number) => (openYears.includes(year) ? 0 : part.includes(year) ? 1 : 2);
  const order = [...years].sort((a, b) => rank(a.year) - rank(b.year) || a.year - b.year).map((y) => y.year);
  const flagUp = open && stamped && openYears.length > 0;
  // School tax for the years still open on the chosen day. It falls as each year closes. No dollars while a real home is being recorded.
  const shy = hide && mode === "lookup";
  const priced = stamped && !shy && claimed.every((y) => y.dollars != null);
  const claim = claimed.reduce((sum, y) => sum + (left(y.year) >= 0 ? y.dollars ?? 0 : 0), 0);
  const emptyBox = !!found && found.status === "grey" && years[years.length - 1]?.verdict === "mailed_elsewhere";
  const openYear = YEARS.find((y) => lastNum(y) >= today);
  const by = data?.count?.byYear;
  const built = data?.count?.built ? new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Chicago" }).format(new Date(data.count.built)) : null;
  const openHow = () => { (document.getElementById("how") as HTMLDetailsElement).open = true; };

  // The flag clacks when it goes up, and an envelope thuds when its year closes.
  const wasUp = useRef(false), wasShut = useRef(0);
  useEffect(() => { if (flagUp && !wasUp.current) play("flag", 0.28); wasUp.current = flagUp; }, [flagUp]);
  useEffect(() => { if (shutYears.length > wasShut.current) play("thud"); wasShut.current = shutYears.length; }, [shutYears.length]);

  // On a short screen the question lands under the fold and the flag above it. Bring each into view when it matters.
  const show = (el: Element | null, block: ScrollLogicalPosition) => el?.scrollIntoView({ block, behavior: still() ? "auto" : "smooth" });

  const fresh = () => { setAns(null); setDay(today); setFront(null); };

  // The door. Its angle is set by hand while the knob is held, and by one animation once it is let go.
  const settle = (frames: Keyframe[], ms: number, end: number, done?: () => void) => {
    const d = door.current!;
    const a = d.animate(frames, { duration: ms, fill: "forwards" });
    a.onfinish = () => { d.style.transform = rot(end); a.cancel(); done?.(); };
  };
  const swing = (from: number, keep = false) => {
    const quick = still();
    setIdle(false); setOpen(true); if (!keep) fresh();
    play("hinge");
    if (quick) { door.current!.style.transform = rot(90); setMail("in"); file.current?.focus({ preventScroll: true }); show(sill.current, "nearest"); return; }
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
      show(sill.current, "nearest");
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
  // With the address box on the door, an empty box never opens it: the sample has its own labelled link.
  const pull = (from = 0, useSample = !roll) => {
    const text = q.trim();
    if (!text && !useSample) {
      setNeed(true);
      if (from > 0) shut(from, 220); else setIdle(true);
      input.current?.focus({ preventScroll: true });
      return;
    }
    setNeed(false);
    if (useSample) { setQ(""); setMode("sample"); } else { setPicked(null); run(text); }
    swing(from);
  };
  const again = () => { shut(90); later(380, () => (input.current ?? handle.current)?.focus({ preventScroll: true })); };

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
  // The answers are in. The flag may have to come into view, and the button just pressed is gone.
  const answered = (a: Answers) => {
    setAns(a); setDay(today); setFront(null);
    play("paper");
    later(60, () => {
      if (flag.current && flag.current.getBoundingClientRect().top < 84) show(wall.current, "start");
      sill.current?.querySelector<HTMLElement>("[role=slider], button")?.focus({ preventScroll: true });
    });
  };
  const card = (which: "lookup" | "own") => { cancelAnimationFrame(anim.current); setAsking(which); };
  const cardDone = (a: Answers, o: Own | null) => {
    setAsking(null);
    window.scrollTo({ top: 0 });
    if (!o) { answered(a); return; }
    // The visitor's own mailbox starts shut and opens on their years.
    timers.current.forEach(clearTimeout); timers.current = [];
    setOwn(o); setOwnAns(a); setMode("own"); setAns(a); setDay(today); setFront(null); setMail("out"); setOpen(false);
    door.current!.style.transform = rot(0);
    later(450, () => swing(0, true));
  };
  const toggleSound = () => { const v = !sound; setSnd(v); setSound(v); };

  const oldest = openYears[0];
  const flagBody = (
    <span className="arm">
      <span className="head">{flagUp
        ? <span className="fcount"><b>{left(oldest)}</b><i>{t.flagDays}</i></span>
        : <svg className="letter" viewBox="0 0 28 20" aria-hidden="true"><path d="M1.5 1.5h25v17h-25zL14 11.5 26.5 1.5" /></svg>}</span>
    </span>
  );
  const flagLabel = flagUp ? t.flagUp(left(oldest), oldest) : t.flagDown;

  // One switch, shown in the cap on a laptop and below the curb on a phone, where the raised flag needs the corner.
  const sndBtn = (
    <button type="button" className="snd" aria-label={t.sound} aria-pressed={sound} onClick={toggleSound}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path className="cone" d="M3 9h4l6-5v16l-6-5H3z" />{sound ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 5.5a9 9 0 0 1 0 13" /> : <path d="M16 9l6 6M22 9l-6 6" />}</svg>
            <span>{sound ? t.soundOn : t.soundOff}</span>
          </button>
  );

  return (
    <>
      <main className="wall" ref={wall} data-roll={roll} data-open={open} data-asking={!!asking} data-status={found?.status}>
        <div className="cap">
        <p className="brand"><b>{t.title}</b> <span>{t.place}</span></p>
        <nav className="top" aria-label={t.nav}>
          <button type="button" lang="en" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
          <button type="button" lang="es" aria-pressed={lang === "es"} onClick={() => setLang("es")}>Español</button>
          {sndBtn}
        </nav>
        </div>

        {asking && <Ask lang={lang} years={asking === "own" ? YEARS : flagged.map((y) => y.year)} own={asking === "own" ? own : null} first={asking === "own" ? ownAns : ans} home={hide ? t.hidden : found?.address ?? null} onDone={cardDone} onBack={() => setAsking(null)} />}

        <div className="stage">
          {/* The mailbox flag, fixed to the side of the box, with a letter on it. Up only when something has to go out. */}
          <div className="post" ref={flag}>
            <div className={flagUp ? "flag up" : "flag"} role="img" aria-label={flagLabel}>{flagBody}</div>
          </div>

          <div className="frame">
            <div className="inside" id="file" ref={file} tabIndex={-1} inert={!open} aria-live="polite">
              <span className="peek" aria-hidden="true" />
              <svg className="depth" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path className="floor" d="M0 100 L35 56.6 L65 56.6 L100 100 Z" />
                <path d="M0 100 L35 56.6 L65 56.6 L100 100" />
              </svg>

              <div className="back" id="result" data-status={found?.status}>
                <button type="button" className="again" onClick={again}>{roll && !mine ? t.another : t.shutDoor}</button>
                {busy && !found && <p className="wallnote" role="status">{t.looking}</p>}
                {!busy && mode === "lookup" && data?.connected && results.length === 0 && <p className="wallnote" role="status">{t.none}</p>}
                {!busy && results.length > 1 && !found && (
                  <div className="pick">
                    <p>{results.length} {t.pick}</p>
                    <ul>{results.map((r) => <li key={r.account}><button type="button" onClick={() => { setPicked(r.account); fresh(); }}>{hide ? `${t.match} ${results.indexOf(r) + 1}` : r.address}</button></li>)}</ul>
                  </div>
                )}
                {found && (
                  <>
                    {!results.length && <p className="tag">{mine ? t.ownTag : t.exTag}</p>}
                    <p className="addr">{shy ? t.hidden : found.address}</p>
                    {mode === "lookup" && !hide && <p className="acct"><Out href={`https://www.dallascad.org/AcctDetailRes.aspx?ID=${found.account}`}>{t.record}: {t.account.toLowerCase()} {found.account}</Out></p>}
                    {results.length > 1 && <p className="acct"><button type="button" className="link" onClick={() => { setPicked(null); fresh(); }}>{t.change} ({results.length})</button></p>}
                    {emptyBox ? <h2 className="verdict painted">{t.mailedAway}</h2> : priced ? <h2 className="verdict claim"><b>{money(claim)}</b> <a href="#dollars">{t.claim}</a></h2> : <h2 className="verdict">{ans && !stamped ? (part.length > 0 ? t.partOnly(part.join(", ")) : t.nothing) : mine ? t.noDollars : t[found.status]}</h2>}
                    {flagUp && <p className="sendby">{t.send(oldest, weekdayDate(sendBy(oldest), lang))}</p>}
                    {emptyBox && <ul className="plain-years">{years.map((y) => <li key={y.year}><b>{y.year}</b> {t.v[y.verdict]}</li>)}</ul>}
                  </>
                )}
              </div>

              {found && !emptyBox && (
                <ul className={`mail ${mail}${held ? " held" : ""}`}>
                  {years.map((y, i) => {
                    const live = claimed.some((c) => c.year === y.year);
                    const w = ans?.when[y.year];
                    const says = w && (mine || w !== "full") ? t.w[w] : t.v[y.verdict];
                    const n = left(y.year);
                    const gone = live && stamped && n < 0;
                    const isFront = front === y.year && !gone;
                    const place = order.indexOf(y.year);
                    const near = place === 0 ? 1 : 1 - 0.55 * Math.min(1, Math.max(0, n / span));
                    const s = isFront ? 1 : gone ? 0.3 : live ? Math.max(0.82 * near, BACK[place]) : BACK[place];
                    const z = isFront ? 50 : Math.round(s * 40);
                    return (
                      <li key={y.year} className={"env" + (gone ? " gone" : "") + (isFront ? " front" : "") + (live ? " mine" : "")} style={{ "--s": s, "--dx": isFront ? 0 : gone ? SHUT_SIDE[i] : SIDE[place] * (shutYears.length ? -1 : 1), "--i": place, zIndex: z } as React.CSSProperties}>
                        <button type="button" aria-pressed={isFront} aria-label={`${y.year}. ${says}${live && stamped ? `. ${t.lastDay}: ${longDate(lastNum(y.year), lang)}. ${n < 0 ? t.closed : `${n} ${t.days}`}` : ""}`} onClick={() => setFront(isFront ? null : y.year)}>
                          <span className="yr">{y.year}</span>
                          <Box kind={y.verdict === "on_record" ? "marked" : live ? "missing" : "blank"} />
                          <span className="window">{says}</span>
                          {live && stamped && <span className="due">{gone ? t.closed : <>{t.lastDay}: {typedDate(lastNum(y.year), lang).line}. {n} {t.days}</>}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {found && stamped && (sample
                ? <button type="button" className="reply" onClick={() => card("own")}><small>{t.useOwnWhy}</small>{t.useOwn}</button>
                : onForm.length > 0 && (mine
                  ? <button type="button" className="reply" onClick={() => ownForm(own, onForm).catch(() => window.open(SOURCES.form.url, "_blank", "noopener"))}><small>{t.replyTo}</small>{t.getForm}</button>
                  : <FormLink className="reply" account={found.account} years={onForm} secret={shy}><small>{t.replyTo}</small>{t.getForm}</FormLink>))}
            </div>

            <div className={idle && !q ? "door idle" : "door"} ref={door}>
              <form id="lookup" className="face" inert={open} onSubmit={(e) => { e.preventDefault(); if (!open) pull(0); }}>
                <h1>{t.headline.split(/(?<=\.) /).map((line) => <span key={line}>{line} </span>)}</h1>
                <p className="sub">{t.sub(num(missing))}</p>
                {roll && <label htmlFor="address">{t.inputLabel}</label>}
                {roll && <input id="address" ref={input} value={q} onChange={(e) => { setQ(e.target.value); setNeed(false); }} placeholder={t.placeholder} aria-describedby="trust" maxLength={120} style={hide ? ({ WebkitTextSecurity: "disc" } as React.CSSProperties) : undefined} autoComplete="street-address" enterKeyHint="search" autoCapitalize="characters" spellCheck={false} />}
                <p className="tag" id="trust">{need ? <b role="alert">{t.needAddr}</b> : `${t.trust} ${roll ? t.trustOn : t.trustOff}`.trim()}</p>
                {/* The pull: one cream bar with the knob set in it. Tap it, or drag it down and the door follows the thumb. A pointer is handled by the knob, so only a key press submits. */}
                <button type="submit" className="pull" ref={handle} aria-describedby="trust" onPointerDown={knobDown} onPointerMove={knobMove} onPointerUp={knobUp} onPointerCancel={knobCancel} onClick={(e) => { if (e.detail !== 0) e.preventDefault(); }}>
                  <span className="knob" aria-hidden="true" />
                  {roll ? t.pull : t.pullSample}
                </button>
                {roll ? (
                  <p className="own">
                    <button type="button" className="link sample" onClick={() => card("own")}>{t.useOwn}</button>
                    <button type="button" className="link sample" onClick={() => { if (!open) pull(0, true); }}>{t.trySample}</button>
                  </p>
                ) : <button type="button" className="mine-too" onClick={() => card("own")}>{t.useOwn}</button>}
              </form>
              <span className="face rear" aria-hidden="true" />
            </div>
          </div>

          {/* The fallen door is the sill: the January 1 question, then the day ruler. */}
          <div className={mail === "out" ? "sill" : "sill on"} ref={sill} inert={!open}>
            {found && flagged.length > 0 && !ans && (
              <div className="ask">
                <p>{sample ? t.sampleAsk : t.askFirst}</p>
                <button type="button" className="act" onClick={() => (sample ? answered(ALL_YES) : card("lookup"))}>{sample ? t.exYes : t.answerNow}</button>
              </div>
            )}
            {ans && !stamped && (
              <div className="ask">
                <p role="status">{t.stop[stop ?? (part.length ? "part" : "none")]} <a href={`tel:+1${DISTRICT.phone.replace(/\D/g, "")}`}>{DISTRICT.phone}</a></p>
                <button type="button" className="act" onClick={() => card(mine ? "own" : "lookup")}>{t.changeAnswers}</button>
              </div>
            )}
            {found && flagged.length === 0 && found.status === "grey" && <p className="sillnote">{t.greyWhy}</p>}
            {stamped && (
              <>
                <Ruler min={today} max={max} day={day} setDay={drag} onGrab={setHeld} marks={claimed.map((y) => ({ year: y.year, day: lastNum(y.year) }))} lang={lang} />
                <p className="said" aria-live="polite">
                  {openYears.length ? `${t.open}: ${openYears.join(", ")}.` : t.noneOpen}{shutYears.length > 0 && ` ${t.shut}: ${shutYears.join(", ")}.`}
                  {day !== today ? <> <button type="button" className="link" onClick={() => go(today)}>{t.today}</button></>
                    : sample ? found && <> <FormLink className="link" account={found.account} years={onForm} secret={false}>{t.seeForm}</FormLink></>
                    : <> <button type="button" className="link" onClick={() => card(mine ? "own" : "lookup")}>{t.changeAnswers}</button></>}
                </p>
              </>
            )}
          </div>
        </div>
        <a className="curb" href="#more" onClick={openHow}>{t.curb} <span aria-hidden="true">↓</span></a>
      </main>

      <section className="below" id="more">
        {found && ans && !stop && !asking && (claimed.length > 0 || part.length > 0) && (
          <After lang={lang} claim={onForm} part={part} rows={claimed} sample={sample} shy={shy} share={found && SCHOOL_SHARE[found.isd]}
            known={{ owner: !mine || !!own.owner, address: !mine || !!own.address, dates: mine && !!own.bought && !!own.moved }} />
        )}
        {open && found?.estate && <p className="notes">{t.estate} <Out href="https://www.dallascad.org/Forms/Exemptions.pdf">dallascad.org</Out></p>}
        {by && <p className="tally">{t.tallyPre} <a href="#how" onClick={openHow}>{t.tallyHomes(num(by["2025"]))}</a> {t.tallyMay}</p>}
        {data?.count && <p>{t.tallyMoney(millions(data.count.tax2025.without_shared_names))} <Out href={LIBRARY}>{t.libraryLink}</Out></p>}
        <p>{t.what}</p>
        {openYear && <p>{t.closes(openYear, longDate(lastNum(openYear), lang))} <Out href={SOURCES.notice.url}>{SOURCES.notice.label}</Out></p>}
        {data && <p className="state" role="status">{t.about} {data.connected ? <>{t.lookup} {built && <><Out href={SOURCES.roll.url}>{t.source(built)}</Out> </>}{t.notConnected}</> : t.noData}</p>}
        <details id="how">
          <summary>{t.howCount}</summary>
          {by && <p>{t.whyA} {t.whyNum(num(by["2025"]))} {t.whyB} {t.whyLeft(num(data!.count.leftOut2025))} {t.countMore(num(by["2026"]), num(by["2024"]))}</p>}
          {data?.count && <p>{t.countShared(num(data.count.shared2025))} {t.countMoney(millions(data.count.tax2025.without_shared_names), num(by!["2025"] - data.count.shared2025), millions(data.count.tax2025.all))}</p>}
          <p>{t.countRule}</p>
          <p>{t.countNote}</p>
          {data?.count && <p>{num(data.count.homes)} {t.countHomes}.</p>}
          <p>{t.estimateSrc} {t.already}</p>
          <p className="links row"><Out href={NBC}>nbcdfw.com</Out><Out href={SOURCES.search.url}>{SOURCES.search.label}</Out><Out href={SOURCES.map.url}>{SOURCES.map.label}</Out></p>
        </details>
        <details id="sources">
          <summary>{t.src}</summary>
          <ul className="links row">{Object.values(SOURCES).map((s) => <li key={s.url}><Out href={s.url}>{s.label}</Out></li>)}</ul>
        </details>
        <p className="sndrow">{sndBtn}</p>
      </section>
    </>
  );
}
