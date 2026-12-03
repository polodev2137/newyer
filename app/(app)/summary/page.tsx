import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { kitchenRows } from "@/lib/kitchen";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { loadAll } from "@/lib/data";
import { kitchenTotals } from "@/lib/menu";
import { pln } from "@/lib/util";

const active0 = (rs: import("@/lib/types").Reservation[]) => rs.filter((r) => r.status !== "cancelled");

export const dynamic = "force-dynamic";

export default async function Summary({ searchParams }: { searchParams: Promise<{ confirmed?: string }> }) {
  const onlyConfirmed = (await searchParams).confirmed === "1";
  const { reservations, sets, menu, tables, items } = await loadAll();
  const dishes = kitchenTotals(active0(reservations), sets, menu);
  const active = reservations.filter((r) => r.status !== "cancelled");
  const confirmed = active.filter((r) => r.status === "confirmed");

  const plan = kitchenRows(reservations.filter((r) => (onlyConfirmed ? r.status === "confirmed" : r.status !== "cancelled")), sets, menu, items);
  const planByTime = new Map<string, typeof plan>();
  for (const r of plan) planByTime.set(r.time, [...(planByTime.get(r.time) ?? []), r]);
  const q = onlyConfirmed ? "&confirmed=1" : "";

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

      <Card>
        <CardHeader className="flex-row flex-wrap items-center gap-2">
          <CardTitle className="text-base">Plan dla kuchni</CardTitle>
          <span className="text-xs text-muted-foreground">godzina, osoby, stół i wybrane dania – bez danych gości</span>
          <div className="ml-auto flex flex-wrap gap-2">
            <Link href={onlyConfirmed ? "/summary" : "/summary?confirmed=1"} className={buttonVariants({ variant: onlyConfirmed ? "secondary" : "outline", size: "sm" })}>
              {onlyConfirmed ? "Tylko potwierdzone ✓" : "Tylko potwierdzone"}
            </Link>
            <Link href={`/print?part=kitchen${q}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Drukuj / PDF</Link>
            <a href={`/export/kitchen${onlyConfirmed ? "?confirmed=1" : ""}`} download className={buttonVariants({ variant: "outline", size: "sm" })}>Pobierz CSV</a>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {plan.length === 0 && <p className="text-sm text-muted-foreground">Brak rezerwacji.</p>}
          {[...planByTime.entries()].map(([time, rows]) => (
            <div key={time} className="grid gap-x-4 gap-y-1 sm:grid-cols-[5.5rem_1fr]">
              <div className="text-sm font-semibold tabular-nums">{time}<span className="block text-xs font-normal text-muted-foreground">{rows.reduce((n, r) => n + r.party, 0)} os.</span></div>
              <div className="divide-y rounded-md border">
                {rows.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-3 py-2 text-sm">
                    <span className="w-20 shrink-0 font-medium tabular-nums">{r.party} os.</span>
                    <span className="w-28 shrink-0 text-muted-foreground">{r.tables || "brak stołu"}</span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      {r.lines.length === 0 && <span className="text-muted-foreground">bez zestawów</span>}
                      {r.lines.map((l, i) => (
                        <div key={i}><b>{l.qty}× {l.name}</b>{l.dishes && <span className="block text-xs text-muted-foreground">{l.dishes.split(" · ").join("  ·  ")}</span>}</div>
                      ))}
                    </div>
                    {r.status === "pending" && <span className="text-xs text-warning">oczekująca</span>}
                    {r.missing > 0 && <span className="text-xs text-warning">brak wyboru: {r.missing}</span>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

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
