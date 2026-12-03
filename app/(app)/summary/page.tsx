import { loadAll } from "@/lib/data";
import { pln } from "@/lib/util";

export const dynamic = "force-dynamic";

export default async function Summary() {
  const { reservations, sets, tables } = await loadAll();
  const active = reservations.filter((r) => r.status !== "cancelled");
  const confirmed = active.filter((r) => r.status === "confirmed");

  const byTime = new Map<string, { res: number; guests: number }>();
  for (const r of active) {
    const e = byTime.get(r.time) ?? { res: 0, guests: 0 };
    e.res++;
    e.guests += r.party_size;
    byTime.set(r.time, e);
  }
  const times = [...byTime.entries()].sort(([a], [b]) => a.localeCompare(b));

  const setRows = sets.map((s) => {
    const qty = (list: typeof active) => list.reduce((n, r) => n + (r.sets.find((x) => x.set_id === s.id)?.qty ?? 0), 0);
    return { ...s, all: qty(active), conf: qty(confirmed) };
  }).filter((s) => s.all > 0 || s.active);
  const setsValue = setRows.reduce((n, s) => n + s.all * s.price, 0);

  const deposits = active.filter((r) => r.deposit);
  const depositSum = deposits.reduce((n, r) => n + (r.deposit_amount ?? 0), 0);
  const seats = tables.filter((t) => !t.blocked).reduce((n, t) => n + t.seats, 0);
  const guests = active.reduce((n, r) => n + r.party_size, 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Podsumowanie</h1>
      <p className="text-sm text-stone-500">Liczone bez rezerwacji anulowanych (oczekujące + potwierdzone).</p>

      <div className="grid gap-3 sm:grid-cols-4">
        <Card label="Rezerwacje" value={`${active.length} (${confirmed.length} potw.)`} />
        <Card label="Goście" value={`${guests}`} sub={seats ? `${seats} miejsc na sali` : undefined} />
        <Card label="Zadatki" value={pln(depositSum)} sub={`${deposits.length} rezerwacji`} />
        <Card label="Wartość zestawów" value={pln(setsValue)} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-medium">Zestawy dla kuchni</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-stone-500"><tr><th className="pb-2">Zestaw</th><th className="pb-2 text-right">Razem</th><th className="pb-2 text-right">Potwierdzone</th></tr></thead>
            <tbody>
              {setRows.map((s) => (
                <tr key={s.id} className="border-t border-stone-100">
                  <td className="py-2">{s.name}</td><td className="py-2 text-right font-semibold tabular-nums">{s.all}</td><td className="py-2 text-right tabular-nums">{s.conf}</td>
                </tr>
              ))}
              {setRows.length === 0 && <tr><td colSpan={3} className="py-3 text-stone-500">Brak zestawów.</td></tr>}
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2 className="mb-3 font-medium">Godziny</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-stone-500"><tr><th className="pb-2">Godzina</th><th className="pb-2 text-right">Rezerwacje</th><th className="pb-2 text-right">Osoby</th></tr></thead>
            <tbody>
              {times.map(([t, e]) => (
                <tr key={t} className="border-t border-stone-100">
                  <td className="py-2 tabular-nums">{t}</td><td className="py-2 text-right tabular-nums">{e.res}</td><td className="py-2 text-right font-semibold tabular-nums">{e.guests}</td>
                </tr>
              ))}
              {times.length === 0 && <tr><td colSpan={3} className="py-3 text-stone-500">Brak rezerwacji.</td></tr>}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

function Card({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card">
      <div className="text-sm text-stone-500">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
      {sub && <div className="text-xs text-stone-500">{sub}</div>}
    </div>
  );
}
