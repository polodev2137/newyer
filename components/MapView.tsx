"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { assignTable, saveLayout, unassignTable } from "@/lib/actions";
import { MAP_H, MAP_W } from "@/lib/config";
import { tableStates } from "@/lib/util";
import type { Reservation, TableRow } from "@/lib/types";

const COLORS = {
  free: { fill: "#d1fae5", stroke: "#059669" },
  pending: { fill: "#fef3c7", stroke: "#d97706" },
  taken: { fill: "#fecaca", stroke: "#dc2626" },
  blocked: { fill: "#e7e5e4", stroke: "#78716c" },
};

export default function MapView({ initialTables, reservations }: { initialTables: TableRow[]; reservations: Reservation[] }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<TableRow[]>(initialTables);
  const [selected, setSelected] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const tables = editing ? draft : initialTables;
  const states = useMemo(() => tableStates(tables, reservations), [tables, reservations]);
  const sel = tables.find((t) => t.id === selected) ?? null;

  const totalSeats = tables.filter((t) => !t.blocked).reduce((n, t) => n + t.seats, 0);
  const freeTables = tables.filter((t) => !t.blocked && !states.has(t.id));
  const freeSeats = freeTables.reduce((n, t) => n + t.seats, 0);
  const unassigned = reservations.filter((r) => r.status !== "cancelled" && r.table_ids.length === 0);

  const colorOf = (t: TableRow) => (t.blocked ? COLORS.blocked : COLORS[states.get(t.id)?.kind ?? "free"]);

  function toSvg(e: React.PointerEvent) {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM()!.inverse());
  }

  function onDown(e: React.PointerEvent, t: TableRow) {
    setSelected(t.id);
    setMsg(null);
    if (!editing) return;
    const p = toSvg(e);
    drag.current = { id: t.id, dx: p.x - t.x, dy: p.y - t.y };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  }
  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const p = toSvg(e);
    setDraft((ts) =>
      ts.map((t) =>
        t.id === d.id
          ? {
              ...t,
              x: Math.min(MAP_W - t.w, Math.max(0, Math.round((p.x - d.dx) / 10) * 10)),
              y: Math.min(MAP_H - t.h, Math.max(0, Math.round((p.y - d.dy) / 10) * 10)),
            }
          : t,
      ),
    );
  }

  const patch = (id: string, p: Partial<TableRow>) => setDraft((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t)));

  function addTable() {
    const n = draft.length + 1;
    const t: TableRow = { id: crypto.randomUUID(), label: String(n), seats: 4, x: 20, y: 20, w: 90, h: 90, shape: "rect", blocked: false };
    setDraft([...draft, t]);
    setSelected(t.id);
  }
  function save() {
    start(async () => {
      const res = await saveLayout(draft);
      if (res?.error) setMsg(res.error);
      else {
        setMsg("Zapisano układ sali.");
        setEditing(false);
      }
    });
  }
  function run(fn: () => Promise<{ error?: string } | undefined>) {
    start(async () => {
      const res = await fn();
      setMsg(res?.error ?? null);
    });
  }

  const state = sel ? states.get(sel.id) : undefined;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <Legend color={COLORS.free} label="Wolny" />
          <Legend color={COLORS.pending} label="Oczekująca" />
          <Legend color={COLORS.taken} label="Potwierdzona" />
          <Legend color={COLORS.blocked} label="Zablokowany" />
          <div className="ml-auto flex gap-2">
            {editing ? (
              <>
                <button className="btn-ghost" onClick={addTable}>+ Stół</button>
                <button className="btn-ghost" onClick={() => { setDraft(initialTables); setEditing(false); setSelected(null); }}>Anuluj</button>
                <button className="btn" onClick={save} disabled={pending}>{pending ? "Zapisywanie…" : "Zapisz układ"}</button>
              </>
            ) : (
              <button className="btn-ghost" onClick={() => { setDraft(initialTables); setEditing(true); }}>Edytuj układ</button>
            )}
          </div>
        </div>

        <div className="card !p-2">
          <svg ref={svgRef} viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="w-full touch-none select-none rounded-lg bg-stone-50"
            onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onClick={(e) => e.target === svgRef.current && setSelected(null)}>
            {editing && (
              <g stroke="#e7e5e4" strokeWidth={1}>
                {Array.from({ length: MAP_W / 50 }, (_, i) => <line key={"v" + i} x1={i * 50} y1={0} x2={i * 50} y2={MAP_H} />)}
                {Array.from({ length: MAP_H / 50 }, (_, i) => <line key={"h" + i} x1={0} y1={i * 50} x2={MAP_W} y2={i * 50} />)}
              </g>
            )}
            {tables.map((t) => {
              const c = colorOf(t);
              const r = states.get(t.id)?.reservation;
              const isSel = t.id === selected;
              const common = { fill: c.fill, stroke: isSel ? "#1c1917" : c.stroke, strokeWidth: isSel ? 4 : 2 };
              return (
                <g key={t.id} onPointerDown={(e) => onDown(e, t)} style={{ cursor: editing ? "move" : "pointer" }}>
                  {t.shape === "round" ? (
                    <ellipse cx={t.x + t.w / 2} cy={t.y + t.h / 2} rx={t.w / 2} ry={t.h / 2} {...common} />
                  ) : (
                    <rect x={t.x} y={t.y} width={t.w} height={t.h} rx={10} {...common} />
                  )}
                  <text x={t.x + t.w / 2} y={t.y + t.h / 2 - (r ? 6 : 0)} textAnchor="middle" dominantBaseline="middle" fontSize={20} fontWeight={700} fill="#1c1917">{t.label}</text>
                  <text x={t.x + t.w / 2} y={t.y + t.h / 2 + (r ? 12 : 18)} textAnchor="middle" dominantBaseline="middle" fontSize={12} fill="#44403c">
                    {r ? `${r.guest_name.slice(0, Math.max(6, Math.floor(t.w / 8)))}` : `${t.seats} os.`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <p className="text-sm text-stone-500">
          Wolne stoły: <b>{freeTables.length}</b> z {tables.filter((t) => !t.blocked).length} · wolne miejsca: <b>{freeSeats}</b> z {totalSeats}
          {freeTables.length > 0 && <> · do zagospodarowania: {freeTables.map((t) => `${t.label} (${t.seats})`).join(", ")}</>}
        </p>
      </div>

      <aside className="space-y-3">
        {msg && <p className="rounded-lg bg-stone-100 px-3 py-2 text-sm">{msg}</p>}

        {!sel && <div className="card text-sm text-stone-500">{editing ? "Przeciągaj stoły, kliknij stół, aby edytować jego właściwości." : "Kliknij stół, aby zobaczyć rezerwację lub przypisać gościa."}</div>}

        {sel && editing && (
          <div className="card space-y-3">
            <h2 className="font-medium">Stół {sel.label}</h2>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Numer</label><input className="input" value={sel.label} onChange={(e) => patch(sel.id, { label: e.target.value })} /></div>
              <div><label className="label">Miejsca</label><input className="input" type="number" min={1} value={sel.seats} onChange={(e) => patch(sel.id, { seats: Number(e.target.value) })} /></div>
              <div><label className="label">Szerokość</label><input className="input" type="number" min={30} step={10} value={sel.w} onChange={(e) => patch(sel.id, { w: Number(e.target.value) })} /></div>
              <div><label className="label">Wysokość</label><input className="input" type="number" min={30} step={10} value={sel.h} onChange={(e) => patch(sel.id, { h: Number(e.target.value) })} /></div>
            </div>
            <select className="input" value={sel.shape} onChange={(e) => patch(sel.id, { shape: e.target.value as "rect" | "round" })}>
              <option value="rect">Prostokątny</option>
              <option value="round">Okrągły</option>
            </select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sel.blocked} onChange={(e) => patch(sel.id, { blocked: e.target.checked })} /> Zablokowany (np. nieużywany)</label>
            <button className="text-sm text-red-600 hover:underline" onClick={() => { setDraft(draft.filter((t) => t.id !== sel.id)); setSelected(null); }}>Usuń stół</button>
          </div>
        )}

        {sel && !editing && (
          <div className="card space-y-3">
            <h2 className="font-medium">Stół {sel.label} <span className="font-normal text-stone-500">· {sel.seats} os.</span></h2>
            {sel.blocked && <p className="text-sm text-stone-500">Stół zablokowany. Odblokuj go w edycji układu.</p>}
            {state && (
              <div className="space-y-2 text-sm">
                <div>
                  <Link href={`/reservations/${state.reservation.id}`} className="font-medium underline">{state.reservation.guest_name}</Link>
                  <div className="text-stone-600">{state.reservation.time} · {state.reservation.party_size} os. · {state.reservation.phone}</div>
                  <div className="text-stone-500">{state.kind === "taken" ? "Potwierdzona" : "Oczekująca"}</div>
                </div>
                <button className="btn-ghost" disabled={pending} onClick={() => run(() => unassignTable(state.reservation.id, sel.id))}>Zwolnij stół</button>
              </div>
            )}
            {!state && !sel.blocked && (
              <div className="space-y-2">
                <p className="text-sm text-stone-600">Przypisz rezerwację ({unassigned.length} bez stołu):</p>
                {unassigned.length === 0 && <p className="text-sm text-stone-500">Wszystkie aktywne rezerwacje mają już stół.</p>}
                <ul className="max-h-72 space-y-1 overflow-auto">
                  {unassigned.map((r) => (
                    <li key={r.id}>
                      <button disabled={pending} onClick={() => run(() => assignTable(r.id, sel.id))}
                        className="flex w-full items-center justify-between rounded-lg border border-stone-200 px-3 py-2 text-left text-sm hover:bg-stone-50">
                        <span>{r.guest_name}<span className="block text-xs text-stone-500">{r.time} · {r.status === "confirmed" ? "potwierdzona" : "oczekująca"}</span></span>
                        <span className={`font-medium ${r.party_size > sel.seats ? "text-red-600" : ""}`}>{r.party_size} os.</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

function Legend({ color, label }: { color: { fill: string; stroke: string }; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="inline-block size-4 rounded" style={{ background: color.fill, border: `2px solid ${color.stroke}` }} />
      {label}
    </span>
  );
}
