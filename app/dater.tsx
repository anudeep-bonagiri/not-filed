"use client";
// The dater: a round date stamp on a day ruler. Move it and each year's row is tested against that day.
import { useEffect, useRef, useState } from "react";
import { TEXT } from "@/lib/text";
import { DAY, longDate, typedDate, type Lang } from "./dates";

const PAD = 14;      // ruler inset from each edge
const R = 58;        // half the stamp's box
const BASE = 150;    // y of the ruler line when the stamp sits above it
const REST = 34;     // y of the ruler line when it waits with no stamp
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

type Mark = { year: number; day: number };

export function Dater({ min, max, day, setDay, marks, lang, resting = false }: { min: number; max: number; day: number; setDay: (d: number) => void; marks: Mark[]; lang: Lang; resting?: boolean }) {
  const t = TEXT[lang];
  const BASE_Y = resting ? REST : BASE, H = BASE_Y + 62;
  const wrap = useRef<HTMLDivElement>(null);
  const grab = useRef<number | null>(null);
  const [w, setW] = useState(350);
  useEffect(() => {
    const el = wrap.current!;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const x = (d: number) => PAD + ((d - min) / (max - min)) * (w - 2 * PAD);
  const px = x(day);
  const cx = clamp(px, R, w - R);
  const fromX = (clientX: number) => {
    const b = wrap.current!.getBoundingClientRect();
    return Math.round(min + clamp((clientX - b.left - PAD) / (b.width - 2 * PAD), 0, 1) * (max - min));
  };

  // Month ticks, longer on January 1.
  const ticks: { x: number; jan: boolean }[] = [];
  const d0 = new Date(min * DAY);
  for (let y = d0.getUTCFullYear(), m = d0.getUTCMonth(); ; m++) {
    const n = Date.UTC(y, m, 1) / DAY;
    if (n > max) break;
    if (n >= min) ticks.push({ x: x(n), jan: new Date(n * DAY).getUTCMonth() === 0 });
  }

  const down = (fromStamp: boolean) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = fromStamp ? e.clientX - (wrap.current!.getBoundingClientRect().left + px) : 0;
    if (!fromStamp) setDay(fromX(e.clientX));
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => { if (grab.current != null) setDay(fromX(e.clientX - grab.current)); };
  const up = () => { grab.current = null; };
  const key = (e: React.KeyboardEvent) => {
    const step: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 30, PageDown: -30 };
    let next: number | null = null;
    if (e.key in step) next = day + step[e.key];
    else if (e.key === "Home") next = min;
    else if (e.key === "End") next = max;
    if (next == null) return;
    e.preventDefault(); setDay(clamp(next, min, max));
  };

  const date = typedDate(day, lang);
  return (
    <div className={resting ? "dater resting" : "dater"} ref={wrap} style={{ height: H }}>
      <svg className="rule" width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true">
        {!resting && <line x1={cx} y1={R} x2={px} y2={BASE_Y} className="ink-blue" strokeWidth="1.5" />}
        <text x={w - PAD} y={BASE_Y - 18} textAnchor="end" className="rule-cap">{t.ruleCap}</text>
        <line x1={PAD} y1={BASE_Y} x2={w - PAD} y2={BASE_Y} className="ink" strokeWidth="1" />
        {ticks.map((k) => <line key={k.x} x1={k.x} y1={BASE_Y - (k.jan ? 12 : 6)} x2={k.x} y2={BASE_Y} className="ink" strokeWidth="1" />)}
        {marks.map((m) => {
          const mx = x(m.day);
          const anchor = mx < 52 ? "start" : mx > w - 52 ? "end" : "middle";
          const tx = anchor === "start" ? mx - 6 : anchor === "end" ? mx + 6 : mx;
          return (
            <g key={m.year}>
              <line x1={mx} y1={BASE_Y} x2={mx} y2={BASE_Y + 10} className="ink" strokeWidth="1" />
              <rect x={mx - 5.5} y={BASE_Y + 10} width="11" height="11" className={day > m.day ? "mark shut" : "mark"} />
              <text x={tx} y={BASE_Y + 38} textAnchor={anchor} className={day > m.day ? "mark-label shut" : "mark-label"}>{m.year}</text>
              <text x={tx} y={BASE_Y + 54} textAnchor={anchor} className="mark-date">{typedDate(m.day, lang).line}</text>
            </g>
          );
        })}
        {!resting && <circle cx={px} cy={BASE_Y} r="5" className="fill-blue" />}
      </svg>
      {!resting && <div className="stamp" style={{ transform: `translateX(${cx - R}px)` }} onPointerDown={down(true)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-hidden="true">
        <svg width={R * 2} height={R * 2} viewBox="0 0 116 116">
          <defs>
            <path id="ring-top" d="M 18,58 A 40,40 0 0 1 98,58" />
            <path id="ring-bottom" d="M 9,58 A 49,49 0 0 0 107,58" />
          </defs>
          <g transform="rotate(-6 58 58)">
            <circle cx="58" cy="58" r="54" className="ring" />
            <text className="ring-text"><textPath href="#ring-top" startOffset="50%" textAnchor="middle">{t.ringTop}</textPath></text>
            <text className={lang === "es" ? "ring-text small" : "ring-text low"}><textPath href="#ring-bottom" startOffset="50%" textAnchor="middle">{t.ringBottom}</textPath></text>
            <line x1="19" y1="41" x2="97" y2="41" className="ink-blue" strokeWidth="1.5" />
            <line x1="25" y1="79" x2="91" y2="79" className="ink-blue" strokeWidth="1.5" />
            <text x="58" y="61" textAnchor="middle" className="ring-date">{date.top}</text>
            <text x="58" y="75" textAnchor="middle" className="ring-year">{date.year}</text>
          </g>
        </svg>
      </div>}
      {!resting && <div className="track" role="slider" tabIndex={0} aria-label={t.slider} aria-valuemin={min} aria-valuemax={max} aria-valuenow={day} aria-valuetext={longDate(day, lang)}
        onPointerDown={down(false)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key} />}
    </div>
  );
}
