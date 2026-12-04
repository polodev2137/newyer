"use client";

import {
  ArrowLeftIcon, CopyIcon, MinusIcon, PlusIcon, RotateCwIcon, SaveIcon, Trash2Icon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveLayout } from "@/lib/actions";
import { chairsFor } from "@/lib/chairs";
import { PRESETS, type Group, type Preset, clampToRoom, computeGroups, freeSpot, magnet, overlaps, snap } from "@/lib/layout";
import type { Room, TableRow } from "@/lib/types";
import { cn } from "@/lib/utils";

type Drag =
  | { mode: "move"; id: string; dx: number; dy: number; startX: number; startY: number }
  | { mode: "resize"; id: string; startW: number; startH: number; px: number; py: number };

export default function LayoutEditor({ initialRooms, initialItems }: { initialRooms: Room[]; initialItems: TableRow[] }) {
  const router = useRouter();
  // brak sal (np. po usunięciu danych demo): zaczynamy od jednej pustej, do zapisania
  const [rooms, setRooms] = useState<Room[]>(() =>
    initialRooms.length ? initialRooms : [{ id: crypto.randomUUID(), name: "Sala 1", sort: 0, w: 1400, h: 900 }],
  );
  const [items, setItems] = useState(initialItems);
  const [baseline, setBaseline] = useState(() => JSON.stringify([initialRooms, initialItems]));
  const [roomId, setRoomId] = useState(() => rooms[0]?.id);
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.8);
  const [pending, start] = useTransition();
  const [conflict, setConflict] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);

  const room = rooms.find((r) => r.id === roomId) ?? rooms[0];
  const roomItems = useMemo(() => items.filter((i) => i.room_id === room?.id), [items, room]);
  const groups = useMemo(() => computeGroups(items), [items]);
  const sel = items.find((i) => i.id === selected) ?? null;
  const dirty = JSON.stringify([rooms, items]) !== baseline;

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const patch = (id: string, p: Partial<TableRow>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  /** nazwa/miejsca połączonego stołu zapisujemy na wszystkich jego składowych razem z podpisem składu */
  const patchGroup = (g: Group, p: Partial<TableRow>) =>
    setItems((xs) => xs.map((x) => (g.ids.includes(x.id) ? { ...x, group_sig: g.sig, ...p } : x)));

  function add(p: Preset) {
    if (!room) return;
    const spot = freeSpot(room, p.w, p.h, roomItems);
    const n = items.filter((i) => i.kind === "table").reduce((m, i) => Math.max(m, parseInt(i.label) || 0), 0) + 1;
    const it: TableRow = {
      id: crypto.randomUUID(), room_id: room.id, kind: p.kind,
      label: p.kind === "table" ? String(n) : (p.label ?? ""),
      seats: p.seats, x: spot.x, y: spot.y, w: p.w, h: p.h, shape: "rect", blocked: false,
    };
    setItems((xs) => [...xs, it]);
    setSelected(it.id);
  }

  function duplicate() {
    if (!sel || !room) return;
    const spot = freeSpot(room, sel.w, sel.h, roomItems);
    const n = items.filter((i) => i.kind === "table").reduce((m, i) => Math.max(m, parseInt(i.label) || 0), 0) + 1;
    const it = { ...sel, id: crypto.randomUUID(), x: spot.x, y: spot.y, label: sel.kind === "table" ? String(n) : sel.label };
    setItems((xs) => [...xs, it]);
    setSelected(it.id);
  }

  function rotate() {
    if (!sel || !room) return;
    const w = sel.h, h = sel.w;
    const c = clampToRoom({ x: sel.x, y: sel.y, w, h }, room);
    // obrót ma 4 pozycje (prawo → dół → lewo → góra); parzysty rot = poziomo, nieparzysty = pionowo
    const horiz = sel.w >= sel.h;
    const cur = sel.rot ?? 0;
    const eff = sel.w === sel.h || horiz === (cur % 2 === 0) ? cur : horiz ? 0 : 1;
    patch(sel.id, { w, h, ...c, rot: (eff + 1) % 4 });
  }

  function remove() {
    if (!sel) return;
    setItems((xs) => xs.filter((x) => x.id !== sel.id));
    setSelected(null);
  }

  function nudge(dx: number, dy: number) {
    if (!sel || !room) return;
    const c = clampToRoom({ ...sel, x: sel.x + dx, y: sel.y + dy }, room);
    const next = { ...sel, ...c };
    if (!roomItems.some((o) => o.id !== sel.id && overlaps(next, o))) patch(sel.id, c);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const step = e.shiftKey ? 20 : 10;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(); }
      else if (e.key.toLowerCase() === "r" && !e.metaKey && !e.ctrlKey) rotate();
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") { e.preventDefault(); duplicate(); }
      else if (e.key === "Escape") setSelected(null);
      else if (e.key === "ArrowLeft") { e.preventDefault(); nudge(-step, 0); }
      else if (e.key === "ArrowRight") { e.preventDefault(); nudge(step, 0); }
      else if (e.key === "ArrowUp") { e.preventDefault(); nudge(0, -step); }
      else if (e.key === "ArrowDown") { e.preventDefault(); nudge(0, step); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ---- przeciąganie ---- */
  function toSvg(e: React.PointerEvent) {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM()!.inverse());
  }

  function onItemDown(e: React.PointerEvent, it: TableRow) {
    e.stopPropagation();
    setSelected(it.id);
    const p = toSvg(e);
    drag.current = { mode: "move", id: it.id, dx: p.x - it.x, dy: p.y - it.y, startX: it.x, startY: it.y };
    svgRef.current!.setPointerCapture(e.pointerId);
  }

  function onResizeDown(e: React.PointerEvent, it: TableRow) {
    e.stopPropagation();
    const p = toSvg(e);
    drag.current = { mode: "resize", id: it.id, startW: it.w, startH: it.h, px: p.x, py: p.y };
    svgRef.current!.setPointerCapture(e.pointerId);
  }

  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !room) return;
    const p = toSvg(e);
    const it = items.find((i) => i.id === d.id);
    if (!it) return;
    const others = roomItems.filter((o) => o.id !== it.id);

    if (d.mode === "move") {
      let x = snap(p.x - d.dx), y = snap(p.y - d.dy);
      if (!e.altKey) ({ x, y } = magnet(it, x, y, others));
      ({ x, y } = clampToRoom({ ...it, x, y }, room));
      patch(it.id, { x, y });
      setConflict(others.some((o) => overlaps({ ...it, x, y }, o)));
    } else {
      const w = Math.max(20, Math.min(room.w - it.x, snap(d.startW + p.x - d.px)));
      const h = Math.max(20, Math.min(room.h - it.y, snap(d.startH + p.y - d.py)));
      patch(it.id, { w, h });
      setConflict(others.some((o) => overlaps({ ...it, w, h }, o)));
    }
  }

  function onUp() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (conflict) {
      // nakładanie się klocków jest niedozwolone – wróć do poprzedniego miejsca
      if (d.mode === "move") patch(d.id, { x: d.startX, y: d.startY });
      else patch(d.id, { w: d.startW, h: d.startH });
      toast.error("Elementy nie mogą się nakładać");
      setConflict(false);
    }
  }

  /* ---- sale ---- */
  function addRoom() {
    const r: Room = { id: crypto.randomUUID(), name: `Sala ${rooms.length + 1}`, sort: rooms.length, w: 1400, h: 900 };
    setRooms([...rooms, r]);
    setRoomId(r.id);
    setSelected(null);
  }
  function removeRoom() {
    if (!room || rooms.length < 2) return;
    const n = roomItems.length;
    if (!confirm(`Usunąć salę „${room.name}”${n ? ` wraz z ${n} elementami` : ""}? Rezerwacje stracą przypisanie do jej stołów.`)) return;
    const rest = rooms.filter((r) => r.id !== room.id);
    setRooms(rest);
    setItems((xs) => xs.filter((i) => i.room_id !== room.id));
    setRoomId(rest[0].id);
    setSelected(null);
  }
  const patchRoom = (p: Partial<Room>) => room && setRooms((rs) => rs.map((r) => (r.id === room.id ? { ...r, ...p } : r)));

  function save() {
    start(async () => {
      const res = await saveLayout(rooms, items);
      if (res?.error) toast.error(res.error);
      else {
        toast.success("Zapisano układ sali");
        setBaseline(JSON.stringify([rooms, items]));
        router.refresh();
      }
    });
  }

  function back() {
    if (dirty && !confirm("Masz niezapisane zmiany. Wyjść bez zapisywania?")) return;
    router.push("/");
  }

  if (!room) return null;
  const selGroup = sel ? groups.get(sel.id) : undefined;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      {/* pasek górny */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3">
        <Button variant="ghost" size="sm" onClick={back}><ArrowLeftIcon /> Wyjdź</Button>
        <span className="hidden text-sm font-semibold tracking-tight sm:block">Edytor sali</span>
        <div className="mx-2 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {rooms.map((r) => (
            <button key={r.id} onClick={() => { setRoomId(r.id); setSelected(null); }}
              className={cn("shrink-0 rounded-md px-3 py-1 text-sm transition-colors", r.id === room.id ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}>
              {r.name}
            </button>
          ))}
          <Button variant="ghost" size="icon-sm" onClick={addRoom} aria-label="Dodaj salę" title="Dodaj salę"><PlusIcon /></Button>
        </div>
        <div className="hidden items-center gap-1 sm:flex">
          <Button variant="ghost" size="icon-sm" onClick={() => setZoom((z) => Math.max(0.3, +(z - 0.1).toFixed(2)))} aria-label="Oddal"><MinusIcon /></Button>
          <button className="w-12 text-center text-xs tabular-nums text-muted-foreground" onClick={() => setZoom(0.8)}>{Math.round(zoom * 100)}%</button>
          <Button variant="ghost" size="icon-sm" onClick={() => setZoom((z) => Math.min(2, +(z + 0.1).toFixed(2)))} aria-label="Przybliż"><PlusIcon /></Button>
        </div>
        <Button size="sm" onClick={save} disabled={pending || !dirty}><SaveIcon /> {pending ? "Zapisywanie…" : dirty ? "Zapisz" : "Zapisano"}</Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* paleta klocków */}
        <aside className="shrink-0 border-b p-3 md:w-56 md:overflow-y-auto md:border-b-0 md:border-r">
          <div className="mb-2 hidden text-xs font-medium uppercase tracking-wide text-muted-foreground md:block">Klocki</div>
          <div className="flex gap-2 overflow-x-auto md:flex-col md:overflow-visible">
            {PRESETS.map((p) => (
              <button key={p.key} onClick={() => add(p)}
                className="flex shrink-0 items-center gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors hover:bg-muted">
                <span className={cn("shrink-0 rounded-[3px] border", p.kind === "table" ? "border-foreground/60 bg-foreground/5" : "border-dashed border-muted-foreground bg-muted")}
                  style={{ width: Math.max(10, p.w / 8), height: Math.max(8, p.h / 8) }} />
                <span>
                  <span className="block font-medium leading-tight">{p.name}</span>
                  <span className="hidden text-xs text-muted-foreground md:block">{p.hint}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="mt-3 hidden text-xs leading-relaxed text-muted-foreground md:block">
            Przeciągnij klocek – przyciągnie się do sąsiada. Stykające się stoliki tworzą jeden większy stół (8/12/16 os.).
            <br /><br />
            <kbd className="rounded border px-1">R</kbd> obróć · <kbd className="rounded border px-1">⌘D</kbd> duplikuj ·
            <kbd className="rounded border px-1">Del</kbd> usuń · strzałki przesuwają · <kbd className="rounded border px-1">Alt</kbd> wyłącza magnes
          </p>
        </aside>

        {/* płótno */}
        <div className="min-h-0 flex-1 overflow-auto bg-muted/30" onPointerDown={() => setSelected(null)}>
          <div className="p-6" style={{ width: room.w * zoom + 48 }}>
            <svg ref={svgRef} width={room.w * zoom} height={room.h * zoom} viewBox={`0 0 ${room.w} ${room.h}`}
              className="touch-none select-none rounded-lg border bg-background shadow-sm"
              onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
              <defs>
                <pattern id="grid" width={20} height={20} patternUnits="userSpaceOnUse">
                  <circle cx={1} cy={1} r={1} className="fill-muted-foreground/30" />
                </pattern>
              </defs>
              <rect width={room.w} height={room.h} fill="url(#grid)" />
              {roomItems.map((it) => {
                const isSel = it.id === selected;
                const g = it.kind === "table" ? groups.get(it.id) : undefined;
                const grouped = !!g && g.ids.length > 1;
                const bad = isSel && conflict;
                return (
                  <g key={it.id} onPointerDown={(e) => onItemDown(e, it)} className="cursor-move">
                    {it.kind === "table" &&
                      chairsFor(it, roomItems.filter((o) => o.id !== it.id)).map((c, i) => (
                        <rect key={i} x={c.x} y={c.y} width={c.w} height={c.h} rx={4.5} className={cn(it.blocked ? "fill-muted-foreground/15" : "fill-muted-foreground/30")} />
                      ))}
                    <rect x={it.x} y={it.y} width={it.w} height={it.h} rx={it.kind === "decor" ? 6 : 8}
                      className={cn(
                        "stroke-[1.5]",
                        it.kind === "decor" ? "fill-muted stroke-muted-foreground/40" : it.blocked ? "fill-muted stroke-border" : "fill-card stroke-border",
                        grouped && "stroke-primary stroke-2",
                        isSel && !bad && "stroke-foreground stroke-[3]",
                        bad && "fill-destructive/15 stroke-destructive",
                      )}
                      strokeDasharray={it.kind === "decor" ? "6 4" : undefined} />
                    {it.label !== "" && (
                      <text x={it.x + it.w / 2} y={it.y + it.h / 2 + (it.kind === "table" ? -6 : 0)} textAnchor="middle" dominantBaseline="middle"
                        className="fill-foreground font-semibold" fontSize={it.kind === "table" ? 20 : 14} pointerEvents="none">{it.label}</text>
                    )}
                    {it.kind === "table" && (
                      <text x={it.x + it.w / 2} y={it.y + it.h / 2 + 14} textAnchor="middle" dominantBaseline="middle" className="fill-muted-foreground" fontSize={12} pointerEvents="none">
                        {it.seats} os.
                      </text>
                    )}
                    {isSel && it.kind === "decor" && (
                      <rect x={it.x + it.w - 8} y={it.y + it.h - 8} width={14} height={14} rx={3} className="cursor-nwse-resize fill-primary" onPointerDown={(e) => onResizeDown(e, it)} />
                    )}
                  </g>
                );
              })}
              {/* sumy miejsc dla połączonych stołów */}
              {[...new Map([...groups.values()].filter((g) => g.ids.length > 1 && roomItems.some((i) => i.id === g.ids[0])).map((g) => [g.id, g])).values()].map((g) => {
                const parts = roomItems.filter((i) => g.ids.includes(i.id));
                const x = Math.min(...parts.map((p) => p.x)), y = Math.min(...parts.map((p) => p.y));
                const text = `${g.custom ? g.name + " · " : ""}${g.seats} os.`;
                const width = Math.max(58, text.length * 7.2 + 20);
                return (
                  <g key={g.id} pointerEvents="none">
                    <rect x={x} y={y - 22} width={width} height={20} rx={10} className="fill-primary" />
                    <text x={x + width / 2} y={y - 12} textAnchor="middle" dominantBaseline="middle" fontSize={12} className="fill-primary-foreground font-semibold">{text}</text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* właściwości */}
        <aside className="shrink-0 space-y-4 overflow-y-auto border-t p-3 md:w-64 md:border-l md:border-t-0">
          {sel ? (
            <div className="space-y-3">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{sel.kind === "table" ? "Stolik" : "Element"}</div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1"><Label>{sel.kind === "table" ? "Numer" : "Opis"}</Label><Input value={sel.label} onChange={(e) => patch(sel.id, { label: e.target.value })} /></div>
                {sel.kind === "table" && (
                  <div className="space-y-1"><Label>Miejsca</Label><Input type="number" min={1} max={Math.abs(sel.w - sel.h) <= 1 ? 4 : undefined} value={sel.seats} onChange={(e) => patch(sel.id, { seats: Math.abs(sel.w - sel.h) <= 1 ? Math.min(4, Math.max(1, Number(e.target.value))) : Number(e.target.value) })} /></div>
                )}
                {sel.kind === "decor" && (
                  <>
                    <div className="space-y-1"><Label>Szer.</Label><Input type="number" min={20} step={10} value={sel.w} onChange={(e) => patch(sel.id, { w: Math.max(20, Number(e.target.value)) })} /></div>
                    <div className="space-y-1"><Label>Wys.</Label><Input type="number" min={20} step={10} value={sel.h} onChange={(e) => patch(sel.id, { h: Math.max(20, Number(e.target.value)) })} /></div>
                  </>
                )}
              </div>
              {sel.kind === "table" && (
                <div className="flex items-center gap-2">
                  <Checkbox id="blocked" checked={sel.blocked} onCheckedChange={(v) => patch(sel.id, { blocked: v === true })} />
                  <Label htmlFor="blocked" className="font-normal">Zablokowany (nie do rezerwacji)</Label>
                </div>
              )}
              {selGroup && selGroup.ids.length > 1 && (
                <div className="space-y-2 rounded-md border border-primary/40 bg-primary/10 p-3">
                  <div className="text-xs font-medium uppercase tracking-wide text-warning">
                    Połączony stół · {selGroup.labels.join(" + ")}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label>Nazwa</Label>
                      <Input value={selGroup.custom ? selGroup.name : ""} placeholder={selGroup.labels.join(" + ")}
                        onChange={(e) => patchGroup(selGroup, { group_name: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>Miejsca</Label>
                      <Input type="number" min={1} inputMode="numeric" value={selGroup.custom || sel.group_seats ? selGroup.seats : ""}
                        placeholder={String(selGroup.ids.reduce((n, id) => n + (items.find((i) => i.id === id)?.seats ?? 0), 0))}
                        onChange={(e) => patchGroup(selGroup, { group_seats: e.target.value === "" ? null : Number(e.target.value) })} />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">Po zmianie składu połączenia nazwa wraca do domyślnej.</p>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={rotate}><RotateCwIcon /> Obróć</Button>
                <Button variant="outline" size="sm" onClick={duplicate}><CopyIcon /> Duplikuj</Button>
                <Button variant="outline" size="sm" onClick={remove} className="text-destructive hover:text-destructive"><Trash2Icon /> Usuń</Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Kliknij element, aby edytować jego właściwości.</p>
          )}

          <div className="space-y-3 border-t pt-4">
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Sala</div>
            <div className="space-y-1"><Label>Nazwa</Label><Input value={room.name} onChange={(e) => patchRoom({ name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1"><Label>Szerokość</Label><Input type="number" min={400} step={100} value={room.w} onChange={(e) => patchRoom({ w: Number(e.target.value) })} /></div>
              <div className="space-y-1"><Label>Wysokość</Label><Input type="number" min={300} step={100} value={room.h} onChange={(e) => patchRoom({ h: Number(e.target.value) })} /></div>
            </div>
            <p className="text-xs text-muted-foreground">
              Stoliki: {roomItems.filter((i) => i.kind === "table").length} · miejsca: {roomItems.filter((i) => i.kind === "table" && !i.blocked).reduce((n, i) => n + i.seats, 0)}
            </p>
            {rooms.length > 1 && (
              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={removeRoom}><Trash2Icon /> Usuń salę</Button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
