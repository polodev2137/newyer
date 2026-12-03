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
