"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { generateLayout, generateReservations } from "@/lib/demo";
import type { MenuSet, Room, TableRow } from "@/lib/types";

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

  // wybory wariantów zestawu (np. Zupa / Deser): pola choice_<setId>|<opcja>
  const choiceFor = (setId: string, qty: number) => {
    const out: Record<string, number> = {};
    for (const k of fd.keys()) {
      if (!k.startsWith(`choice_${setId}|`)) continue;
      const n = Number(fd.get(k));
      if (Number.isInteger(n) && n > 0) out[k.slice(`choice_${setId}|`.length)] = n;
    }
    const total = Object.values(out).reduce((a, b) => a + b, 0);
    return { out, over: total > qty };
  };
  const sets: { set_id: string; qty: number; choices?: Record<string, number> }[] = [];
  for (const k of fd.keys()) {
    if (!k.startsWith("set_")) continue;
    const qty = Number(fd.get(k));
    if (!Number.isInteger(qty) || qty <= 0) continue;
    const set_id = k.slice(4);
    const { out, over } = choiceFor(set_id, qty);
    if (over) return { error: "Liczba wybranych wariantów (zupa/deser) jest większa niż liczba zestawów." };
    sets.push(Object.keys(out).length ? { set_id, qty, choices: out } : { set_id, qty });
  }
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
    rot: Math.min(3, Math.max(0, Math.round(t.rot ?? 0))),
    blocked: t.kind === "table" && !!t.blocked,
    group_name: t.group_name?.trim() || null,
    group_seats: t.group_seats && t.group_seats > 0 ? Math.round(t.group_seats) : null,
    group_sig: t.group_sig || null,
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
  const serves = Number(fd.get("serves") || 1);
  const options = String(fd.get("options") ?? "").split(",").map((o) => o.trim()).filter(Boolean);
  if (!name) return { error: "Podaj nazwę zestawu" };
  if (!Number.isFinite(price) || price < 0) return { error: "Niepoprawna cena" };
  if (!Number.isInteger(serves) || serves < 1) return { error: "„Dla ilu osób” musi być liczbą od 1" };
  const sb = await createClient();
  const row = { name, price, serves, options };
  const { error } = id ? await sb.from("menu_sets").update(row).eq("id", id) : await sb.from("menu_sets").insert(row);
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

/* ---------- dane demo ---------- */

async function clearDemoRows(sb: Awaited<ReturnType<typeof createClient>>) {
  const r1 = await sb.from("reservations").delete().eq("demo", true);
  if (r1.error) return r1.error.message;
  const r2 = await sb.from("rooms").delete().eq("demo", true); // stoliki znikają razem z salą
  return r2.error?.message;
}

export async function clearDemo(): Promise<FormState> {
  const sb = await createClient();
  const err = await clearDemoRows(sb);
  if (err) return { error: err };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Wstawia losowy układ 2 sal i ~70 gości dopasowanych do stolików i zestawów. Własne dane zostają nietknięte. */
export async function seedDemo(): Promise<FormState> {
  const sb = await createClient();
  const clearErr = await clearDemoRows(sb);
  if (clearErr) return { error: clearErr };

  const [{ data: sets, error: e1 }, { count, error: e2 }] = await Promise.all([
    sb.from("menu_sets").select("*").eq("active", true),
    sb.from("rooms").select("*", { count: "exact", head: true }),
  ]);
  if (e1 || e2) return { error: (e1 ?? e2)!.message };

  const { rooms, items } = generateLayout(count ?? 0);
  const reservations = generateReservations(items, (sets ?? []) as MenuSet[], 70);

  const a = await sb.from("rooms").insert(rooms);
  if (a.error) return { error: a.error.message };
  const b = await sb.from("tables").insert(items);
  if (b.error) return { error: b.error.message };
  const c = await sb.from("reservations").insert(reservations);
  if (c.error) return { error: c.error.message };

  revalidatePath("/", "layout");
  return { ok: true };
}
