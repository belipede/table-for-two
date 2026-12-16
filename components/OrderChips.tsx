"use client";
import { useState } from "react";
import Icon from "./Icon";
import type { Order, Spot } from "@/lib/types";

/** "$8" or "$5.50". */
export const fmtSGD = (p?: number) => (p == null ? "" : `$${Number.isInteger(p) ? p : p.toFixed(2)}`);

/** The three dish lists on a spot. Old free-text "dishes" shows as one must-try (been) or want-to-try dish. */
export function dishLists(s: Partial<Spot>) {
  const legacy = s.dishes?.trim() ? [{ d: s.dishes.trim() }] : [];
  const been = s.status === "visited";
  return {
    tried: s.orders ?? [],
    must: s.mustTry?.length ? s.mustTry : been ? legacy : [],
    want: s.wantTry?.length ? s.wantTry : been ? [] : legacy,
  };
}

/** One short row of dishes: starred first, price on the right of each. */
export default function OrderChips({ orders, max = 5, label }: { orders: Order[]; max?: number; label?: string }) {
  if (!orders.length) return null;
  const sorted = [...orders].sort((x, y) => Number(!!y.fav) - Number(!!x.fav));
  const extra = sorted.length - max;
  const chips = (
    <div className="order-chips view">
      {sorted.slice(0, max).map((o) => (
        <span key={o.d} className={`order-chip ${o.fav ? "fav" : ""}`}>
          {o.fav && <i>★</i>}
          {o.d}
          {o.p != null && <em className="dish-p">{fmtSGD(o.p)}</em>}
        </span>
      ))}
      {extra > 0 && <span className="order-more">+{extra} more</span>}
    </div>
  );
  return label ? <div className="dish-row"><span className="dish-lbl">{label}</span>{chips}</div> : chips;
}

/** All of a spot's dish lists, labelled, for cards and the map. */
export function SpotDishes({ s, max = 3 }: { s: Partial<Spot>; max?: number }) {
  const { tried, must, want } = dishLists(s);
  if (!tried.length && !must.length && !want.length) return null;
  return (
    <div className="dish-rows">
      <OrderChips orders={tried} max={max} label="Tried" />
      <OrderChips orders={must} max={max} label="Must try" />
      <OrderChips orders={want} max={max} label="Want to try" />
    </div>
  );
}

/** Edit one dish list: chips with price, tap a chip to fix it, add row with dish + $ price. */
export function DishEditor({
  label,
  hint,
  items,
  onChange,
  star,
  onTried,
  placeholder,
}: {
  label: string;
  hint?: string;
  items: Order[];
  onChange: (v: Order[]) => void;
  star?: boolean;
  onTried?: (o: Order) => void; // move this dish into "tried"
  placeholder?: string;
}) {
  const [dish, setDish] = useState("");
  const [price, setPrice] = useState("");
  const p = parseFloat(price.replace(/[^0-9.]/g, ""));
  const add = () => {
    const d = dish.trim().slice(0, 60);
    if (!d) return;
    const next = { d, ...(p > 0 && p < 10000 ? { p: Math.round(p * 100) / 100 } : {}) };
    const at = items.findIndex((o) => o.d.toLowerCase() === d.toLowerCase());
    if (at >= 0) onChange(items.map((o, j) => (j === at ? { ...o, ...next, p: next.p } : o)));
    else if (items.length < 12) onChange([...items, next]);
    setDish("");
    setPrice("");
  };
  const edit = (i: number) => {
    const o = items[i];
    setDish(o.d);
    setPrice(o.p != null ? String(o.p) : "");
    onChange(items.filter((_, j) => j !== i));
  };
  return (
    <div className="orders-edit">
      <span className="lbl">
        {label} {hint && <small>{hint}</small>}
      </span>
      {items.length > 0 && (
        <div className="order-chips">
          {items.map((o, i) => (
            <span key={o.d} className={`order-chip ${o.fav ? "fav" : ""}`}>
              {star && (
                <button type="button" className="star" aria-label={o.fav ? "unstar" : "star"}
                  onClick={() => onChange(items.map((x, j) => (j === i ? { ...x, fav: !x.fav || undefined } : x)))}>
                  {o.fav ? "★" : "☆"}
                </button>
              )}
              <button type="button" className="dish-name" title="tap to edit" onClick={() => edit(i)}>
                {o.d}
                {o.p != null && <em className="dish-p">{fmtSGD(o.p)}</em>}
              </button>
              {onTried && (
                <button type="button" className="tried" aria-label={`we tried ${o.d}`} title="we tried this"
                  onClick={() => onTried(o)}><Icon name="check" size={13} /></button>
              )}
              <button type="button" className="rm" aria-label={`remove ${o.d}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button>
            </span>
          ))}
        </div>
      )}
      {items.length < 12 && (
        <div className="order-add">
          <input value={dish} maxLength={60} placeholder={placeholder ?? "e.g. Char kway teow, less oil"}
            onChange={(e) => setDish(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
          <span className="price-in">
            <i>$</i>
            <input value={price} inputMode="decimal" placeholder="Price" aria-label="price in SGD"
              onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, "").slice(0, 7))}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
          </span>
          <button type="button" className="btn ghost small" onClick={add} disabled={!dish.trim()}>Add</button>
        </div>
      )}
    </div>
  );
}
