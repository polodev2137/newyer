import { AlertTriangleIcon, ChevronRightIcon, DownloadIcon, PrinterIcon } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { loadAll } from "@/lib/data";
import { kitchenRows, type KitchenRow } from "@/lib/kitchen";
import { kitchenTotals } from "@/lib/menu";
import { pln } from "@/lib/util";
import { cn } from "@/lib/utils";
import type { Reservation } from "@/lib/types";

export const dynamic = "force-dynamic";

type Tab = "overview" | "kitchen";

export default async function Summary({ searchParams }: { searchParams: Promise<{ tab?: string; confirmed?: string }> }) {
  const sp = await searchParams;
  const tab: Tab = sp.tab === "kitchen" ? "kitchen" : "overview";
  const onlyConfirmed = sp.confirmed === "1";
  const data = await loadAll();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Podsumowanie</h1>
          <p className="text-sm text-muted-foreground">
            {tab === "overview" ? "Bez rezerwacji anulowanych (oczekujące + potwierdzone)." : "Co przygotować – bez danych gości."}
          </p>
        </div>
        <div className="inline-flex gap-1 rounded-full border bg-card p-1">
          <TabLink href="/summary" on={tab === "overview"}>Przegląd</TabLink>
          <TabLink href={`/summary?tab=kitchen${onlyConfirmed ? "&confirmed=1" : ""}`} on={tab === "kitchen"}>Kuchnia</TabLink>
        </div>
      </div>

      {tab === "overview" ? <Overview {...data} /> : <Kitchen {...data} onlyConfirmed={onlyConfirmed} />}
    </div>
  );
}

type Data = Awaited<ReturnType<typeof loadAll>>;

/* ---------------------------------- PRZEGLĄD ---------------------------------- */

function Overview({ reservations, sets, tables }: Data) {
  const active = reservations.filter((r) => r.status !== "cancelled");
  const confirmed = active.filter((r) => r.status === "confirmed");
  const pendingN = active.length - confirmed.length;
  const guests = active.reduce((n, r) => n + r.party_size, 0);
  const seats = tables.filter((t) => !t.blocked).reduce((n, t) => n + t.seats, 0);
  const deposits = active.filter((r) => r.deposit);
  const depositSum = deposits.reduce((n, r) => n + (r.deposit_amount ?? 0), 0);

  const setRows = sets
    .map((s) => {
      const qty = (list: Reservation[]) => list.reduce((n, r) => n + (r.sets.find((x) => x.set_id === s.id)?.qty ?? 0), 0);
      const all = qty(active);
      return { id: s.id, name: s.name, all, conf: qty(confirmed), value: all * s.price };
    })
    .filter((s) => s.all > 0);
  const setsValue = setRows.reduce((n, s) => n + s.value, 0);
  const maxSet = Math.max(1, ...setRows.map((s) => s.all));

  const byTime = new Map<string, { res: number; guests: number }>();
  for (const r of active) {
    const e = byTime.get(r.time) ?? { res: 0, guests: 0 };
    e.res++;
    e.guests += r.party_size;
    byTime.set(r.time, e);
  }
  const times = [...byTime.entries()].sort(([a], [b]) => a.localeCompare(b));
  const maxTime = Math.max(1, ...times.map(([, e]) => e.guests));

  const servesOf = new Map(sets.map((s) => [s.id, s.serves]));
  const coverage = (r: Reservation) => r.sets.reduce((n, x) => n + x.qty * (servesOf.get(x.set_id) ?? 1), 0);
  const checks = [
    { label: "Zestawy nie pokrywają gości", list: active.filter((r) => r.sets.length > 0 && coverage(r) !== r.party_size) },
    { label: "Bez zestawów", list: active.filter((r) => r.sets.length === 0) },
    { label: "Bez stołu", list: active.filter((r) => r.table_ids.length === 0) },
    { label: "Oczekujące bez zadatku", list: active.filter((r) => r.status === "pending" && !r.deposit) },
  ].filter((c) => c.list.length > 0);
  const occ = seats ? Math.round((guests / seats) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Rezerwacje" value={`${active.length}`} sub={`${confirmed.length} potwierdzonych · ${pendingN} oczekujących`} />
        <Kpi label="Goście" value={`${guests}`} sub={seats ? `${occ}% z ${seats} miejsc` : undefined}>
          {seats > 0 && <Bar value={guests} max={seats} className="mt-2" />}
        </Kpi>
        <Kpi label="Zadatki" value={pln(depositSum)} sub={`${deposits.length} z ${active.length} rezerwacji`} />
        <Kpi label="Wartość zestawów" value={pln(setsValue)} sub={`do dopłaty: ${pln(Math.max(0, setsValue - depositSum))}`} />
      </div>

      {checks.length > 0 && (
        <Card className="gap-3 border-primary/40 bg-primary/5 p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-warning"><AlertTriangleIcon className="size-4" /> Do sprawdzenia</div>
          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
            {checks.map((c) => (
              <div key={c.label} className="space-y-1">
                <div className="text-xs text-muted-foreground">{c.label} <b className="text-foreground">{c.list.length}</b></div>
                <ul className="space-y-0.5">
                  {c.list.map((r) => (
                    <li key={r.id}>
                      <Link href={`/reservations/${r.id}`} className="group flex items-center gap-2 text-sm hover:text-foreground">
                        <span className="w-11 shrink-0 tabular-nums text-muted-foreground">{r.time}</span>
                        <span className="truncate underline-offset-4 group-hover:underline">{r.guest_name}</span>
                        <ChevronRightIcon className="ml-auto size-3.5 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Przyjścia w czasie</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {times.length === 0 && <p className="text-sm text-muted-foreground">Brak rezerwacji.</p>}
            {times.map(([t, e]) => (
              <div key={t} className="grid grid-cols-[3rem_1fr_5.5rem] items-center gap-3 text-sm">
                <span className="font-medium tabular-nums">{t}</span>
                <Bar value={e.guests} max={maxTime} />
                <span className="text-right tabular-nums"><b>{e.guests}</b> os. <span className="text-muted-foreground">· {e.res}</span></span>
              </div>
            ))}
            {times.length > 0 && <p className="pt-1 text-xs text-muted-foreground">liczba osób · liczba rezerwacji</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Zestawy</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {setRows.length === 0 && <p className="text-sm text-muted-foreground">Brak zestawów w rezerwacjach.</p>}
            {setRows.map((s) => (
              <div key={s.id} className="space-y-1 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate">{s.name}</span>
                  <span className="shrink-0 tabular-nums"><b>{s.all}</b> <span className="text-muted-foreground">({s.conf} potw.)</span></span>
                </div>
                <div className="flex items-center gap-3">
                  <Bar value={s.all} max={maxSet} part={s.conf} className="flex-1" />
                  <span className="w-24 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{pln(s.value)}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ---------------------------------- KUCHNIA ---------------------------------- */

function Kitchen({ reservations, sets, menu, items, onlyConfirmed }: Data & { onlyConfirmed: boolean }) {
  const src = reservations.filter((r) => (onlyConfirmed ? r.status === "confirmed" : r.status !== "cancelled"));
  const plan = kitchenRows(src, sets, menu, items);
  const dishes = kitchenTotals(src, sets, menu);
  const setChips = sets
    .map((s) => ({ id: s.id, name: s.name, qty: src.reduce((n, r) => n + (r.sets.find((x) => x.set_id === s.id)?.qty ?? 0), 0) }))
    .filter((s) => s.qty > 0);
  const missingPortions = plan.reduce((n, r) => n + r.missing, 0);
  const missingRes = plan.filter((r) => r.missing > 0).length;
  const guests = src.reduce((n, r) => n + r.party_size, 0);

  const byTime = new Map<string, KitchenRow[]>();
  for (const r of plan) byTime.set(r.time, [...(byTime.get(r.time) ?? []), r]);
  const q = onlyConfirmed ? "confirmed=1" : "";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/summary?tab=kitchen${onlyConfirmed ? "" : "&confirmed=1"}`} className={buttonVariants({ variant: onlyConfirmed ? "secondary" : "outline", size: "sm" })}>
          {onlyConfirmed ? "✓ Tylko potwierdzone" : "Tylko potwierdzone"}
        </Link>
        <span className="text-sm text-muted-foreground">{plan.length} rezerwacji · {guests} osób</span>
        <div className="ml-auto flex gap-2">
          <Link href={`/print?part=kitchen${q ? `&${q}` : ""}`} className={buttonVariants({ variant: "outline", size: "sm" })}><PrinterIcon /> Drukuj / PDF</Link>
          <a href={`/export/kitchen${q ? `?${q}` : ""}`} download className={buttonVariants({ variant: "outline", size: "sm" })}><DownloadIcon /> CSV</a>
        </div>
      </div>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Do przygotowania</CardTitle>
          {missingPortions > 0 && (
            <span className="flex items-center gap-1.5 text-xs text-warning">
              <AlertTriangleIcon className="size-3.5" /> Brak wyboru dań: {missingPortions} porcji w {missingRes} rezerwacjach
            </span>
          )}
        </CardHeader>
        <CardContent className="space-y-5">
          {setChips.length === 0 && <p className="text-sm text-muted-foreground">Brak zestawów w rezerwacjach.</p>}
          {setChips.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {setChips.map((s) => (
                <span key={s.id} className="rounded-full border bg-muted/40 px-3 py-1 text-sm">{s.name} <b className="tabular-nums">× {s.qty}</b></span>
              ))}
            </div>
          )}
          {dishes.length > 0 && (
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
              {dishes.map((c) => (
                <div key={c.key} className="space-y-1.5 text-sm">
                  <div className="flex items-baseline justify-between">
                    <span className="font-medium">{c.plural}</span>
                    {c.need > 0
                      ? <span className={cn("text-xs tabular-nums", c.picked < c.need ? "text-warning" : "text-success")}>{c.picked} / {c.need}</span>
                      : <span className="text-xs text-muted-foreground">opcjonalnie</span>}
                  </div>
                  {c.need > 0 && <Bar value={c.picked} max={c.need} tone={c.picked < c.need ? "warn" : "ok"} />}
                  {c.rows.map((x) => <div key={x.id} className="flex justify-between"><span>{x.name}</span><b className="tabular-nums">{x.n}</b></div>)}
                  {c.rows.length === 0 && <div className="text-muted-foreground">brak wyboru</div>}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Plan godzinowy</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {plan.length === 0 && <p className="text-sm text-muted-foreground">Brak rezerwacji.</p>}
          {[...byTime.entries()].map(([time, rows]) => (
            <div key={time} className="space-y-1">
              <div className="text-sm"><b className="tabular-nums">{time}</b> <span className="text-muted-foreground">· {rows.length} rez. · {rows.reduce((n, r) => n + r.party, 0)} os.</span></div>
              <div className="divide-y rounded-md border">
                {rows.map((r) => (
                  <div key={r.id} className="grid grid-cols-[3.5rem_6rem_1fr_auto] items-start gap-3 px-3 py-1.5 text-sm">
                    <span className="font-medium tabular-nums">{r.party} os.</span>
                    <span className="truncate text-muted-foreground">{r.tables || "—"}</span>
                    <div className="min-w-0">
                      <div>{r.lines.map((l) => `${l.qty}× ${l.name}`).join(", ") || <span className="text-muted-foreground">bez zestawów</span>}</div>
                      {r.lines.some((l) => l.dishes) && (
                        <div className="text-xs text-muted-foreground">{r.lines.map((l) => l.dishes).filter(Boolean).join(" · ")}</div>
                      )}
                    </div>
                    <span className="flex items-center gap-2 pt-0.5">
                      {r.status === "pending" && <span className="text-xs text-warning">ocz.</span>}
                      {r.missing > 0 && <span title={`Brak wyboru dań: ${r.missing} porcji`} className="size-2 rounded-full bg-primary" />}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

/* ---------------------------------- drobne ---------------------------------- */

function TabLink({ href, on, children }: { href: string; on: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn("rounded-full px-3.5 py-1 text-sm transition-colors", on ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
      {children}
    </Link>
  );
}

function Kpi({ label, value, sub, children }: { label: string; value: string; sub?: string; children?: React.ReactNode }) {
  return (
    <Card className="gap-1 px-4 py-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
      {children}
    </Card>
  );
}

/** Poziomy pasek; `part` = część wyróżniona (np. potwierdzone) */
function Bar({ value, max, part, tone = "ok", className }: { value: number; max: number; part?: number; tone?: "ok" | "warn"; className?: string }) {
  const pct = (n: number) => `${Math.min(100, max ? (n / max) * 100 : 0)}%`;
  return (
    <div className={cn("relative h-2 overflow-hidden rounded-full bg-muted", className)}>
      <div className={cn("absolute inset-y-0 left-0 rounded-full", part !== undefined ? "bg-primary/45" : tone === "warn" ? "bg-primary" : "bg-success")} style={{ width: pct(value) }} />
      {part !== undefined && <div className="absolute inset-y-0 left-0 rounded-full bg-success" style={{ width: pct(part) }} />}
    </div>
  );
}
