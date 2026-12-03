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
export function chairsFor(t: Box & { seats: number }, others: Box[]): Chair[] {
  const horiz = t.w >= t.h;
  const first = Math.ceil(t.seats / 2);
  const second = t.seats - first;
  const out: Chair[] = [];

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
