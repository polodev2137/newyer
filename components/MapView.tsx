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
import { computeGroups } from "@/lib/layout";
import { tableStates } from "@/lib/util";
import { cn } from "@/lib/utils";
import type { Reservation, Room, TableRow } from "@/lib/types";

type Kind = "free" | "pending" | "taken" | "blocked";

const FILL: Record<Kind, string> = {
  free: "fill-emerald-500/15 stroke-emerald-600 dark:stroke-emerald-400",
  pending: "fill-amber-500/20 stroke-amber-600 dark:stroke-amber-400",
  taken: "fill-red-500/20 stroke-red-600 dark:stroke-red-400",
  blocked: "fill-muted stroke-muted-foreground",
};
const DOT: Record<Kind, string> = { free: "bg-emerald-500", pending: "bg-amber-500", taken: "bg-red-500", blocked: "bg-zinc-400" };
const LEGEND: [Kind, string][] = [["free", "Wolny"], ["pending", "Oczekująca"], ["taken", "Potwierdzona"], ["blocked", "Zablokowany"]];

export default function MapView({ rooms, items, reservations }: { rooms: Room[]; items: TableRow[]; reservations: Reservation[] }) {
  const [roomId, setRoomId] = useState(rooms[0]?.id);
  const [selected, setSelected] = useState<string | null>(null);
  const [wholeGroup, setWholeGroup] = useState(true);
  const [pending, start] = useTransition();

  const tables = useMemo(() => items.filter((i) => i.kind === "table"), [items]);
  const states = useMemo(() => tableStates(tables, reservations), [tables, reservations]);
  const groups = useMemo(() => computeGroups(items), [items]);
  const room = rooms.find((r) => r.id === roomId) ?? rooms[0];
  const roomItems = items.filter((i) => i.room_id === room?.id);
  const sel = tables.find((t) => t.id === selected) ?? null;
  const group = sel ? groups.get(sel.id) : undefined;
  const groupTables = group ? tables.filter((t) => group.ids.includes(t.id)) : sel ? [sel] : [];
  const groupFree = groupTables.every((t) => !t.blocked && !states.has(t.id));
  const joined = groupTables.length > 1;
  const groupSeats = group && joined ? group.seats : (sel?.seats ?? 0);

  const joinedGroups = useMemo(() => {
    const seen = new Map<string, NonNullable<ReturnType<typeof groups.get>>>();
    for (const i of roomItems) {
      const g = i.kind === "table" ? groups.get(i.id) : undefined;
      if (g && g.ids.length > 1) seen.set(g.id, g);
    }
    return [...seen.values()];
  }, [roomItems, groups]);
  const singles = roomItems.filter((i) => i.kind === "table" && (groups.get(i.id)?.ids.length ?? 1) < 2);

  const kindOf = (t: TableRow): Kind => (t.blocked ? "blocked" : (states.get(t.id)?.kind ?? "free"));
  const unassigned = reservations.filter((r) => r.status !== "cancelled" && r.table_ids.length === 0);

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
    const seats = ts.reduce((n, t) => n + t.seats, 0);
    return { free: free.length, total: ts.length, freeSeats, seats, freeList: free };
  };
  const st = room ? statsFor(room.id) : null;

  // przytnij widok do obszaru z elementami, żeby mapa wypełniała ekran
  const vb = useMemo(() => {
    const PAD = 40;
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

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 overflow-x-auto">
            {rooms.map((r) => (
              <button key={r.id} onClick={() => { setRoomId(r.id); setSelected(null); }}
                className={cn("shrink-0 rounded-md px-3 py-1 text-sm transition-colors", r.id === room.id ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}>
                {r.name} <span className="ml-1 text-xs text-muted-foreground">{statsFor(r.id).freeSeats}</span>
              </button>
            ))}
          </div>
          <div className="ml-auto flex gap-2">
            <Link href="/print?part=map" className={buttonVariants({ variant: "outline", size: "sm" })}><PrinterIcon /> Drukuj</Link>
            <Link href="/map/edit" className={buttonVariants({ variant: "outline", size: "sm" })}><PencilRulerIcon /> Edytuj salę</Link>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {LEGEND.map(([k, label]) => (
            <span key={k} className="flex items-center gap-1.5"><span className={cn("size-2.5 rounded-full", DOT[k])} />{label}</span>
          ))}
        </div>

        <Card className="overflow-x-auto p-2">
          <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className="w-full min-w-[560px] select-none rounded-md bg-muted/30" onClick={(e) => e.target === e.currentTarget && setSelected(null)}>
            {roomItems.filter((i) => i.kind === "decor").map((it) => (
              <g key={it.id} pointerEvents="none">
                <rect x={it.x} y={it.y} width={it.w} height={it.h} rx={3} className="fill-muted stroke-muted-foreground/40 stroke-[2]" strokeDasharray="6 4" />
                {it.label && <text x={it.x + it.w / 2} y={it.y + it.h / 2} textAnchor="middle" dominantBaseline="middle" fontSize={14} className="fill-muted-foreground">{it.label}</text>}
              </g>
            ))}
            {singles.map((it) => (
              <g key={it.id} onClick={() => setSelected(it.id)} className="cursor-pointer">
                <TableShape it={it} kind={kindOf(it)} reservation={states.get(it.id)?.reservation} selected={sel?.id === it.id} />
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
                  <rect x={x0 - 14} y={y0 - 14} width={x1 - x0 + 28} height={y1 - y0 + 28} fill="transparent" />
                  {parts.map((p) => {
                    const dx = p.x + p.w / 2 - cx, dy = p.y + p.h / 2 - cy;
                    const horiz = Math.abs(dx) / (x1 - x0) >= Math.abs(dy) / (y1 - y0);
                    const SPREAD = 14;
                    const tx = horiz ? Math.sign(Math.round(dx)) * SPREAD : 0;
                    const ty = horiz ? 0 : Math.sign(Math.round(dy)) * SPREAD;
                    return (
                      <g key={p.id} className="tm" style={{ ["--tx" as string]: `${tx}px`, ["--ty" as string]: `${ty}px` }} onClick={() => setSelected(p.id)}>
                        <TableShape it={p} kind={kindOf(p)} selected={sel?.id === p.id} hideLabel />
                        <text className="tm-label fill-foreground font-semibold" x={p.x + p.w / 2} y={p.y + p.h / 2 - 6} textAnchor="middle" dominantBaseline="middle" fontSize={18} pointerEvents="none">{p.label}</text>
                        <text className="tm-label fill-muted-foreground" x={p.x + p.w / 2} y={p.y + p.h / 2 + 14} textAnchor="middle" dominantBaseline="middle" fontSize={12} pointerEvents="none">{p.seats} os.</text>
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

        <p className="text-sm text-muted-foreground">
          Wolne stoliki: <b className="text-foreground">{st.free}</b> z {st.total} · wolne miejsca: <b className="text-foreground">{st.freeSeats}</b> z {st.seats}
          {st.free > 0 && <> · {st.freeList.map((t) => `${t.label} (${t.seats})`).join(", ")}</>}
        </p>
      </div>

      <aside className="space-y-3">
        {!sel && <Card className="p-4 text-sm text-muted-foreground">Kliknij stolik, aby zobaczyć rezerwację lub przypisać gościa.</Card>}

        {sel && (
          <Card className="gap-3 p-4">
            <div>
              <h2 className="font-medium">
                {joined && group ? `Połączony stół: ${group.name}` : `Stolik ${sel.label}`}
                <span className="font-normal text-muted-foreground"> · {groupSeats} os.</span>
                {joined && group && <span className="block text-xs font-normal text-muted-foreground">Składowe: {group.labels.join(" + ")}</span>}
              </h2>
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

function TableShape({ it, kind, reservation, selected, hideLabel }: { it: TableRow; kind: Kind; reservation?: Reservation; selected: boolean; hideLabel?: boolean }) {
  return (
    <>
      <rect x={it.x} y={it.y} width={it.w} height={it.h} rx={6} className={cn(FILL[kind], "stroke-[2]", selected && "stroke-foreground stroke-[3]")} />
      {!hideLabel && (
        <>
          <text x={it.x + it.w / 2} y={it.y + it.h / 2 + (reservation ? -9 : -6)} textAnchor="middle" dominantBaseline="middle" fontSize={20} className="fill-foreground font-semibold" pointerEvents="none">{it.label}</text>
          <text x={it.x + it.w / 2} y={it.y + it.h / 2 + (reservation ? 10 : 14)} textAnchor="middle" dominantBaseline="middle" fontSize={12} className="fill-muted-foreground" pointerEvents="none">
            {reservation ? reservation.guest_name.slice(0, Math.max(6, Math.floor(it.w / 9))) : `${it.seats} os.`}
          </text>
        </>
      )}
    </>
  );
}
