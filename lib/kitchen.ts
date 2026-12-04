import { picksText, pickedTotal, requiredFor, setCourses } from "./menu";
import { tablesText } from "./print";
import type { MenuItem, MenuSet, Reservation, TableRow } from "./types";

/** Wiersz dla kuchni: bez danych gościa, tylko godzina, osoby, stół i dokładne zestawy. */
export type KitchenRow = {
  id: string;
  time: string;
  party: number;
  tables: string;
  status: Reservation["status"];
  lines: { qty: number; name: string; dishes: string }[];
  /** ile porcji nie ma jeszcze wybranych dań */
  missing: number;
};

export function kitchenRows(reservations: Reservation[], sets: MenuSet[], menu: MenuItem[], items: TableRow[]): KitchenRow[] {
  const setOf = new Map(sets.map((s) => [s.id, s]));
  return reservations
    .map((r) => {
      let missing = 0;
      const lines = r.sets.map((q) => {
        const s = setOf.get(q.set_id);
        if (s) for (const c of setCourses(s)) missing += Math.max(0, requiredFor(s, c, q.qty) - pickedTotal(q.picks?.[c]));
        return { qty: q.qty, name: s?.name ?? "?", dishes: picksText(q, menu) };
      });
      return { id: r.id, time: r.time, party: r.party_size, tables: tablesText(r, items), status: r.status, lines, missing };
    })
    .sort((a, b) => a.time.localeCompare(b.time) || a.tables.localeCompare(b.tables, "pl", { numeric: true }));
}

/** Tekst jednej komórki „Zestawy” bez danych osobowych */
export const kitchenLinesText = (row: KitchenRow) => row.lines.map((l) => `${l.qty}× ${l.name}`).join("; ");
