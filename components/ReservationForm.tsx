"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { deleteReservation, saveReservation } from "@/lib/actions";
import { TIME_SLOTS } from "@/lib/config";
import { pln } from "@/lib/util";
import type { MenuSet, Reservation, Room, TableRow } from "@/lib/types";

export default function ReservationForm({
  reservation,
  sets,
  tables,
  rooms,
  takenBy,
  onDone,
}: {
  reservation?: Reservation;
  sets: MenuSet[];
  tables: TableRow[];
  rooms: Room[];
  /** tableId -> imię gościa, który zajmuje stół (inna, nieanulowana rezerwacja) */
  takenBy: Record<string, string>;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState(saveReservation.bind(null, reservation?.id ?? null), undefined);
  const [deposit, setDeposit] = useState(reservation?.deposit ?? false);
  const [deleting, startDelete] = useTransition();
  const qtyOf = (id: string) => reservation?.sets.find((s) => s.set_id === id)?.qty ?? 0;
  const [party, setParty] = useState(reservation?.party_size ?? 2);
  const [qtys, setQtys] = useState<Record<string, number>>(() => Object.fromEntries(sets.map((s) => [s.id, qtyOf(s.id)])));
  const slots = reservation && !TIME_SLOTS.includes(reservation.time) ? [reservation.time, ...TIME_SLOTS] : TIME_SLOTS;
  const visibleSets = sets.filter((s) => s.active || qtyOf(s.id) > 0);

  useEffect(() => {
    if (state?.ok) {
      toast.success(reservation ? "Zapisano zmiany" : "Dodano rezerwację");
      onDone();
    }
  }, [state, reservation, onDone]);

  return (
    <form action={action} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-6 overflow-y-auto px-4 pb-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Imię i nazwisko" className="col-span-2">
            <Input name="guest_name" required defaultValue={reservation?.guest_name} autoComplete="off" />
          </Field>
          <Field label="Liczba osób">
            <Input name="party_size" type="number" min={1} required inputMode="numeric" value={party} onChange={(e) => setParty(Number(e.target.value))} />
          </Field>
          <Field label="Godzina">
            <NativeSelect name="time" required defaultValue={reservation?.time ?? "20:00"}>
              {slots.map((t) => <option key={t}>{t}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Telefon">
            <Input name="phone" type="tel" required inputMode="tel" defaultValue={reservation?.phone} />
          </Field>
          <Field label="E-mail (opcjonalnie)">
            <Input name="email" type="email" defaultValue={reservation?.email ?? ""} />
          </Field>
          <Field label="Status" className="col-span-2">
            <NativeSelect name="status" defaultValue={reservation?.status ?? "pending"}>
              <option value="pending">Oczekująca</option>
              <option value="confirmed">Potwierdzona</option>
              <option value="cancelled">Anulowana</option>
            </NativeSelect>
          </Field>
        </div>

        <Section title="Zestawy">
          {visibleSets.length === 0 && <p className="text-sm text-muted-foreground">Brak zestawów – dodaj je w zakładce Zestawy.</p>}
          <div className="space-y-3">
            {visibleSets.map((s) => {
              const q = qtys[s.id] ?? 0;
              const prev = reservation?.sets.find((x) => x.set_id === s.id)?.choices ?? {};
              return (
                <div key={s.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor={`set_${s.id}`} className="font-normal">
                      {s.name} <span className="text-muted-foreground">· {pln(s.price)}{s.serves > 1 && ` · dla ${s.serves} os.`}{!s.active && " · ukryty"}</span>
                    </Label>
                    <Input id={`set_${s.id}`} name={`set_${s.id}`} type="number" min={0} inputMode="numeric" value={q || ""} placeholder="0"
                      onChange={(e) => setQtys((m) => ({ ...m, [s.id]: Number(e.target.value) || 0 }))} className="w-20 text-center" />
                  </div>
                  {s.options.length > 0 && q > 0 && (
                    <div className="ml-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-l pl-3">
                      <span className="text-xs text-muted-foreground">Z {q} szt.:</span>
                      {s.options.map((o) => (
                        <label key={o} className="flex items-center gap-1.5 text-sm">
                          <Input name={`choice_${s.id}|${o}`} type="number" min={0} max={q} inputMode="numeric" defaultValue={prev[o] ?? ""} placeholder="0" className="h-8 w-14 text-center" />
                          {o}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {visibleSets.length > 0 && (() => {
              const covered = visibleSets.reduce((n, s) => n + (qtys[s.id] ?? 0) * s.serves, 0);
              const ok = covered === party;
              return (
                <p className={`text-sm ${covered === 0 ? "text-muted-foreground" : ok ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                  {covered === 0 ? "Nie wybrano zestawów." : ok ? `Zestawy pokrywają wszystkich gości (${party}).` : `Zestawy obejmują ${covered} z ${party} osób${covered > party ? " – za dużo" : " – brakuje " + (party - covered)}.`}
                </p>
              );
            })()}
          </div>
        </Section>

        <Section title="Zadatek">
          <input type="hidden" name="deposit" value={deposit ? "on" : ""} />
          <div className="flex items-center gap-2">
            <Checkbox id="deposit" checked={deposit} onCheckedChange={(v) => setDeposit(v === true)} />
            <Label htmlFor="deposit" className="font-normal">Zadatek wpłacony</Label>
          </div>
          {deposit && (
            <Field label="Kwota (zł)" className="max-w-40">
              <Input name="deposit_amount" inputMode="decimal" required defaultValue={reservation?.deposit_amount ?? ""} />
            </Field>
          )}
        </Section>

        <Section title="Stoły" hint="Można też przypisać z mapy.">
          {rooms.map((room) => {
            const list = tables.filter((t) => t.room_id === room.id);
            if (list.length === 0) return null;
            return (
              <div key={room.id} className="space-y-1.5">
                {rooms.length > 1 && <div className="text-xs text-muted-foreground">{room.name}</div>}
                <div className="flex flex-wrap gap-2">
                  {list.map((t) => {
                    const other = takenBy[t.id];
                    const off = !!other || t.blocked;
                    return (
                      <label key={t.id} title={other ? `Zajęty: ${other}` : t.blocked ? "Zablokowany" : ""}
                        className="flex cursor-pointer items-center rounded-md border px-3 py-1.5 text-sm transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40">
                        <input type="checkbox" name="tables" value={t.id} disabled={off} defaultChecked={reservation?.table_ids.includes(t.id)} className="sr-only" />
                        {t.label}<span className="ml-1 opacity-60">·{t.seats}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </Section>

        <Field label="Notatka">
          <Textarea name="notes" rows={3} defaultValue={reservation?.notes ?? ""} />
        </Field>

        {state?.error && <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>}
      </div>

      <div className="flex items-center gap-2 border-t p-4">
        <Button disabled={pending}>{pending ? "Zapisywanie…" : "Zapisz"}</Button>
        <Button type="button" variant="outline" onClick={onDone}>Anuluj</Button>
        {reservation && (
          <Button type="button" variant="ghost" disabled={deleting} className="ml-auto text-destructive hover:text-destructive"
            onClick={() => {
              if (!confirm("Usunąć tę rezerwację na stałe?")) return;
              startDelete(async () => {
                await deleteReservation(reservation.id);
                toast.success("Usunięto rezerwację");
                onDone();
              });
            }}>
            Usuń
          </Button>
        )}
      </div>
    </form>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 border-t pt-4">
      <h3 className="text-sm font-medium">{title} {hint && <span className="font-normal text-muted-foreground">· {hint}</span>}</h3>
      {children}
    </section>
  );
}
