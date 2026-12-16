"use client";
import { useState } from "react";
import Icon from "./Icon";
import type { Outlet } from "@/lib/types";
import { STATION_BY_NAME, findStation } from "@/lib/stations";
import { StationMapPicker } from "./StationField";
import LocationPicker from "./LocationPicker";
import { todayStr } from "@/lib/sg";

const shortDay = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-SG", { day: "numeric", month: "short" });

const MAX = 15;
const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));

/** For chains: list the outlets and tick the ones we've been to. */
export default function OutletsEditor({ outlets, onChange }: { outlets: Outlet[]; onChange: (o: Outlet[]) => void }) {
  const [name, setName] = useState("");
  const [open, setOpen] = useState(outlets.length > 0);
  const [mrtFor, setMrtFor] = useState<string | null>(null);
  const [pinFor, setPinFor] = useState<string | null>(null);
  const beenCount = outlets.filter((o) => o.been).length;

  const patch = (id: string, p: Partial<Outlet>) => onChange(outlets.map((o) => (o.id === id ? { ...o, ...p } : o)));
  const add = () => {
    const n = name.trim().slice(0, 40);
    if (!n || outlets.length >= MAX || outlets.some((o) => o.n.toLowerCase() === n.toLowerCase())) return setName("");
    // "Suntec", "Jem", "Bugis Junction"... usually tell us the MRT already
    const guess = findStation(n);
    onChange([...outlets, { id: newId(), n, ...(guess ? { mrt: guess.n } : {}) }]);
    setName("");
  };

  if (!open)
    return (
      <div className="outlets-edit closed">
        <span className="lbl">Many outlets?</span>
        <button type="button" className="btn ghost small" onClick={() => setOpen(true)}>Track outlets</button>
      </div>
    );

  const mrtOutlet = outlets.find((o) => o.id === mrtFor);
  const pinOutlet = outlets.find((o) => o.id === pinFor);

  return (
    <div className="outlets-edit">
      <span className="lbl">
        Outlets {outlets.length > 0 && <small>been to {beenCount} of {outlets.length}. Tap the circle when we've been</small>}
      </span>
      {outlets.length > 0 && (
        <ul className="outlet-rows">
          {outlets.map((o) => (
            <li key={o.id} className={`outlet-row ${o.been ? "been" : ""}`}>
              <button
                type="button"
                className="outlet-tick"
                aria-pressed={!!o.been}
                aria-label={o.been ? `not been to ${o.n}` : `been to ${o.n}`}
                onClick={() => patch(o.id, o.been ? { been: undefined, last: undefined } : { been: 1, last: todayStr() })}
              >
                {o.been ? <Icon name="check" size={16} /> : null}
              </button>
              <div className="outlet-main">
                <span className="outlet-name">
                  <b>{o.n}</b>
                  <small>{o.been ? `${o.been > 1 ? `${o.been}× · ` : ""}${o.last ? `last ${shortDay(o.last)}` : "been"}` : "not yet"}</small>
                </span>
                <span className="outlet-where">
                  <button type="button" className={`outlet-chip ${o.mrt ? "set" : ""}`} onClick={() => setMrtFor(o.id)}>
                    {o.mrt ? `${STATION_BY_NAME[o.mrt]?.n.trim() ?? o.mrt} MRT` : "Set MRT"}
                  </button>
                  <button type="button" className={`outlet-chip ${o.lat != null ? "set" : ""}`} onClick={() => setPinFor(o.id)}>
                    {o.lat != null ? "Pinned" : "Pin on map"}
                  </button>
                </span>
              </div>
              <button type="button" className="outlet-rm" onClick={() => onChange(outlets.filter((x) => x.id !== o.id))} aria-label={`remove ${o.n}`}>×</button>
            </li>
          ))}
        </ul>
      )}
      {outlets.length < MAX && (
        <div className="order-add">
          <input
            value={name}
            maxLength={40}
            placeholder={outlets.length ? "Another outlet, e.g. Jem" : "Outlet name, e.g. Suntec City"}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          />
          <button type="button" className="btn ghost small" onClick={add} disabled={!name.trim()}>Add</button>
        </div>
      )}

      {mrtOutlet && (
        <StationMapPicker
          initial={mrtOutlet.mrt}
          center={mrtOutlet.lat != null && mrtOutlet.lng != null ? [mrtOutlet.lat, mrtOutlet.lng] : mrtOutlet.mrt ? STATION_BY_NAME[mrtOutlet.mrt]?.ll : undefined}
          onClose={() => setMrtFor(null)}
          onPick={(s) => { patch(mrtOutlet.id, { mrt: s.n }); setMrtFor(null); }}
        />
      )}
      {pinOutlet && (
        <LocationPicker
          initial={pinOutlet.lat != null && pinOutlet.lng != null ? [pinOutlet.lat, pinOutlet.lng] : undefined}
          center={pinOutlet.mrt ? STATION_BY_NAME[pinOutlet.mrt]?.ll : undefined}
          onClose={() => setPinFor(null)}
          onPick={(ll) => { patch(pinOutlet.id, { lat: ll?.[0], lng: ll?.[1] }); setPinFor(null); }}
        />
      )}
    </div>
  );
}
