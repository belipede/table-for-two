"use client";
import { useMemo, useState } from "react";
import { avgScore, type Partner, type Spot } from "@/lib/types";
import { scoreWord, tagLabel } from "@/lib/sg";

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const SPEND = [8, 20, 45, 80]; // rough $ per pax for $..$$$$

export const visitDates = (s: Spot) => (s.status !== "visited" ? [] : s.visitLog?.length ? s.visitLog : s.visitedOn ? [s.visitedOn] : []);

export default function YearModal({ spots, names, onClose }: { spots: Spot[]; names: Record<Partner, string>; onClose: () => void }) {
  const years = useMemo(() => {
    const ys = new Set<number>([new Date().getFullYear()]);
    spots.forEach((s) => visitDates(s).forEach((d) => ys.add(Number(d.slice(0, 4)))));
    return [...ys].sort((a, b) => b - a);
  }, [spots]);
  const [year, setYear] = useState(years[0]);

  const r = useMemo(() => {
    const y = String(year);
    const rows = spots
      .map((s) => {
        const all = visitDates(s);
        const inYear = all.filter((d) => d.startsWith(y));
        return { s, n: inYear.length, dates: inYear, isNew: !!all.length && all[0].startsWith(y) };
      })
      .filter((x) => x.n > 0);
    const visits = rows.reduce((a, x) => a + x.n, 0);
    const months = Array(12).fill(0);
    rows.forEach((x) => x.dates.forEach((d) => months[Number(d.slice(5, 7)) - 1]++));
    const most = [...rows].sort((a, b) => b.n - a.n)[0];
    const rated = rows.filter((x) => avgScore(x.s) != null).sort((a, b) => avgScore(b.s)! - avgScore(a.s)!);
    const gap = (s: Spot) => (s.ratings.a != null && s.ratings.b != null ? Math.abs(s.ratings.a - s.ratings.b) : -1);
    const fight = [...rows].sort((a, b) => gap(b.s) - gap(a.s))[0];
    const count = (f: (s: Spot) => string[]) => {
      const m: Record<string, number> = {};
      rows.forEach((x) => f(x.s).forEach((k) => (m[k] = (m[k] ?? 0) + x.n)));
      return Object.entries(m).sort((a, b) => b[1] - a[1])[0];
    };
    const tag = count((s) => s.tags ?? []);
    const cuisine = count((s) => s.cuisine);
    const hawker = rows.filter((x) => x.s.price === 1 || x.s.tags?.includes("Hawker")).reduce((a, x) => a + x.n, 0);
    const atas = rows.filter((x) => x.s.price === 4 || x.s.tags?.includes("Atas")).reduce((a, x) => a + x.n, 0);
    const mrts = new Set(rows.map((x) => x.s.mrt).filter(Boolean)).size;
    const spend = rows.reduce((a, x) => a + SPEND[(x.s.price || 2) - 1] * 2 * x.n, 0);
    const busiest = months.indexOf(Math.max(...months));
    return { rows, visits, months, most, top: rated[0], fight: fight && gap(fight.s) >= 1 ? fight : null, tag, cuisine, hawker, atas, mrts, spend, busiest, newCount: rows.filter((x) => x.isNew).length };
  }, [spots, year]);

  const max = Math.max(1, ...r.months);
  const monthName = (i: number) => new Date(2000, i, 1).toLocaleString("en-SG", { month: "long" });
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal year" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="x" onClick={onClose} aria-label="close">×</button>
        <h2 className="sub-title">Our year</h2>
        {years.length > 1 && (
          <div className="year-pick">
            {years.map((y) => <button key={y} className={y === year ? "on" : ""} onClick={() => setYear(y)}>{y}</button>)}
          </div>
        )}
        {!r.visits ? (
          <p className="meta">Nothing logged in {year} yet. Mark a place as been, or tap Log a visit, and it shows up here.</p>
        ) : (
          <>
            <div className="key-stat">
              <span className="key-l">Meals out together in {year}</span>
              <b className="key-n">{r.visits}</b>
            </div>
            <dl className="stats">
              <div className="stat"><dd className="stat-n">{r.rows.length}</dd><dt className="stat-l">Places</dt></div>
              <div className="stat"><dd className="stat-n">{r.newCount}</dd><dt className="stat-l">New to us</dt></div>
            </dl>
            <div className="yr-bars" aria-label="visits by month">
              {r.months.map((n, i) => (
                <div key={i} className="yr-bar" title={`${monthName(i)}: ${n}`}>
                  <i style={{ height: `${Math.round((n / max) * 68) + 3}px` }} className={n ? "" : "zero"} />
                  <small>{MONTHS[i]}</small>
                </div>
              ))}
            </div>
            <ul className="yr-list">
              {r.most && r.most.n > 1 && <li><span>Most visited</span><b>{r.most.s.name}</b><em>{r.most.n} times</em></li>}
              {r.top && <li><span>Top rated</span><b>{r.top.s.name}</b><em>{avgScore(r.top.s)} · {scoreWord(avgScore(r.top.s))}</em></li>}
              {r.fight && <li><span>Biggest disagreement</span><b>{r.fight.s.name}</b><em>{names.a} {r.fight.s.ratings.a} vs {names.b} {r.fight.s.ratings.b}</em></li>}
              {r.tag && <li><span>Most used tag</span><b>{tagLabel(r.tag[0])}</b><em>{r.tag[1]} {r.tag[1] === 1 ? "visit" : "visits"}</em></li>}
              {r.cuisine && <li><span>Most eaten cuisine</span><b>{r.cuisine[0]}</b><em>{r.cuisine[1]} {r.cuisine[1] === 1 ? "visit" : "visits"}</em></li>}
              <li><span>Hawker vs fine dining</span><b>{r.hawker} : {r.atas}</b><em>visits</em></li>
              {r.mrts > 0 && <li><span>MRT stations we ate near</span><b>{r.mrts}</b><em>of 130+</em></li>}
              <li><span>Busiest month</span><b>{monthName(r.busiest)}</b><em>{r.months[r.busiest]} {r.months[r.busiest] === 1 ? "meal" : "meals"}</em></li>
              <li><span>Estimated spend</span><b>S${r.spend.toLocaleString()}</b><em>for two, from price bands</em></li>
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
