"use client";

import { useState } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import { COURSES, itemsFor, needFor, setCourses } from "@/lib/menu";
import type { Course, MenuItem, MenuSet, SetQty } from "@/lib/types";

const labelOf = (c: Course) => COURSES.find((x) => x.key === c)!.label;

/**
 * Wybór dań dla jednego zestawu w rezerwacji.
 * – pozycja, która jest jedyna w daniu, wybiera się sama (bez klikania),
 * – gdy jest wybór, to lista rozwijana przy każdej osobie (półmisek – przy każdej sztuce zestawu),
 * – gdy wszystkie dania mają po jednej pozycji, pokazuje się tylko krótkie podsumowanie.
 * Pola formularza: pick_<zestaw>|<danie>|<pozycja> = liczba porcji.
 */
export default function SetPicks({ set, qty, menu, sets, initial }: { set: MenuSet; qty: number; menu: MenuItem[]; sets: MenuSet[]; initial?: SetQty["picks"] }) {
  // wybrane pozycje jako listy: "<danie>" -> [id, id, ...] (indeks = osoba / sztuka)
  const [sel, setSel] = useState<Record<string, string[]>>(() => {
    const o: Record<string, string[]> = {};
    for (const [c, p] of Object.entries(initial ?? {})) o[c] = Object.entries(p).flatMap(([id, n]) => Array<string>(n).fill(id));
    return o;
  });
  if (qty <= 0) return null;

  const courses = setCourses(set);
  const options = (c: Course) => itemsFor(set, c, menu);
  const valid = (c: Course) => new Set(options(c).filter((m) => m.active || (sel[c] ?? []).includes(m.id)).map((m) => m.id));
  const val = (c: Course, i: number) => {
    const opts = options(c).filter((m) => m.active);
    const cur = sel[c]?.[i];
    if (cur && valid(c).has(cur)) return cur;
    return opts.length === 1 ? opts[0].id : "";
  };
  const change = (c: Course, i: number, id: string) =>
    setSel((m) => {
      const arr = [...(m[c] ?? [])];
      for (let k = 0; k <= i; k++) arr[k] = arr[k] ?? "";
      arr[i] = id;
      return { ...m, [c]: arr };
    });

  const unitCourses = courses.filter((c) => c === "sharing");
  const personCourses = courses.filter((c) => c !== "sharing");
  const persons = qty * set.serves;
  const need = (c: Course) => needFor(set, c, qty);

  const counts = new Map<string, number>(); // "<danie>|<id>" -> porcje
  let missing = 0;
  for (const c of courses) {
    for (let i = 0; i < need(c); i++) {
      const id = val(c, i);
      if (!id) { missing++; continue; }
      counts.set(`${c}|${id}`, (counts.get(`${c}|${id}`) ?? 0) + 1);
    }
  }

  const nameOf = (m: MenuItem) => m.name + (m.set_id !== set.id ? ` (${sets.find((x) => x.id === m.set_id)?.name ?? ""})` : "");
  const fixed = (c: Course) => options(c).filter((m) => m.active).length <= 1;
  const empty = (c: Course) => options(c).filter((m) => m.active).length === 0;
  const allFixed = personCourses.every(fixed);

  const field = (c: Course, i: number) => {
    const opts = options(c).filter((m) => m.active || val(c, i) === m.id);
    if (fixed(c)) {
      return (
        <div key={c} className="min-w-0">
          <div className="text-[11px] text-muted-foreground">{labelOf(c)}</div>
          <div className="truncate py-1 text-sm">{opts[0] ? nameOf(opts[0]) : <span className="text-warning">brak pozycji</span>}</div>
        </div>
      );
    }
    const v = val(c, i);
    return (
      <div key={c} className="min-w-0">
        <div className="text-[11px] text-muted-foreground">{labelOf(c)}</div>
        <NativeSelect value={v} onChange={(e) => change(c, i, e.target.value)} className={`h-8 text-sm ${v ? "" : "border-warning/60"}`}>
          <option value="">— wybierz —</option>
          {opts.map((m) => <option key={m.id} value={m.id}>{nameOf(m)}</option>)}
        </NativeSelect>
      </div>
    );
  };

  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
      {[...counts.entries()].map(([k, n]) => {
        const [c, id] = k.split("|");
        return <input key={k} type="hidden" name={`pick_${set.id}|${c}|${id}`} value={n} />;
      })}

      {unitCourses.map((c) => (
        <div key={c} className="space-y-1.5">
          {Array.from({ length: need(c) }, (_, i) => (
            <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {field(c, i)}
            </div>
          ))}
        </div>
      ))}

      {allFixed ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          {personCourses.map((c) => {
            const m = options(c).find((x) => x.active);
            return (
              <div key={c} className="min-w-0">
                <div className="text-[11px] text-muted-foreground">{labelOf(c)}{persons > 1 && ` · ×${need(c)}`}</div>
                <div className="truncate text-sm">{empty(c) ? <span className="text-warning">brak pozycji</span> : nameOf(m!)}</div>
              </div>
            );
          })}
        </div>
      ) : (
        Array.from({ length: persons }, (_, p) => (
          <div key={p} className="space-y-1">
            {persons > 1 && <div className="text-xs font-medium text-muted-foreground">Gość {p + 1}</div>}
            <div className="grid grid-cols-2 gap-x-3 gap-y-1">{personCourses.map((c) => field(c, p))}</div>
          </div>
        ))
      )}

      {missing > 0 && <p className="text-xs text-warning">Do uzupełnienia: {missing} {missing === 1 ? "danie" : "dań"}.</p>}
    </div>
  );
}
