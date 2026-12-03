"use client";

import { PencilRulerIcon, PrinterIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import StatusBadge from "@/components/StatusBadge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { assignTables, unassignTables } from "@/lib/actions";
import { chairsFor } from "@/lib/chairs";
import { picksText } from "@/lib/menu";
import { computeGroups } from "@/lib/layout";
import { pln, tableStates } from "@/lib/util";
import { cn } from "@/lib/utils";
import type { MenuItem, MenuSet, Reservation, Room, TableRow } from "@/lib/types";

type Kind = "free" | "pending" | "taken" | "blocked";

/** wolny = neutralny, oczekująca = bursztyn (kolor główny), potwierdzona = zielony */
const ACCENT: Record<Kind, string> = {
  free: "fill-muted-foreground/30",
  pending: "fill-primary",
  taken: "fill-success",
  blocked: "fill-muted-foreground/20",
};
const DOT: Record<Kind, string> = { free: "bg-muted-foreground/40", pending: "bg-primary", taken: "bg-success", blocked: "bg-muted-foreground/25" };
const STATUS_TEXT: Record<Kind, string> = { free: "fill-muted-foreground", pending: "fill-warning", taken: "fill-success", blocked: "fill-muted-foreground" };
const LEGEND: [Kind, string][] = [["free", "Wolny"], ["pending", "Oczekująca"], ["taken", "Potwierdzona"], ["blocked", "Zablokowany"]];

export default function MapView({ rooms, items, reservations, sets, menu }: { rooms: Room[]; items: TableRow[]; reservations: Reservation[]; sets: MenuSet[]; menu: MenuItem[] }) {
  const [roomId, setRoomId] = useState(rooms[0]?.id);
  const [selected, setSelected] = useState<string | null>(null);
  const [wholeGroup, setWholeGroup] = useState(true);
  const [pending, start] = useTransition();

  const tables = useMemo(() => items.filter((i) => i.kind === "table"), [items]);
  const states = useMemo(() => tableStates(tables, reservations), [tables, reservations]);
  const groups = useMemo(() => computeGroups(items), [items]);
  const room = rooms.find((r) => r.id === roomId) ?? rooms[0];
  const roomItems = useMemo(() => items.filter((i) => i.room_id === room?.id), [items, room]);
  const sel = tables.find((t) => t.id === selected) ?? null;
  const group = sel ? groups.get(sel.id) : undefined;
  const groupTables = group ? tables.filter((t) => group.ids.includes(t.id)) : sel ? [sel] : [];
  const groupFree = groupTables.every((t) => !t.blocked && !states.has(t.id));
  const joined = groupTables.length > 1;
  const groupSeats = group && joined ? group.seats : (sel?.seats ?? 0);

  const kindOf = (t: TableRow): Kind => (t.blocked ? "blocked" : (states.get(t.id)?.kind ?? "free"));
  const unassigned = reservations.filter((r) => r.status !== "cancelled" && r.table_ids.length === 0);

  const joinedGroups = useMemo(() => {
    const seen = new Map<string, NonNullable<ReturnType<typeof groups.get>>>();
    for (const i of roomItems) {
      const g = i.kind === "table" ? groups.get(i.id) : undefined;
      if (g && g.ids.length > 1) seen.set(g.id, g);
    }
    return [...seen.values()];
  }, [roomItems, groups]);
  const singles = roomItems.filter((i) => i.kind === "table" && (groups.get(i.id)?.ids.length ?? 1) < 2);

  const statsFor = (rid: string) => {
    const ts = tables.filter((t) => t.room_id === rid && !t.blocked);
    const free = ts.filter((t) => !states.has(t.id));
    // wolne miejsca: dla w pełni wolnego, połączonego stołu z ręcznie ustawioną liczbą miejsc liczymy jego wartość
    const seen = new Set<string>();
    let freeSeats = 0;
    for (const t of free) {
      const g = groups.get(t.id);
      if (g && g.ids.length > 1 && g.custom && g.ids.every((id) => free.some((f) => f.id === id))) {
        if (!seen.has(g.id)) { seen.add(g.id); freeSeats += g.seats; }
      } else freeSeats += t.seats;
    }
    const seatsOf = (k: "taken" | "pending") => ts.filter((t) => states.get(t.id)?.kind === k).reduce((n, t) => n + t.seats, 0);
    return {
      free: free.length,
      pending: ts.filter((t) => states.get(t.id)?.kind === "pending").length,
      taken: ts.filter((t) => states.get(t.id)?.kind === "taken").length,
      total: ts.length,
      freeSeats,
      seats: ts.reduce((n, t) => n + t.seats, 0),
      takenSeats: seatsOf("taken"),
      pendingSeats: seatsOf("pending"),
    };
  };
  const st = room ? statsFor(room.id) : null;

  // przytnij widok do obszaru z elementami (z miejscem na krzesła), żeby mapa wypełniała ekran
  const vb = useMemo(() => {
    const PAD = 50;
    if (!roomItems.length) return { x: 0, y: 0, w: 640, h: 360 };
    const x0 = Math.max(0, Math.min(...roomItems.map((i) => i.x)) - PAD);
    const y0 = Math.max(0, Math.min(...roomItems.map((i) => i.y)) - PAD);
    const x1 = Math.min(room!.w, Math.max(...roomItems.map((i) => i.x + i.w)) + PAD);
    const y1 = Math.min(room!.h, Math.max(...roomItems.map((i) => i.y + i.h)) + PAD);
    return { x: x0, y: y0, w: Math.max(480, x1 - x0), h: Math.max(300, y1 - y0) };
  }, [roomItems, room]);

  function run(fn: () => Promise<{ error?: string } | undefined>, ok: string) {
    start(async () => {
      const res = await fn();
      if (res?.error) toast.error(res.error);
      else toast.success(ok);
    });
  }

  if (!room || !st) return <Card className="p-8 text-center text-sm text-muted-foreground">Brak sal. Dodaj salę w edytorze.</Card>;
  const state = sel ? states.get(sel.id) : undefined;
  const occ = st.seats ? Math.round(((st.takenSeats + st.pendingSeats) / st.seats) * 100) : 0;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full border bg-card p-1">
            {rooms.map((r) => (
              <button key={r.id} onClick={() => { setRoomId(r.id); setSelected(null); }}
                className={cn("shrink-0 rounded-full px-3.5 py-1 text-sm transition-colors", r.id === room.id ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                {r.name}
              </button>
            ))}
          </div>
          <div className="hidden items-center gap-3 rounded-full border bg-card px-3.5 py-1.5 text-xs text-muted-foreground md:flex">
            {LEGEND.map(([k, label]) => (
              <span key={k} className="flex items-center gap-1.5"><span className={cn("size-2 rounded-full", DOT[k])} />{label}</span>
            ))}
          </div>
          <div className="ml-auto flex gap-2">
            <Link href="/print?part=map" className={buttonVariants({ variant: "outline", size: "sm" })}><PrinterIcon /> Drukuj</Link>
            <Link href="/map/edit" className={buttonVariants({ variant: "outline", size: "sm" })}><PencilRulerIcon /> Edytuj salę</Link>
          </div>
        </div>

        <Card className="overflow-x-auto p-2">
          <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className="w-full min-w-[560px] select-none rounded-lg bg-muted/40" onClick={(e) => e.target === e.currentTarget && setSelected(null)}>
            {roomItems.filter((i) => i.kind === "decor").map((it) => <Decor key={it.id} it={it} />)}
            {singles.map((it) => (
              <g key={it.id} onClick={() => setSelected(it.id)} className="cursor-pointer">
                <TableGlyph it={it} kind={kindOf(it)} reservation={states.get(it.id)?.reservation} selected={sel?.id === it.id} others={roomItems.filter((o) => o.id !== it.id)} />
              </g>
            ))}
            {joinedGroups.map((g) => {
              const parts = roomItems.filter((i) => g.ids.includes(i.id));
              const x0 = Math.min(...parts.map((p) => p.x)), y0 = Math.min(...parts.map((p) => p.y));
              const x1 = Math.max(...parts.map((p) => p.x + p.w)), y1 = Math.max(...parts.map((p) => p.y + p.h));
              const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
              const res = parts.map((p) => states.get(p.id)?.reservation).find(Boolean);
              const open = !!sel && g.ids.includes(sel.id);
              return (
                <g key={g.id} className="tg cursor-pointer" data-open={open}>
                  <rect x={x0 - 18} y={y0 - 30} width={x1 - x0 + 36} height={y1 - y0 + 60} fill="transparent" />
                  {parts.map((p) => {
                    const dx = p.x + p.w / 2 - cx, dy = p.y + p.h / 2 - cy;
                    const horiz = Math.abs(dx) / (x1 - x0) >= Math.abs(dy) / (y1 - y0);
                    const SPREAD = 14;
                    const tx = horiz ? Math.sign(Math.round(dx)) * SPREAD : 0;
                    const ty = horiz ? 0 : Math.sign(Math.round(dy)) * SPREAD;
                    return (
                      <g key={p.id} className="tm" style={{ ["--tx" as string]: `${tx}px`, ["--ty" as string]: `${ty}px` }} onClick={() => setSelected(p.id)}>
                        <TableGlyph it={p} kind={kindOf(p)} selected={sel?.id === p.id} hideText others={roomItems.filter((o) => o.id !== p.id)} />
                        <text className="tm-label fill-foreground font-semibold" x={p.x + 12} y={p.y + 24} fontSize={17} pointerEvents="none">{p.label}</text>
                        <text className="tm-label fill-muted-foreground" x={p.x + 12} y={p.y + 42} fontSize={12} pointerEvents="none">{p.seats} os.</text>
                      </g>
                    );
                  })}
                  <g className="g-label" pointerEvents="none">
                    <text x={cx} y={cy - 8} textAnchor="middle" dominantBaseline="middle" fontSize={22} className="fill-foreground stroke-card stroke-[5px] font-semibold [paint-order:stroke]">{g.name}</text>
                    <text x={cx} y={cy + 14} textAnchor="middle" dominantBaseline="middle" fontSize={13} className="fill-muted-foreground stroke-card stroke-[4px] [paint-order:stroke]">
                      {res ? res.guest_name.slice(0, 24) : `${g.seats} os.`}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </Card>

        <Card className="flex-row flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm">
          <span className="font-medium">Stoliki</span>
          <Count dot={DOT.free} label="Wolne" n={st.free} />
          <Count dot={DOT.pending} label="Oczekujące" n={st.pending} />
          <Count dot={DOT.taken} label="Potwierdzone" n={st.taken} />
          <div className="ml-auto flex min-w-48 flex-1 items-center gap-3 sm:max-w-sm">
            <span className="text-muted-foreground">Zapełnienie</span>
            <div className="flex h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <div className="bg-success" style={{ width: `${st.seats ? (st.takenSeats / st.seats) * 100 : 0}%` }} />
              <div className="bg-primary" style={{ width: `${st.seats ? (st.pendingSeats / st.seats) * 100 : 0}%` }} />
            </div>
            <span className="w-10 text-right font-semibold tabular-nums">{occ}%</span>
          </div>
          <div className="basis-full text-xs text-muted-foreground">Wolne miejsca: <b className="text-foreground">{st.freeSeats}</b> z {st.seats}</div>
        </Card>
      </div>

      <aside className="space-y-3">
        {!sel && <Card className="p-4 text-sm text-muted-foreground">Kliknij stolik, aby zobaczyć rezerwację lub przypisać gościa.</Card>}

        {sel && (
          <Card className="gap-3 p-4">
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">{room.name}</div>
              <h2 className="font-medium">
                {joined && group ? `Połączony stół: ${group.name}` : `Stolik ${sel.label}`}
                <span className="font-normal text-muted-foreground"> · {groupSeats} os.</span>
              </h2>
              {joined && group && <div className="text-xs text-muted-foreground">Składowe: {group.labels.join(" + ")}</div>}
            </div>

            {sel.blocked && <p className="text-sm text-muted-foreground">Stolik zablokowany. Odblokuj go w edytorze sali.</p>}

            {state && (
              <div className="space-y-3 text-sm">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Link href={`/reservations/${state.reservation.id}`} className="font-medium underline-offset-4 hover:underline">{state.reservation.guest_name}</Link>
                    <StatusBadge status={state.reservation.status} />
                  </div>
                  <div className="text-muted-foreground">{state.reservation.time} · {state.reservation.party_size} os. · {state.reservation.phone}</div>
                  <div className="text-muted-foreground">Stoły: {state.reservation.table_ids.map((id) => tables.find((t) => t.id === id)?.label ?? "?").join(", ")}</div>
                </div>
                <ReservationBill r={state.reservation} sets={sets} menu={menu} />
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => unassignTables(state.reservation.id, [sel.id]), "Zwolniono stolik")}>Zwolnij ten stolik</Button>
                  {state.reservation.table_ids.length > 1 && (
                    <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => unassignTables(state.reservation.id), "Zwolniono wszystkie")}>Zwolnij wszystkie</Button>
                  )}
                </div>
              </div>
            )}

            {!state && !sel.blocked && (
              <div className="space-y-3">
                {joined && groupFree && (
                  <div className="flex items-center gap-2">
                    <Checkbox id="whole" checked={wholeGroup} onCheckedChange={(v) => setWholeGroup(v === true)} />
                    <Label htmlFor="whole" className="font-normal">Przypisz do całego połączonego stołu</Label>
                  </div>
                )}
                <p className="text-sm text-muted-foreground">Rezerwacje bez stołu ({unassigned.length}):</p>
                {unassigned.length === 0 && <p className="text-sm text-muted-foreground">Wszystkie aktywne rezerwacje mają już stół.</p>}
                <ul className="max-h-80 space-y-1 overflow-auto">
                  {unassigned.map((r) => {
                    const ids = joined && wholeGroup && groupFree ? groupTables.map((t) => t.id) : [sel.id];
                    const seats = ids.length > 1 ? groupSeats : sel.seats;
                    return (
                      <li key={r.id}>
                        <button disabled={pending} onClick={() => run(() => assignTables(r.id, ids), "Przypisano")}
                          className="flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors hover:bg-muted">
                          <span>{r.guest_name}<span className="block text-xs text-muted-foreground">{r.time} · {r.status === "confirmed" ? "potwierdzona" : "oczekująca"}</span></span>
                          <span className={cn("font-medium tabular-nums", r.party_size > seats && "text-destructive")}>{r.party_size} / {seats}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </Card>
        )}
      </aside>
    </div>
  );
}

function Count({ dot, label, n }: { dot: string; label: string; n: number }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("size-2 rounded-full", dot)} />
      <span className="text-muted-foreground">{label}</span>
      <b className="tabular-nums">{n}</b>
    </span>
  );
}

function Decor({ it }: { it: TableRow }) {
  const wall = it.label === "";
  return (
    <g pointerEvents="none">
      <rect x={it.x} y={it.y} width={it.w} height={it.h} rx={wall ? 2 : 8} className={wall ? "fill-muted-foreground/35" : "fill-card stroke-border stroke-[1.5]"} />
      {it.label && (
        <text x={it.x + it.w / 2} y={it.y + it.h / 2} textAnchor="middle" dominantBaseline="middle" fontSize={it.h < 40 ? 11 : 13} letterSpacing={1.5} className="fill-muted-foreground font-medium uppercase">
          {it.label}
        </text>
      )}
    </g>
  );
}

/** Stół jako karta z paskiem statusu i krzesłami po zewnętrznych bokach. */
function TableGlyph({ it, kind, reservation, selected, hideText, others }: { it: TableRow; kind: Kind; reservation?: Reservation; selected: boolean; hideText?: boolean; others: TableRow[] }) {
  const chairs = chairsFor(it, others);
  const small = it.w < 100;
  return (
    <>
      {chairs.map((c, i) => <rect key={i} x={c.x} y={c.y} width={c.w} height={c.h} rx={4.5} className={ACCENT[kind]} />)}
      <rect x={it.x} y={it.y} width={it.w} height={it.h} rx={8} className={cn("fill-card stroke-border stroke-[1.5]", kind === "blocked" && "fill-muted", selected && "stroke-foreground stroke-[3]")} />
      <rect x={it.x + 1} y={it.y + 9} width={4} height={it.h - 18} rx={2} className={ACCENT[kind]} />
      {!hideText && (
        <>
          <text x={it.x + 14} y={it.y + 25} fontSize={17} className="fill-foreground font-semibold" pointerEvents="none">{it.label}</text>
          <text x={it.x + it.w - 10} y={it.y + 24} textAnchor="end" fontSize={11} className="fill-muted-foreground" pointerEvents="none">{it.seats} os.</text>
          <text x={it.x + 14} y={it.y + 44} fontSize={11.5} className={cn(STATUS_TEXT[kind], "font-medium")} pointerEvents="none">
            {kind === "free" ? "Wolny" : kind === "blocked" ? "Zablokowany" : reservation ? `${kind === "pending" ? "Ocz." : "Potw."} ${reservation.time}` : ""}
          </text>
          {reservation && (
            <text x={it.x + 14} y={it.y + (small ? 62 : 64)} fontSize={11.5} className="fill-foreground" pointerEvents="none">
              {reservation.guest_name.slice(0, Math.max(8, Math.floor((it.w - 24) / 6.2)))}
            </text>
          )}
          {reservation && it.h >= 90 && (
            <text x={it.x + 14} y={it.y + it.h - 10} fontSize={10.5} className="fill-muted-foreground" pointerEvents="none">
              {reservation.party_size} os.
            </text>
          )}
        </>
      )}
    </>
  );
}

function ReservationBill({ r, sets, menu }: { r: Reservation; sets: MenuSet[]; menu: MenuItem[] }) {
  const lines = r.sets.map((q) => {
    const set = sets.find((x) => x.id === q.set_id);
    const opts = picksText(q, menu);
    return { id: q.set_id, name: set?.name ?? "?", qty: q.qty, sum: (set?.price ?? 0) * q.qty, opts };
  });
  const total = lines.reduce((a, l) => a + l.sum, 0);
  const paid = r.deposit ? Number(r.deposit_amount ?? 0) : 0;
  return (
    <div className="space-y-2 rounded-md border bg-muted/30 p-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">Zestawy</div>
      {lines.length === 0 && <p className="text-muted-foreground">Brak wybranych zestawów.</p>}
      {lines.map((l) => (
        <div key={l.id} className="flex items-start justify-between gap-2">
          <span>{l.qty}× {l.name}{l.opts && <span className="block whitespace-pre-line text-xs text-muted-foreground">{l.opts.split(" · ").join("\n")}</span>}</span>
          <span className="tabular-nums">{pln(l.sum)}</span>
        </div>
      ))}
      <div className="space-y-1 border-t pt-2">
        <div className="flex justify-between font-medium"><span>Rachunek za zestawy</span><span className="tabular-nums">{pln(total)}</span></div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Zadatek</span>
          {paid > 0 ? <span className="tabular-nums text-success">− {pln(paid)}</span> : <span className="text-muted-foreground">{r.deposit ? "wpłacony" : "brak"}</span>}
        </div>
        {paid > 0 && <div className="flex justify-between font-medium"><span>Do zapłaty</span><span className="tabular-nums">{pln(Math.max(0, total - paid))}</span></div>}
      </div>
    </div>
  );
}
