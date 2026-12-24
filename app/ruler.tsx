"use client";
// The day ruler on the sill. The round date ring is the handle: move it and every year is tested against that day.
import { useEffect, useRef, useState } from "react";
import { TEXT } from "@/lib/text";
import { DAY, longDate, typedDate, type Lang } from "./dates";

const PAD = 30;   // ruler inset, so the ring never leaves the sill
const LINE = 34;  // y of the ruler line
const H = 92;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

type Mark = { year: number; day: number };

export function Ruler({ min, max, day, setDay, onGrab, marks, lang }: { min: number; max: number; day: number; setDay: (d: number) => void; onGrab: (held: boolean) => void; marks: Mark[]; lang: Lang }) {
  const t = TEXT[lang];
  const wrap = useRef<HTMLDivElement>(null);
  const held = useRef(false);
  const [w, setW] = useState(330);
  useEffect(() => {
    const el = wrap.current!;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const x = (d: number) => PAD + ((d - min) / (max - min)) * (w - 2 * PAD);
  const px = x(day);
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

  const down = (e: React.PointerEvent<HTMLDivElement>) => { e.currentTarget.setPointerCapture(e.pointerId); held.current = true; onGrab(true); setDay(fromX(e.clientX)); };
  const move = (e: React.PointerEvent<HTMLDivElement>) => { if (held.current) setDay(fromX(e.clientX)); };
  const up = () => { held.current = false; onGrab(false); };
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
    <div className="ruler" ref={wrap} style={{ height: H }} role="slider" tabIndex={0} aria-label={t.slider} aria-valuemin={min} aria-valuemax={max} aria-valuenow={day} aria-valuetext={longDate(day, lang)}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
      <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true">
        <line x1={PAD} y1={LINE} x2={w - PAD} y2={LINE} className="r-line" />
        {ticks.map((k) => <line key={k.x} x1={k.x} y1={LINE - (k.jan ? 12 : 6)} x2={k.x} y2={LINE} className="r-line" />)}
        {marks.map((m) => {
          const mx = x(m.day), gone = day > m.day;
          const anchor = mx < 60 ? "start" : mx > w - 60 ? "end" : "middle";
          const tx = anchor === "start" ? mx - 6 : anchor === "end" ? mx + 6 : mx;
          return (
            <g key={m.year} className={gone ? "r-mark gone" : "r-mark"}>
              <line x1={mx} y1={LINE} x2={mx} y2={LINE + 30} className="r-line" />
              <text x={tx} y={LINE + 44} textAnchor={anchor} className="r-year">{m.year}</text>
              <text x={tx} y={LINE + 56} textAnchor={anchor} className="r-date">{typedDate(m.day, lang).line}</text>
            </g>
          );
        })}
      </svg>
      <div className="ring" style={{ transform: `translateX(${px - 30}px)` }} aria-hidden="true">
        <b>{date.top}</b><span>{date.year}</span>
      </div>
    </div>
  );
}
