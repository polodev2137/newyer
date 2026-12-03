import { computeGroups } from "./layout";
import type { MenuSet, Reservation, TableRow } from "./types";

/** Tekst „Stół” dla rezerwacji: pełne połączone stoły pod nazwą, reszta po numerach. */
export function tablesText(r: Reservation, items: TableRow[]) {
  if (r.table_ids.length === 0) return "";
  const groups = computeGroups(items);
  const done = new Set<string>();
  const parts: string[] = [];
  for (const id of r.table_ids) {
    if (done.has(id)) continue;
    const g = groups.get(id);
    if (g && g.ids.length > 1 && g.ids.every((x) => r.table_ids.includes(x))) {
      g.ids.forEach((x) => done.add(x));
      parts.push(g.name);
    } else {
      done.add(id);
      parts.push(items.find((i) => i.id === id)?.label ?? "?");
    }
  }
  return parts.join(", ");
}

export function setsText(r: Reservation, sets: MenuSet[]) {
  return r.sets
    .map((s) => {
      const name = sets.find((x) => x.id === s.set_id)?.name ?? "?";
      const ch = s.choices && Object.keys(s.choices).length ? ` (${Object.entries(s.choices).map(([o, n]) => `${n}× ${o}`).join(", ")})` : "";
      return `${s.qty}× ${name}${ch}`;
    })
    .join("; ");
}

export const STATUS_PL = { pending: "Oczekująca", confirmed: "Potwierdzona", cancelled: "Anulowana" } as const;
