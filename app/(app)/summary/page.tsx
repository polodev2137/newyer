import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { loadAll } from "@/lib/data";
import { kitchenTotals } from "@/lib/menu";
import { pln } from "@/lib/util";

const active0 = (rs: import("@/lib/types").Reservation[]) => rs.filter((r) => r.status !== "cancelled");

export const dynamic = "force-dynamic";

export default async function Summary() {
  const { reservations, sets, menu, tables } = await loadAll();
  const dishes = kitchenTotals(active0(reservations), sets, menu);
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

  const setRows = sets
    .map((s) => {
      const qty = (list: typeof active) => list.reduce((n, r) => n + (r.sets.find((x) => x.set_id === s.id)?.qty ?? 0), 0);
      return { ...s, all: qty(active), conf: qty(confirmed) };
    })
    .filter((s) => s.all > 0 || s.active);
  const servesOf = new Map(sets.map((s) => [s.id, s.serves]));
  const mismatched = active.filter((r) => r.sets.length > 0 && r.sets.reduce((n, x) => n + x.qty * (servesOf.get(x.set_id) ?? 1), 0) !== r.party_size);
  const noSets = active.filter((r) => r.sets.length === 0);
  const setsValue = setRows.reduce((n, s) => n + s.all * s.price, 0);

  const deposits = active.filter((r) => r.deposit);
  const depositSum = deposits.reduce((n, r) => n + (r.deposit_amount ?? 0), 0);
  const seats = tables.filter((t) => !t.blocked).reduce((n, t) => n + t.seats, 0);
  const guests = active.reduce((n, r) => n + r.party_size, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Podsumowanie</h1>
        <p className="text-sm text-muted-foreground">Bez rezerwacji anulowanych (oczekujące + potwierdzone).</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Rezerwacje" value={`${active.length}`} sub={`${confirmed.length} potwierdzonych`} />
        <Stat label="Goście" value={`${guests}`} sub={seats ? `${seats} miejsc na sali` : undefined} />
        <Stat label="Zadatki" value={pln(depositSum)} sub={`${deposits.length} rezerwacji`} />
        <Stat label="Wartość zestawów" value={pln(setsValue)} />
      </div>

      {(mismatched.length > 0 || noSets.length > 0) && (
        <Card className="gap-1 border-primary/40 bg-primary/5 px-4 py-3 text-sm">
          <div className="font-medium text-warning">Do sprawdzenia</div>
          {mismatched.length > 0 && <div>Zestawy nie pokrywają dokładnie gości: {mismatched.map((r) => r.guest_name).join(", ")}.</div>}
          {noSets.length > 0 && <div>Bez wybranych zestawów: {noSets.map((r) => r.guest_name).join(", ")}.</div>}
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Zestawy dla kuchni</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Zestaw</TableHead><TableHead className="text-right">Razem</TableHead><TableHead className="text-right">Potwierdzone</TableHead></TableRow></TableHeader>
              <TableBody>
                {setRows.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      {s.name}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{s.all}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{s.conf}</TableCell>
                  </TableRow>
                ))}
                {setRows.length === 0 && <TableRow><TableCell colSpan={3} className="text-muted-foreground">Brak zestawów.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader><CardTitle className="text-base">Dania dla kuchni</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dishes.length === 0 && <p className="text-sm text-muted-foreground">Brak zestawów w rezerwacjach.</p>}
            {dishes.map((c) => (
              <div key={c.key} className="space-y-1 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{c.plural}</span>
                  <span className={c.picked < c.need ? "text-xs text-warning" : "text-xs text-success"}>wybrano {c.picked} / {c.need}</span>
                </div>
                {c.rows.map((x) => <div key={x.id} className="flex justify-between"><span>{x.name}</span><b className="tabular-nums">{x.n}</b></div>)}
                {c.rows.length === 0 && <div className="text-muted-foreground">brak wyboru</div>}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Godziny</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Godzina</TableHead><TableHead className="text-right">Rezerwacje</TableHead><TableHead className="text-right">Osoby</TableHead></TableRow></TableHeader>
              <TableBody>
                {times.map(([t, e]) => (
                  <TableRow key={t}>
                    <TableCell className="tabular-nums">{t}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{e.res}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{e.guests}</TableCell>
                  </TableRow>
                ))}
                {times.length === 0 && <TableRow><TableCell colSpan={3} className="text-muted-foreground">Brak rezerwacji.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="gap-1 px-4 py-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </Card>
  );
}
