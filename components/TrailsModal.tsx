"use client";
import { useState } from "react";
import Icon from "./Icon";
import { TRAILS, regionFor, stationLL, trailMatch, type Trail, type TrailItem } from "@/lib/sg";
import type { Spot } from "@/lib/types";

export function trailProgress(t: Trail, spots: Spot[]) {
  const been = t.items.filter((i) => trailMatch(i, spots)?.status === "visited").length;
  return { been, total: t.items.length };
}

export default function TrailsModal({
  spots,
  onAdd,
  onOpen,
  onClose,
}: {
  spots: Spot[];
  onAdd: (item: TrailItem) => Promise<void>;
  onOpen: (s: Spot) => void;
  onClose: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal trails" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="x" onClick={onClose} aria-label="close">×</button>
        <h2 className="sub-title">Food trails</h2>
        {(() => {
          const sum = TRAILS.map((t) => trailProgress(t, spots)).reduce((a, p) => ({ been: a.been + p.been, total: a.total + p.total }), { been: 0, total: 0 });
          return (
            <div className="key-stat">
              <span className="key-l">Trail places we've been to</span>
              <b className="key-n">{sum.been} of {sum.total}</b>
              <span className="key-t">Places marked as been count automatically.</span>
            </div>
          );
        })()}
        {err && <div className="err">{err}</div>}
        {TRAILS.map((t) => {
          const { been, total } = trailProgress(t, spots);
          const isOpen = open === t.id;
          return (
            <div key={t.id} className={`trail ${been === total ? "done" : ""}`}>
              <button className="trail-head" onClick={() => setOpen(isOpen ? null : t.id)}>
                <span className="trail-name">
                  <b>{t.name}</b>
                  <small>{been === total ? "All done" : `Been to ${been} of ${total}`}</small>
                </span>
                <span className="trail-bar"><i style={{ width: `${(been / total) * 100}%` }} /></span>
              </button>
              {isOpen && (
                <div className="trail-body">
                  <p className="meta">{t.blurb}</p>
                  {t.items.map((i) => {
                    const s = trailMatch(i, spots);
                    return (
                      <div key={i.n} className={`trail-item ${s?.status ?? ""}`}>
                        <span className="ti-mark" aria-label={s?.status === "visited" ? "been" : s ? "on our list" : "not yet"}>{s?.status === "visited" ? <Icon name="check" size={16} /> : "○"}</span>
                        <span className="ti-name">
                          {i.n}
                          <small>{i.mrt} MRT</small>
                        </span>
                        {s ? (
                          <button className="want" onClick={() => onOpen(s)}>{s.status === "visited" ? "Open" : "On our list"}</button>
                        ) : (
                          <button className="want" disabled={busy === i.n} onClick={async () => {
                            setBusy(i.n);
                            setErr("");
                            try { await onAdd(i); } catch (e: any) { setErr(e.message); }
                            setBusy(null);
                          }}>{busy === i.n ? "Adding…" : "Add to list"}</button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        <p className="hint">Names are matched loosely, so "Tian Tian at Maxwell" still counts for Maxwell.</p>
      </div>
    </div>
  );
}

export const trailItemToSpot = (i: TrailItem): Partial<Spot> => {
  const ll = stationLL(i.mrt);
  return {
    name: i.n,
    mrt: i.mrt,
    area: ll ? regionFor(ll[0], ll[1]) : "Central",
    tags: i.tags,
    price: i.tags.includes("Hawker") || i.tags.includes("Kopitiam") ? 1 : i.tags.includes("Zi char") ? 3 : 2,
    status: "wishlist",
    cuisine: [],
  };
};
