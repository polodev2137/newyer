import Link from "next/link";
import { setStatus } from "@/lib/actions";
import { TIME_SLOTS } from "@/lib/config";
import { loadAll } from "@/lib/data";
import { STATUS_LABEL, STATUS_STYLE, pln } from "@/lib/util";
import type { Status } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string; time?: string; status?: string }> }) {
  const { q = "", time = "", status = "" } = await searchParams;
  const { reservations, sets, tables } = await loadAll();
  const setName = new Map(sets.map((s) => [s.id, s.name]));
  const tableLabel = new Map(tables.map((t) => [t.id, t.label]));

  const active = reservations.filter((r) => r.status !== "cancelled");
  const guests = active.reduce((n, r) => n + r.party_size, 0);
  const deposits = active.reduce((n, r) => n + (r.deposit ? (r.deposit_amount ?? 0) : 0), 0);

  const needle = q.trim().toLowerCase();
  const rows = reservations.filter(
    (r) =>
      (!time || r.time === time) &&
      (!status || r.status === status) &&
      (!needle || [r.guest_name, r.phone, r.email ?? ""].some((f) => f.toLowerCase().includes(needle))),
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Rezerwacje" value={active.length} />
        <Stat label="Goście" value={guests} />
        <Stat label="Potwierdzone" value={reservations.filter((r) => r.status === "confirmed").length} />
        <Stat label="Zadatki" value={pln(deposits)} />
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <form className="flex flex-1 flex-wrap items-end gap-2">
          <input name="q" defaultValue={q} placeholder="Szukaj: nazwisko, telefon, e-mail" className="input !w-auto min-w-0 flex-1 sm:max-w-xs" />
          <select name="time" defaultValue={time} className="input !w-auto">
            <option value="">Każda godzina</option>
            {TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}
          </select>
          <select name="status" defaultValue={status} className="input !w-auto">
            <option value="">Każdy status</option>
            {(Object.keys(STATUS_LABEL) as Status[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
          <button className="btn-ghost">Filtruj</button>
          {(q || time || status) && <Link href="/" className="text-sm text-stone-500 underline">wyczyść</Link>}
        </form>
        <Link href="/reservations/new" className="btn">+ Nowa rezerwacja</Link>
      </div>

      {rows.length === 0 ? (
        <div className="card py-10 text-center text-stone-500">Brak rezerwacji.</div>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.id} className={`card flex flex-wrap items-center gap-x-5 gap-y-2 ${r.status === "cancelled" ? "opacity-60" : ""}`}>
              <div className="w-14 text-lg font-semibold tabular-nums">{r.time}</div>
              <div className="min-w-40 flex-1">
                <Link href={`/reservations/${r.id}`} className="font-medium hover:underline">{r.guest_name}</Link>
                <div className="text-sm text-stone-500">
                  {r.party_size} os. · <a href={`tel:${r.phone}`} className="hover:underline">{r.phone}</a>
                  {r.email && <> · {r.email}</>}
                </div>
                {r.sets.length > 0 && (
                  <div className="text-sm text-stone-600">
                    {r.sets.map((s) => `${s.qty}× ${setName.get(s.set_id) ?? "?"}`).join(", ")}
                  </div>
                )}
                {r.notes && <div className="text-sm italic text-stone-500">{r.notes}</div>}
              </div>
              <div className="text-sm text-stone-600">
                {r.deposit ? <span className="font-medium text-emerald-700">Zadatek {pln(r.deposit_amount ?? 0)}</span> : "Bez zadatku"}
                <div>{r.table_ids.length ? `Stół ${r.table_ids.map((t) => tableLabel.get(t) ?? "?").join(", ")}` : "Bez stołu"}</div>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
              <div className="flex gap-2">
                {r.status !== "confirmed" && (
                  <form action={setStatus.bind(null, r.id, "confirmed")}><button className="btn-ghost !px-3 !py-1.5">Potwierdź</button></form>
                )}
                {r.status !== "cancelled" && (
                  <form action={setStatus.bind(null, r.id, "cancelled")}><button className="btn-ghost !px-3 !py-1.5">Anuluj</button></form>
                )}
                <Link href={`/reservations/${r.id}`} className="btn-ghost !px-3 !py-1.5">Edytuj</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card">
      <div className="text-sm text-stone-500">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
