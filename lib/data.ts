import { createClient } from "@/lib/supabase/server";
import type { MenuSet, Reservation, Room, TableRow } from "./types";

export async function loadAll() {
  const sb = await createClient();
  const [t, s, r, rm] = await Promise.all([
    sb.from("tables").select("*"),
    sb.from("menu_sets").select("*").order("created_at"),
    sb.from("reservations").select("*").order("time").order("created_at"),
    sb.from("rooms").select("*").order("sort").order("name"),
  ]);
  const err = t.error ?? s.error ?? r.error ?? rm.error;
  if (err) throw new Error(err.message);
  const items = ((t.data ?? []) as TableRow[]).sort((a, b) => a.label.localeCompare(b.label, "pl", { numeric: true }));
  return {
    rooms: (rm.data ?? []) as Room[],
    /** wszystkie elementy sali (stoliki + dekoracje) */
    items,
    /** tylko stoliki do rezerwacji */
    tables: items.filter((i) => i.kind === "table"),
    sets: (s.data ?? []) as MenuSet[],
    reservations: (r.data ?? []) as Reservation[],
  };
}
