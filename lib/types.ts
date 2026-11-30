export type Partner = "a" | "b";
export type Status = "wishlist" | "visited";

export interface Spot {
  id: string;
  name: string;
  area: string;
  mrt?: string; // nearest MRT station
  lat?: number;
  lng?: number;
  cuisine: string[];
  price: number; // 1-4
  status: Status;
  addedBy: Partner;
  createdAt: number;
  updatedAt: number;
  mapsUrl?: string;
  dishes?: string; // old free-text must-order dishes (now mustTry / wantTry)
  ratings: Partial<Record<Partner, number>>; // 0-10
  notes: Partial<Record<Partner, string>>;
  wants: Partial<Record<Partner, boolean>>; // "I want to go too"
  visitedOn?: string; // yyyy-mm-dd
  memory?: string; // date memory
  ourSpot?: boolean; // a forever favourite
  visits?: number; // how many times we've been
  orders?: Order[]; // dishes we tried
  mustTry?: Order[]; // dishes we must get
  wantTry?: Order[]; // dishes we want to try
  tags?: string[]; // hawker, supper, date night…
  photos?: string[]; // asset ids
  visitLog?: string[]; // yyyy-mm-dd of each visit we logged
  outlets?: Outlet[]; // for chains: the branches, and which ones we've been to
}

/** One branch of a chain. */
export interface Outlet {
  id: string;
  n: string; // e.g. "Suntec City"
  mrt?: string;
  lat?: number;
  lng?: number;
  been?: number; // times we've been to this outlet
  last?: string; // yyyy-mm-dd, last time at this outlet
}

/** A date on the calendar. Kept apart from spots so activities and pop-ups can join later. */
export type PlanKind = "makan" | "activity" | "popup";
export interface Plan {
  id: string;
  on: string; // yyyy-mm-dd
  at?: string; // hh:mm
  title: string;
  kind: PlanKind;
  spotId?: string;
  theme?: string;
  note?: string;
  createdBy: Partner;
  createdAt: number;
}

export interface Order {
  d: string; // the dish
  fav?: boolean; // get this again
  p?: number; // price in SGD
}

export interface Settings {
  names: Record<Partner, string>;
  since?: string; // yyyy-mm-dd, together since
  avatars?: Record<Partner, import("./avatar").Avatar>;
}

export const AREAS = ["Central", "North", "Northeast", "East", "West", "Overseas"];
export const PRICE = ["$", "$$", "$$$", "$$$$"];

export function avgScore(s: Spot): number | null {
  const vals = Object.values(s.ratings).filter((v): v is number => typeof v === "number");
  if (!vals.length) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
}
