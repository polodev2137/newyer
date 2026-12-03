import type { Reservation, Status, TableRow } from "./types";

export const STATUS_LABEL: Record<Status, string> = {
  pending: "Oczekująca",
  confirmed: "Potwierdzona",
  cancelled: "Anulowana",
};

export const STATUS_STYLE: Record<Status, string> = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-zinc-200 text-zinc-600",
};

export const pln = (n: number) =>
  new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", maximumFractionDigits: 2 }).format(n);

export type TableState = { kind: "taken" | "pending"; reservation: Reservation };

/** Stół zajęty = potwierdzona rezerwacja; oczekująca = żółty. Anulowane ignorujemy. */
export function tableStates(tables: TableRow[], reservations: Reservation[]) {
  const map = new Map<string, TableState>();
  // najpierw oczekujące, potem potwierdzone nadpisują
  for (const kind of ["pending", "confirmed"] as const) {
    for (const r of reservations) {
      if (r.status !== kind) continue;
      for (const id of r.table_ids) {
        if (tables.some((t) => t.id === id)) {
          map.set(id, { kind: kind === "confirmed" ? "taken" : "pending", reservation: r });
        }
      }
    }
  }
  return map;
}
