import { overlaps } from "./layout";

type Box = { x: number; y: number; w: number; h: number };
export type Chair = Box;

const T = 9; // grubość krzesła
const GAP = 5; // odstęp od stołu

/**
 * Krzesła wokół stołu: dłuższe boki dostają po połowie miejsc.
 * Krzesło, które zahaczyłoby o sąsiedni stół/element (np. na styku połączonych stołów), jest pomijane –
 * dzięki temu połączone stoły mają krzesła tylko po zewnętrznych bokach.
 */
export function chairsFor(t: Box & { seats: number; rot?: number }, others: Box[]): Chair[] {
  const horiz = t.w >= t.h;
  if (Math.abs(t.w - t.h) <= 1) return squareChairs(t, others);
  // 5 miejsc przy prostokącie: po 2 na długich bokach + 1 na krótszym boku (z prawej / od dołu)
  const end = t.seats === 5 && Math.max(t.w, t.h) >= 1.5 * Math.min(t.w, t.h) ? 1 : 0;
  const first = Math.ceil((t.seats - end) / 2);
  const second = t.seats - end - first;
  const out: Chair[] = [];
  if (end) {
    const r = t.rot ?? 0;
    // strona krzesła na krótkim boku: poziomo – prawo (0) / lewo (2), pionowo – dół (1) / góra (3)
    const far = horiz ? r === 0 || r !== 2 : r !== 3;
    const c: Chair = horiz
      ? { x: far ? t.x + t.w + GAP : t.x - GAP - T, y: t.y + t.h / 2 - 13, w: T, h: 26 }
      : { x: t.x + t.w / 2 - 13, y: far ? t.y + t.h + GAP : t.y - GAP - T, w: 26, h: T };
    if (!others.some((o) => overlaps(c, o))) out.push(c);
  }
  const side = (count: number, which: 0 | 1) => {
    const L = Math.max(12, Math.min(26, (horiz ? t.w : t.h) / Math.max(count, 1) - 6));
    for (let i = 0; i < count; i++) {
      const f = (i + 0.5) / count;
      const c: Chair = horiz
        ? { x: t.x + t.w * f - L / 2, y: which === 0 ? t.y - GAP - T : t.y + t.h + GAP, w: L, h: T }
        : { x: which === 0 ? t.x - GAP - T : t.x + t.w + GAP, y: t.y + t.h * f - L / 2, w: T, h: L };
      if (!others.some((o) => overlaps(c, o))) out.push(c);
    }
  };
  side(first, 0);
  side(second, 1);
  return out;
}

/**
 * Kwadratowy stolik: najpierw para lewo + prawo, potem góra, na końcu dół (maks. 4 krzesła).
 * Obrót (rot 0–3) przesuwa kolejność, więc krzesła „obracają się” razem ze stolikiem.
 */
const SQUARE_ORDER: ("L" | "R" | "T" | "B")[][] = [
  ["L", "R", "T", "B"],
  ["T", "B", "R", "L"],
  ["R", "L", "B", "T"],
  ["B", "T", "L", "R"],
];
function squareChairs(t: Box & { seats: number; rot?: number }, others: Box[]): Chair[] {
  const order = SQUARE_ORDER[(((t.rot ?? 0) % 4) + 4) % 4];
  const L = Math.max(12, Math.min(26, t.w / 2));
  const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
  const at = (s: "L" | "R" | "T" | "B"): Chair =>
    s === "L" ? { x: t.x - GAP - T, y: cy - L / 2, w: T, h: L }
    : s === "R" ? { x: t.x + t.w + GAP, y: cy - L / 2, w: T, h: L }
    : s === "T" ? { x: cx - L / 2, y: t.y - GAP - T, w: L, h: T }
    : { x: cx - L / 2, y: t.y + t.h + GAP, w: L, h: T };
  return order.slice(0, Math.min(4, t.seats)).map(at).filter((c) => !others.some((o) => overlaps(c, o)));
}
