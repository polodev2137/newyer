"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Room, TableRow } from "@/lib/types";

export type FormState = { error?: string; ok?: boolean } | undefined;

/* ---------- auth ---------- */

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const sb = await createClient();
  const { error } = await sb.auth.signInWithPassword({
    email: String(fd.get("email") ?? "").trim(),
    password: String(fd.get("password") ?? ""),
  });
  if (error) return { error: "Nieprawidłowy e-mail lub hasło." };
  redirect("/");
}

export async function logout() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect("/login");
}

/* ---------- rezerwacje ---------- */

const ReservationSchema = z.object({
  guest_name: z.string().trim().min(1, "Podaj imię i nazwisko"),
  party_size: z.coerce.number().int().min(1, "Liczba osób min. 1").max(200),
  time: z.string().min(1, "Wybierz godzinę"),
  status: z.enum(["pending", "confirmed", "cancelled"]),
  deposit: z.boolean(),
  deposit_amount: z.number().nullable(),
  phone: z.string().trim().min(5, "Podaj numer telefonu"),
  email: z.string().trim().email("Niepoprawny e-mail").nullable(),
  notes: z.string().trim().nullable(),
});

export async function saveReservation(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const deposit = fd.get("deposit") === "on";
  const amountRaw = String(fd.get("deposit_amount") ?? "").replace(",", ".").trim();
  const emailRaw = String(fd.get("email") ?? "").trim();
  const notesRaw = String(fd.get("notes") ?? "").trim();

  const parsed = ReservationSchema.safeParse({
    guest_name: fd.get("guest_name"),
    party_size: fd.get("party_size"),
    time: fd.get("time"),
    status: fd.get("status"),
    deposit,
    deposit_amount: deposit && amountRaw !== "" ? Number(amountRaw) : null,
    phone: fd.get("phone"),
    email: emailRaw || null,
    notes: notesRaw || null,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (v.deposit && (v.deposit_amount === null || !Number.isFinite(v.deposit_amount) || v.deposit_amount <= 0)) {
    return { error: "Podaj kwotę zadatku" };
  }

  const sets = [...fd.keys()]
    .filter((k) => k.startsWith("set_"))
    .map((k) => ({ set_id: k.slice(4), qty: Number(fd.get(k)) }))
    .filter((s) => Number.isInteger(s.qty) && s.qty > 0);
  const table_ids = fd.getAll("tables").map(String);

  const sb = await createClient();

  if (table_ids.length && v.status !== "cancelled") {
    const { data: others } = await sb
      .from("reservations")
      .select("id, guest_name, table_ids")
      .neq("status", "cancelled")
      .overlaps("table_ids", table_ids);
    const clash = (others ?? []).find((o) => o.id !== id);
    if (clash) return { error: `Wybrany stół jest już przypisany do rezerwacji: ${clash.guest_name}` };
  }

  const row = { ...v, deposit_amount: v.deposit ? v.deposit_amount : null, sets, table_ids, updated_at: new Date().toISOString() };
  const { error } = id ? await sb.from("reservations").update(row).eq("id", id) : await sb.from("reservations").insert(row);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setStatus(id: string, status: "pending" | "confirmed" | "cancelled") {
  const sb = await createClient();
  const { error } = await sb.from("reservations").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

export async function deleteReservation(id: string) {
  const sb = await createClient();
  const { error } = await sb.from("reservations").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

/* ---------- mapa ---------- */

export async function assignTables(reservationId: string, tableIds: string[]): Promise<FormState> {
  const sb = await createClient();
  const { data: taken } = await sb.from("reservations").select("id").neq("status", "cancelled").overlaps("table_ids", tableIds);
  if ((taken ?? []).some((r) => r.id !== reservationId)) return { error: "Ten stół jest już zajęty." };

  const { data: r } = await sb.from("reservations").select("table_ids").eq("id", reservationId).single();
  const ids = Array.from(new Set([...(r?.table_ids ?? []), ...tableIds]));
  const { error } = await sb.from("reservations").update({ table_ids: ids }).eq("id", reservationId);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
}

/** Zwalnia stoły rezerwacji: podane albo wszystkie. */
export async function unassignTables(reservationId: string, tableIds?: string[]): Promise<FormState> {
  const sb = await createClient();
  const { data: r } = await sb.from("reservations").select("table_ids").eq("id", reservationId).single();
  const ids = tableIds ? (r?.table_ids ?? []).filter((t: string) => !tableIds.includes(t)) : [];
  const { error } = await sb.from("reservations").update({ table_ids: ids }).eq("id", reservationId);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
}

/** Zapis całego układu: sale + elementy. Usunięte elementy znikają też z rezerwacji. */
export async function saveLayout(rooms: Room[], items: TableRow[]): Promise<FormState> {
  if (rooms.length === 0) return { error: "Musi istnieć co najmniej jedna sala." };
  const roomIds = new Set(rooms.map((r) => r.id));
  if (items.some((i) => !roomIds.has(i.room_id))) return { error: "Element przypisany do nieistniejącej sali." };

  const sb = await createClient();
  const cleanRooms = rooms.map((r, i) => ({
    id: r.id,
    name: String(r.name).trim() || `Sala ${i + 1}`,
    sort: i,
    w: Math.max(400, Math.round(r.w)),
    h: Math.max(300, Math.round(r.h)),
  }));
  const cleanItems = items.map((t) => ({
    id: t.id,
    room_id: t.room_id,
    kind: t.kind === "decor" ? "decor" : "table",
    label: String(t.label).trim() || (t.kind === "decor" ? "" : "?"),
    seats: t.kind === "decor" ? 0 : Math.max(1, Math.round(t.seats)),
    x: Math.round(t.x),
    y: Math.round(t.y),
    w: Math.max(20, Math.round(t.w)),
    h: Math.max(20, Math.round(t.h)),
    shape: t.shape === "round" ? "round" : "rect",
    blocked: t.kind === "table" && !!t.blocked,
  }));

  const [{ data: exRooms, error: e1 }, { data: exItems, error: e2 }] = await Promise.all([
    sb.from("rooms").select("id"),
    sb.from("tables").select("id"),
  ]);
  if (e1 || e2) return { error: (e1 ?? e2)!.message };

  const keepItems = new Set(cleanItems.map((t) => t.id));
  const removedItems = (exItems ?? []).map((t) => t.id).filter((id) => !keepItems.has(id));
  const removedRooms = (exRooms ?? []).map((r) => r.id).filter((id) => !roomIds.has(id));

  const up1 = await sb.from("rooms").upsert(cleanRooms);
  if (up1.error) return { error: up1.error.message };
  if (cleanItems.length) {
    const up2 = await sb.from("tables").upsert(cleanItems);
    if (up2.error) return { error: up2.error.message };
  }
  if (removedItems.length) {
    const del = await sb.from("tables").delete().in("id", removedItems);
    if (del.error) return { error: del.error.message };
  }
  if (removedRooms.length) {
    const del = await sb.from("rooms").delete().in("id", removedRooms);
    if (del.error) return { error: del.error.message };
  }
  if (removedItems.length) {
    const { data: rs } = await sb.from("reservations").select("id, table_ids").overlaps("table_ids", removedItems);
    for (const r of rs ?? []) {
      await sb.from("reservations").update({ table_ids: r.table_ids.filter((t: string) => !removedItems.includes(t)) }).eq("id", r.id);
    }
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ---------- zestawy ---------- */

export async function saveSet(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const name = String(fd.get("name") ?? "").trim();
  const price = Number(String(fd.get("price") ?? "").replace(",", "."));
  if (!name) return { error: "Podaj nazwę zestawu" };
  if (!Number.isFinite(price) || price < 0) return { error: "Niepoprawna cena" };
  const sb = await createClient();
  const { error } = id ? await sb.from("menu_sets").update({ name, price }).eq("id", id) : await sb.from("menu_sets").insert({ name, price });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function toggleSet(id: string, active: boolean) {
  const sb = await createClient();
  const { error } = await sb.from("menu_sets").update({ active }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}
