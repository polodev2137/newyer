"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { TableRow } from "@/lib/types";

export type FormState = { error?: string } | undefined;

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
  redirect("/");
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
  redirect("/");
}

/* ---------- mapa ---------- */

export async function assignTable(reservationId: string, tableId: string): Promise<FormState> {
  const sb = await createClient();
  const { data: taken } = await sb
    .from("reservations")
    .select("id")
    .neq("status", "cancelled")
    .contains("table_ids", [tableId]);
  if ((taken ?? []).some((r) => r.id !== reservationId)) return { error: "Ten stół jest już zajęty." };

  const { data: r } = await sb.from("reservations").select("table_ids").eq("id", reservationId).single();
  const ids = Array.from(new Set([...(r?.table_ids ?? []), tableId]));
  const { error } = await sb.from("reservations").update({ table_ids: ids }).eq("id", reservationId);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
}

export async function unassignTable(reservationId: string, tableId: string): Promise<FormState> {
  const sb = await createClient();
  const { data: r } = await sb.from("reservations").select("table_ids").eq("id", reservationId).single();
  const ids = (r?.table_ids ?? []).filter((t: string) => t !== tableId);
  const { error } = await sb.from("reservations").update({ table_ids: ids }).eq("id", reservationId);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
}

/** Zapis całego układu sali: upsert stołów z edytora + usunięcie tych, których już nie ma. */
export async function saveLayout(tables: TableRow[]): Promise<FormState> {
  const sb = await createClient();
  const clean = tables.map((t) => ({
    id: t.id,
    label: String(t.label).trim() || "?",
    seats: Math.max(1, Math.round(t.seats)),
    x: Math.round(t.x),
    y: Math.round(t.y),
    w: Math.max(30, Math.round(t.w)),
    h: Math.max(30, Math.round(t.h)),
    shape: t.shape === "round" ? "round" : "rect",
    blocked: !!t.blocked,
  }));

  const { data: existing, error: e0 } = await sb.from("tables").select("id");
  if (e0) return { error: e0.message };
  const keep = new Set(clean.map((t) => t.id));
  const removed = (existing ?? []).map((t) => t.id).filter((id) => !keep.has(id));

  if (clean.length) {
    const { error } = await sb.from("tables").upsert(clean);
    if (error) return { error: error.message };
  }
  if (removed.length) {
    const { error } = await sb.from("tables").delete().in("id", removed);
    if (error) return { error: error.message };
    // wyczyść przypisania do usuniętych stołów
    const { data: rs } = await sb.from("reservations").select("id, table_ids").overlaps("table_ids", removed);
    for (const r of rs ?? []) {
      await sb.from("reservations").update({ table_ids: r.table_ids.filter((t: string) => !removed.includes(t)) }).eq("id", r.id);
    }
  }
  revalidatePath("/", "layout");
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
}

export async function toggleSet(id: string, active: boolean) {
  const sb = await createClient();
  const { error } = await sb.from("menu_sets").update({ active }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}
