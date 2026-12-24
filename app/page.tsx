"use client";
import { useEffect, useState } from "react";
import { TEXT } from "@/lib/text";
import { SOURCES } from "@/lib/law";

type Year = { year: number; verdict: keyof (typeof TEXT)["en"]["v"]; lastDay: string; daysLeft: number; schoolValue: number | null; dollars: number | null };
type Result = { account: string; address: string; isd: string; status: "amber" | "green" | "grey"; estate: boolean; years: Year[] };
type Data = { connected: boolean; results: Result[]; count: { flagged2026: number; homes: number } | null };

const COLOR = { amber: "#b45309", green: "#15803d", grey: "#57534e" };
const BG = { amber: "#fef3c7", green: "#dcfce7", grey: "#e7e5e4" };
const money = (n: number) => "$" + n.toLocaleString("en-US");
const NBC = "https://www.nbcdfw.com/news/local/thousands-of-dallas-county-homeowners-may-be-missing-a-property-tax-break/4072463/";

function Card({ r, lang }: { r: Result; lang: "en" | "es" }) {
  const t = TEXT[lang];
  const [lived, setLived] = useState<null | boolean>(null);
  const flagged = r.years.filter((y) => y.verdict === "not_on_record");
  return (
    <section data-status={r.status} style={{ background: BG[r.status], borderLeft: `6px solid ${COLOR[r.status]}`, borderRadius: 8, padding: 16, margin: "16px 0" }}>
      <div style={{ fontWeight: 700 }}>{r.address}</div>
      <h2 style={{ color: COLOR[r.status], margin: "6px 0 10px", fontSize: 20 }}>{t[r.status]}</h2>
      {r.status === "grey" && <p style={{ margin: "0 0 8px" }}>{t.greyWhy}</p>}
      <ul style={{ paddingLeft: 18, margin: 0 }}>
        {r.years.map((y) => (<li key={y.year}><b>{y.year}</b>: {t.v[y.verdict]}</li>))}
      </ul>
      <p style={{ fontSize: 13 }}><a href={`https://www.dallascad.org/AcctDetailRes.aspx?ID=${r.account}`} target="_blank" rel="noreferrer">{t.record} {r.account}</a></p>
      {r.estate && <p>{t.estate} <a href="https://www.dallascad.org/Forms/Exemptions.pdf" target="_blank" rel="noreferrer">dallascad.org</a></p>}
      {flagged.length > 0 && lived === null && (
        <div>
          <p style={{ fontWeight: 600 }}>{t.ask} ({flagged.map((y) => y.year).join(", ")})</p>
          <button onClick={() => setLived(true)} style={btn}>{t.yes}</button>{" "}
          <button onClick={() => setLived(false)} style={{ ...btn, background: "#fff", color: "#1c1c1c" }}>{t.no}</button>
        </div>
      )}
      {lived === false && <p>{t.noAns}</p>}
      {lived === true && (
        <div>
          {flagged.map((y) => (
            <div key={y.year} style={{ background: "#fff", borderRadius: 6, padding: 10, margin: "8px 0" }}>
              <b>{y.year}</b>
              {y.schoolValue != null && <div>{money(y.schoolValue)} {t.value} (<a href={SOURCES.school.url} target="_blank" rel="noreferrer">{SOURCES.school.label}</a>, <a href={SOURCES.roll.url} target="_blank" rel="noreferrer">{SOURCES.roll.label}</a>).</div>}
              <div>{y.dollars != null ? money(y.dollars) : t.noRate}</div>
              <div>{t.lastDay}: <b>{y.lastDay}</b>, {y.daysLeft} {t.days} (<a href={SOURCES.late.url} target="_blank" rel="noreferrer">{SOURCES.late.label}</a>, <a href={SOURCES.delinquency.url} target="_blank" rel="noreferrer">{SOURCES.delinquency.label}</a>).</div>
            </div>
          ))}
          <p>{t.idAsk}</p>
          <a href={`/api/form?a=${r.account}&lived=yes&lang=${lang}`} style={{ ...btn, display: "inline-block", textDecoration: "none" }}>{t.form}</a>
          <p style={{ fontSize: 13 }}>{t.formNote}</p>
        </div>
      )}
    </section>
  );
}
const btn: React.CSSProperties = { background: "#1c1c1c", color: "#fff", border: "1px solid #1c1c1c", borderRadius: 6, padding: "10px 14px", fontSize: 16, cursor: "pointer" };

export default function Page() {
  const [lang, setLang] = useState<"en" | "es">("en");
  const [q, setQ] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [asked, setAsked] = useState(false);
  const t = TEXT[lang];
  const run = async (query: string) => { const r = await fetch("/api/search?q=" + encodeURIComponent(query)); setData(await r.json()); };
  useEffect(() => { run(""); }, []);
  return (
    <main style={{ maxWidth: 680, margin: "0 auto", padding: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ margin: 0 }}>{t.title}</h1>
        <button onClick={() => setLang(lang === "en" ? "es" : "en")} style={{ ...btn, background: "#fff", color: "#1c1c1c", padding: "6px 10px" }}>{lang === "en" ? "Español" : "English"}</button>
      </div>
      <p>{t.lead}</p>
      {data && <p role="status" style={{ background: "#fff", border: "1px dashed #a8a29e", padding: 8, fontSize: 13 }}>{data.connected ? t.notConnected : t.noData}</p>}
      <form onSubmit={(e) => { e.preventDefault(); setAsked(true); run(q); }} style={{ display: "flex", gap: 8 }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.placeholder} maxLength={120} aria-label={t.placeholder} style={{ flex: 1, fontSize: 18, padding: 10, borderRadius: 6, border: "1px solid #a8a29e" }} />
        <button style={btn}>{t.go}</button>
      </form>
      {asked && data?.connected && data.results.length === 0 && <p>{t.none}</p>}
      {asked && data?.results.map((r) => <Card key={r.account + lang} r={r} lang={lang} />)}
      {data?.count && (
        <section style={{ marginTop: 28, borderTop: "1px solid #d6d3d1", paddingTop: 12 }}>
          <div style={{ fontSize: 34, fontWeight: 800 }}>{data.count.flagged2026.toLocaleString("en-US")}</div>
          <p style={{ margin: "4px 0" }}>{t.countA}</p>
          <p style={{ margin: "4px 0" }}>{t.countB} <a href={NBC} target="_blank" rel="noreferrer">nbcdfw.com</a></p>
          <p style={{ margin: "4px 0" }}>{t.countC}</p>
        </section>
      )}
      <footer style={{ marginTop: 24, fontSize: 13 }}>{t.src}: {Object.values(SOURCES).map((s) => (<span key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a>{" · "}</span>))}</footer>
    </main>
  );
}
