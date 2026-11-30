"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type * as Leaflet from "leaflet";
import { createBaseMap, escapeHtml } from "@/lib/basemap";
import {
  STATIONS_LIST, STATION_BY_NAME, codeColor, findStation, nearestStations, searchStations, type Station,
} from "@/lib/stations";
import { fmtDist, walkMins } from "@/lib/sg";

const Codes = ({ s }: { s: Station }) => (
  <span className="stn-codes">
    {s.k.map((k) => <i key={k} style={{ background: codeColor(k) }}>{k}</i>)}
  </span>
);

/**
 * Nearest-MRT input that forgives typos, short forms ("amk", "tpy") and malls ("suntec", "jem"),
 * with tap-to-choose suggestions and a map to tap a station on.
 */
export default function StationField({
  value,
  onChange,
  near,
  placeholder = "type a bit, e.g. tiong b, amk, suntec",
  autoFocus,
  onChoose,
}: {
  value?: string;
  onChange: (name: string | undefined, text: string) => void;
  onChoose?: (s: Station | undefined) => void; // only when a station is tapped or picked, not while typing
  near?: [number, number]; // e.g. the pinned spot, to suggest the closest stations
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState(value ?? "");
  const [open, setOpen] = useState(false);
  // follow the value when it's changed from outside (e.g. guessed from a pin), not while we're typing
  const emitted = useRef(value);
  useEffect(() => {
    if (value !== emitted.current && value) setText(value);
    emitted.current = value;
  }, [value]);

  const chosen = value ? STATION_BY_NAME[value] : undefined;
  const settled = !!chosen && text === value;
  const hits = useMemo(() => (settled ? [] : searchStations(text, 5)), [text, settled]);
  const closest = useMemo(() => (near && !text.trim() ? nearestStations(near, 3).filter((x) => x.d < 3000) : []), [near, text]);

  const choose = (s: Station | undefined) => {
    setText(s?.n ?? "");
    emitted.current = s?.n;
    onChange(s?.n, s?.n ?? "");
    onChoose?.(s);
  };
  const type = (t: string) => {
    setText(t);
    const n = findStation(t)?.n;
    emitted.current = n;
    onChange(n, t);
  };

  return (
    <div className="stn-field">
      <div className="stn-input">
        <span className="stn-icon" aria-hidden="true">🚇</span>
        <input
          value={text}
          onChange={(e) => type(e.target.value)}
          onBlur={() => { const s = findStation(text); if (s && s.n !== text) choose(s); }}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete="off"
          aria-label="Nearest MRT"
        />
        {chosen && settled && <Codes s={chosen} />}
        {text && (
          <button type="button" className="stn-clear" onClick={() => choose(undefined)} aria-label="clear station">×</button>
        )}
        <button type="button" className="btn ghost small stn-map-btn" onClick={() => setOpen(true)}>Map</button>
      </div>

      {hits.length > 0 && (
        <div className="stn-sugg" role="listbox">
          {hits.map((s) => (
            <button type="button" key={s.n} className={`stn-opt ${chosen?.n === s.n ? "on" : ""}`} onClick={() => choose(s)}>
              {s.n.trim()} <Codes s={s} />
            </button>
          ))}
        </div>
      )}
      {text.trim() && !hits.length && !chosen && (
        <p className="stn-note">Can't find that one. Try a few letters, or tap <b>Map</b> to point at it.</p>
      )}
      {closest.length > 0 && (
        <div className="stn-sugg">
          <span className="stn-near-lbl">Closest to the pin:</span>
          {closest.map(({ s, d }) => (
            <button type="button" key={s.n} className="stn-opt" onClick={() => choose(s)}>
              {s.n.trim()} <small>{fmtDist(d)}{d < 2000 ? `, ${walkMins(d)} min` : ""}</small>
            </button>
          ))}
        </div>
      )}

      {open && (
        <StationMapPicker
          initial={chosen?.n}
          center={chosen?.ll ?? near}
          onClose={() => setOpen(false)}
          onPick={(s) => { choose(s); setOpen(false); }}
        />
      )}
    </div>
  );
}

/** A pop-up map with every station as a dot. Tap one, then confirm. */
export function StationMapPicker({
  initial,
  center,
  onPick,
  onClose,
}: {
  initial?: string;
  center?: [number, number];
  onPick: (s: Station) => void;
  onClose: () => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const markers = useRef<Record<string, HTMLElement>>({});
  const [ready, setReady] = useState(false);
  const [sel, setSel] = useState<string | undefined>(initial);
  const [q, setQ] = useState("");
  const hits = useMemo(() => searchStations(q, 5), [q]);
  const selRef = useRef(sel);
  selRef.current = sel;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const mod = await import("leaflet");
      const L = (mod.default ?? mod) as typeof Leaflet;
      if (cancelled || !el.current) return;
      const map = await createBaseMap(L, el.current);
      if (cancelled) return map.remove();
      mapRef.current = map;
      el.current.classList.add("stn-map");
      const seen = new Set<string>();
      for (const s of STATIONS_LIST) {
        const name = s.n.trim();
        if (seen.has(name)) continue;
        seen.add(name);
        const big = s.k.length > 1;
        const html = `<button type="button" class="stn-pin ${s.lrt ? "lrt" : ""} ${big ? "x" : ""} ${name === initial ? "sel" : ""}" aria-label="${escapeHtml(name)}">
            <b style="--c:${codeColor(s.k[0])}"></b>
            <span class="stn-name">${escapeHtml(name)}</span>
          </button>`;
        const m = L.marker(s.ll, {
          icon: L.divIcon({ className: "stn-pin-wrap", html, iconSize: [0, 0] }),
          zIndexOffset: big ? 300 : s.lrt ? 0 : 100,
          keyboard: false,
        }).addTo(map);
        m.on("click", (e) => { L.DomEvent.stopPropagation(e); setSel(s.n); });
        const node = m.getElement()?.querySelector(".stn-pin") as HTMLElement | null;
        if (node) markers.current[s.n] = node;
      }
      if (center) map.setView(center, 14);
      else map.setView([1.3236, 103.8486], 12.5);
      setReady(true);
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // highlight the chosen one
  useEffect(() => {
    for (const [n, node] of Object.entries(markers.current)) {
      node.classList.toggle("sel", n === sel);
      (node.parentElement as HTMLElement | null)?.style.setProperty("z-index", n === sel ? "1000" : "");
    }
  }, [sel, ready]);

  const go = (s: Station) => {
    setSel(s.n);
    setQ("");
    mapRef.current?.flyTo(s.ll, Math.max(mapRef.current.getZoom(), 15), { duration: 0.6 });
  };
  const chosen = sel ? STATION_BY_NAME[sel] : undefined;

  return createPortal(
    <div className="overlay top" onClick={onClose}>
      <div className="modal picker stn-picker" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="x" onClick={onClose} aria-label="close">×</button>
        <h2>Which MRT? 🚇</h2>
        <p className="meta">Tap a station on the map, or search for it.</p>
        <div className="stn-search">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="search, e.g. bugis, amk, NS24" aria-label="search stations"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (hits[0]) go(hits[0]); } }} />
          {hits.length > 0 && (
            <div className="stn-sugg">
              {hits.map((s) => (
                <button type="button" key={s.n} className="stn-opt" onClick={() => go(s)}>{s.n.trim()} <Codes s={s} /></button>
              ))}
            </div>
          )}
        </div>
        <div className="picker-map">
          <div ref={el} className="sgmap-canvas" />
          {!ready && <div className="sgmap-loading">Unfolding the map… 🗺️</div>}
          <div className="sgmap-ctl">
            <button type="button" onClick={() => mapRef.current?.zoomIn()}>+</button>
            <button type="button" onClick={() => mapRef.current?.zoomOut()}>−</button>
          </div>
        </div>
        <div className="form-actions">
          <span className="stn-chosen">{chosen ? <><b>{chosen.n.trim()}</b> <Codes s={chosen} /></> : "No station picked yet"}</span>
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn primary" disabled={!chosen} onClick={() => chosen && onPick(chosen)}>
            {chosen ? `Use ${chosen.n.trim()}` : "Use this"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
