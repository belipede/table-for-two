import raw from "./geo/stations.json";

export interface Station {
  n: string; // name
  k: string[]; // codes, e.g. ["NS24","NE6","CC1"]
  ll: [number, number]; // lat, lng
  lrt: boolean;
}

export const STATIONS_LIST = raw as Station[];
export const STATION_BY_NAME: Record<string, Station> = Object.fromEntries(STATIONS_LIST.map((s) => [s.n, s]));
export const STATION_NAMES = STATIONS_LIST.map((s) => s.n);

export const LINE_COLORS: Record<string, string> = {
  NS: "#d42e12", EW: "#009645", CG: "#009645", NE: "#9900aa", CC: "#fa9e0d", CE: "#fa9e0d",
  DT: "#005ec4", TE: "#9d5b25",
};
export const codeColor = (code: string) => LINE_COLORS[code.replace(/\d+$/, "")] ?? "#8b8b8b";

// Singapore, roughly
export const SG_BOUNDS = { south: 1.15, north: 1.48, west: 103.6, east: 104.1 };
export const inSg = (lat: number, lng: number) =>
  lat >= SG_BOUNDS.south && lat <= SG_BOUNDS.north && lng >= SG_BOUNDS.west && lng <= SG_BOUNDS.east;

/** Pull coordinates out of a pasted Google Maps URL, when it has them. */
export function coordsFromMapsUrl(url: string): [number, number] | null {
  const pats = [/@(-?\d+\.\d+),(-?\d+\.\d+)/, /[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/];
  for (const p of pats) {
    const m = url.match(p);
    if (m) {
      const lat = Number(m[1]), lng = Number(m[2]);
      if (inSg(lat, lng)) return [lat, lng];
    }
  }
  return null;
}

// ---- Friendly station lookup: forgiving about case, "MRT", short forms, codes and malls ----

const norm = (q: string) =>
  q.toLowerCase().replace(/[’'.,()-]/g, " ").replace(/\b(mrt|lrt|stn|station|interchange)\b/g, " ").replace(/\s+/g, " ").trim();

/** Short forms and places people say instead of the station name. */
const ALIASES: Record<string, string> = {
  amk: "Ang Mo Kio", tpy: "Toa Payoh", cck: "Choa Chu Kang", bb: "Bukit Batok", bp: "Bukit Panjang", pr: "Pasir Ris",
  hv: "Holland Village", hbf: "HarbourFront", "harbour front": "HarbourFront", vivocity: "HarbourFront", vivo: "HarbourFront",
  "one north": "one-north", onenorth: "one-north", mbs: "Bayfront", suntec: "Promenade", "suntec city": "Promenade",
  "marina square": "Esplanade", ion: "Orchard", ngee: "Orchard", "ngee ann city": "Orchard", takashimaya: "Orchard",
  "plaza sing": "Dhoby Ghaut", "plaza singapura": "Dhoby Ghaut", dhoby: "Dhoby Ghaut", nex: "Serangoon",
  jem: "Jurong East", westgate: "Jurong East", "jurong point": "Boon Lay", "causeway point": "Woodlands",
  northpoint: "Yishun", "compass one": "Sengkang", "waterway point": "Punggol", jewel: "Changi Airport",
  airport: "Changi Airport", changi: "Changi Airport", "tampines mall": "Tampines", "tampines hub": "Tampines",
  "paya lebar quarter": "Paya Lebar", plq: "Paya Lebar", "bugis junction": "Bugis", "bugis plus": "Bugis",
  "raffles city": "City Hall", "funan": "City Hall", "tiong bahru plaza": "Tiong Bahru", "great world city": "Great World",
  "star vista": "Buona Vista", "the star vista": "Buona Vista", "nus": "Kent Ridge", "ntu": "Boon Lay", "smu": "Bras Basah",
  "clarke": "Clarke Quay", "tanjong pagar centre": "Tanjong Pagar", "guoco": "Tanjong Pagar", "chinatown point": "Chinatown",
  "gardens by the bay": "Gardens by the Bay", gbtb: "Gardens by the Bay", "sports hub": "Stadium", "kallang wave": "Stadium",
  "parkway parade": "Marine Parade", "i12": "Katong Park", "katong": "Tanjong Katong", "bedok mall": "Bedok",
  "hougang mall": "Hougang", "heartland mall": "Kovan", "junction 8": "Bishan", "j8": "Bishan", "thomson plaza": "Upper Thomson",
  "novena square": "Novena", "velocity": "Novena", "united square": "Novena", "city square": "Farrer Park", "mustafa": "Farrer Park",
  "jcube": "Jurong East", "imm": "Jurong East", "big splash": "Bayshore", "east coast": "Bayshore", "east coast park": "Bayshore",
};

const LIST = STATIONS_LIST.filter((s, i, a) => a.findIndex((x) => x.n.trim() === s.n.trim()) === i);

function edit(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]++;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length];
}

/** Stations that match what was typed, best first. Lower score = better. */
export function searchStations(q: string, max = 6): Station[] {
  const t = norm(q);
  if (!t) return [];
  const scored: { s: Station; sc: number }[] = [];
  const alias = ALIASES[t] ?? Object.entries(ALIASES).find(([k]) => t.length >= 3 && k.startsWith(t))?.[1];
  for (const s of LIST) {
    const n = norm(s.n);
    let sc = 99;
    if (n === t) sc = 0;
    else if (alias && s.n === alias) sc = 1;
    else if (s.k.some((k) => k.toLowerCase() === t.replace(/\s/g, ""))) sc = 1;
    else if (n.startsWith(t)) sc = 2;
    else if (n.split(" ").some((w) => w.startsWith(t))) sc = 3;
    else if (n.replace(/\s/g, "").includes(t.replace(/\s/g, ""))) sc = 4;
    else if (t.length >= 4) {
      const e = Math.min(edit(t, n), ...n.split(" ").filter((w) => w.length >= 4).map((w) => edit(t, w) + 1));
      if (e <= (t.length >= 7 ? 2 : 1)) sc = 5 + e;
    }
    if (sc < 99) scored.push({ s, sc: sc + (s.lrt ? 0.5 : 0) });
  }
  return scored.sort((a, b) => a.sc - b.sc || a.s.n.length - b.s.n.length).slice(0, max).map((x) => x.s);
}

/** Turn whatever was typed into one station, when it's clear which one is meant. */
export function findStation(q: string): Station | undefined {
  const t = norm(q);
  if (!t) return;
  const hits = searchStations(q, 3);
  if (!hits.length) return;
  const first = hits[0];
  if (norm(first.n) === t || ALIASES[t] === first.n || first.k.some((k) => k.toLowerCase() === t.replace(/\s/g, ""))) return first;
  return hits.length === 1 ? first : undefined;
}

/** Closest stations to a point, nearest first, with distances in metres. */
export function nearestStations(ll: [number, number], max = 3): { s: Station; d: number }[] {
  const r = Math.PI / 180;
  const dist = (b: [number, number]) => {
    const dLat = (b[0] - ll[0]) * r, dLng = (b[1] - ll[1]) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(ll[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(h));
  };
  return LIST.map((s) => ({ s, d: dist(s.ll) })).sort((a, b) => a.d - b.d).slice(0, max);
}
