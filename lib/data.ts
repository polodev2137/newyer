import { createClient } from "@/lib/supabase/server";
import type { MenuSet, Reservation, TableRow } from "./types";

export async function loadAll() {
  const sb = await createClient();
  const [t, s, r] = await Promise.all([
    sb.from("tables").select("*").order("label"),
    sb.from("menu_sets").select("*").order("created_at"),
    sb.from("reservations").select("*").order("time").order("created_at"),
  ]);
  const err = t.error ?? s.error ?? r.error;
  if (err) throw new Error(err.message);
  return {
    tables: (t.data ?? []) as TableRow[],
    sets: (s.data ?? []) as MenuSet[],
    reservations: (r.data ?? []) as Reservation[],
  };
}
