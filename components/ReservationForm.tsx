"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { saveReservation, deleteReservation } from "@/lib/actions";
import { TIME_SLOTS } from "@/lib/config";
import { pln } from "@/lib/util";
import type { MenuSet, Reservation, TableRow } from "@/lib/types";

export default function ReservationForm({
  reservation,
  sets,
  tables,
  takenBy,
}: {
  reservation?: Reservation;
  sets: MenuSet[];
  tables: TableRow[];
  /** tableId -> imię gościa, który zajmuje stół (inna, nieanulowana rezerwacja) */
  takenBy: Record<string, string>;
}) {
  const [state, action, pending] = useActionState(saveReservation.bind(null, reservation?.id ?? null), undefined);
  const [deposit, setDeposit] = useState(reservation?.deposit ?? false);
  const qtyOf = (id: string) => reservation?.sets.find((s) => s.set_id === id)?.qty ?? 0;
  const slots = reservation && !TIME_SLOTS.includes(reservation.time) ? [reservation.time, ...TIME_SLOTS] : TIME_SLOTS;
  const visibleSets = sets.filter((s) => s.active || qtyOf(s.id) > 0);

  return (
    <form action={action} className="space-y-6">
      <section className="card grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="guest_name">Imię i nazwisko</label>
          <input id="guest_name" name="guest_name" required defaultValue={reservation?.guest_name} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="party_size">Liczba osób</label>
          <input id="party_size" name="party_size" type="number" min={1} required inputMode="numeric" defaultValue={reservation?.party_size ?? 2} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="time">Godzina</label>
          <select id="time" name="time" required defaultValue={reservation?.time ?? "20:00"} className="input">
            {slots.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="phone">Telefon</label>
          <input id="phone" name="phone" type="tel" required inputMode="tel" defaultValue={reservation?.phone} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="email">E-mail <span className="text-stone-400">(opcjonalnie)</span></label>
          <input id="email" name="email" type="email" defaultValue={reservation?.email ?? ""} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={reservation?.status ?? "pending"} className="input">
            <option value="pending">Oczekująca</option>
            <option value="confirmed">Potwierdzona</option>
            <option value="cancelled">Anulowana</option>
          </select>
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-medium">Zestawy</h2>
        {visibleSets.length === 0 && (
          <p className="text-sm text-stone-500">Brak zestawów – dodaj je w zakładce <Link href="/sets" className="underline">Zestawy</Link>.</p>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          {visibleSets.map((s) => (
            <label key={s.id} className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 px-3 py-2">
              <span>{s.name} <span className="text-sm text-stone-500">· {pln(s.price)}{!s.active && " · nieaktywny"}</span></span>
              <input name={`set_${s.id}`} type="number" min={0} inputMode="numeric" defaultValue={qtyOf(s.id)} className="input !w-20 text-center" aria-label={`Ilość: ${s.name}`} />
            </label>
          ))}
        </div>
      </section>

      <section className="card space-y-3">
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" name="deposit" checked={deposit} onChange={(e) => setDeposit(e.target.checked)} className="size-5" />
          Zadatek wpłacony
        </label>
        {deposit && (
          <div className="max-w-xs">
            <label className="label" htmlFor="deposit_amount">Kwota zadatku (zł)</label>
            <input id="deposit_amount" name="deposit_amount" inputMode="decimal" required defaultValue={reservation?.deposit_amount ?? ""} className="input" />
          </div>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-medium">Stoły <span className="text-sm font-normal text-stone-500">(opcjonalnie – można też przypisać z mapy)</span></h2>
        <div className="flex flex-wrap gap-2">
          {tables.map((t) => {
            const other = takenBy[t.id];
            const off = !!other || t.blocked;
            return (
              <label key={t.id} title={other ? `Zajęty: ${other}` : t.blocked ? "Zablokowany" : ""}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${off ? "bg-stone-100 text-stone-400" : "border-stone-300"}`}>
                <input type="checkbox" name="tables" value={t.id} disabled={off} defaultChecked={reservation?.table_ids.includes(t.id)} />
                Stół {t.label} <span className="text-stone-400">({t.seats} os.)</span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="card">
        <label className="label" htmlFor="notes">Notatka</label>
        <textarea id="notes" name="notes" rows={3} defaultValue={reservation?.notes ?? ""} className="input" />
      </section>

      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? "Zapisywanie…" : "Zapisz"}</button>
        <Link href="/" className="btn-ghost">Anuluj</Link>
        {reservation && (
          <button
            type="submit"
            formAction={async () => {
              if (confirm("Usunąć tę rezerwację na stałe?")) await deleteReservation(reservation.id);
            }}
            formNoValidate
            className="ml-auto text-sm text-red-600 hover:underline"
          >
            Usuń rezerwację
          </button>
        )}
      </div>
    </form>
  );
}
