"use client";

import { MinusIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { COURSES, isOptional, itemsFor, needFor, setCourses } from "@/lib/menu";
import type { Course, MenuItem, MenuSet, SetQty } from "@/lib/types";

type Counts = Record<string, number>;

/**
 * Wybór dań dla jednego zestawu w rezerwacji – zawsze „ile której pozycji”, nigdy „co dla którego gościa”.
 * – danie z jedną pozycją wypełnia się samo (pokazane tylko jako tekst),
 * – danie z wyborem i 1 porcją do wybrania = lista rozwijana,
 * – danie z wyborem i wieloma porcjami (np. 8 zup) = liczniki − / + przy pozycjach, z licznikiem „wybrano x / y”.
 * Pola formularza: pick_<zestaw>|<danie>|<pozycja> = liczba porcji.
 */
export default function SetPicks({ set, qty, menu, sets, initial }: { set: MenuSet; qty: number; menu: MenuItem[]; sets: MenuSet[]; initial?: SetQty["picks"] }) {
  const [sel, setSel] = useState<Record<string, Counts>>(() => Object.fromEntries(Object.entries(initial ?? {}).map(([c, p]) => [c, { ...p }])));
  if (qty <= 0) return null;

  const nameOf = (m: MenuItem) => m.name + (m.set_id !== set.id ? ` · ${sets.find((x) => x.id === m.set_id)?.name ?? ""}` : "");
  const set1 = (c: Course, id: string) => setSel((m) => ({ ...m, [c]: id ? { [id]: 1 } : {} }));
  const bump = (c: Course, id: string, d: number) =>
    setSel((m) => {
      const cur = { ...(m[c] ?? {}) };
      const n = Math.max(0, (cur[id] ?? 0) + d);
      if (n) cur[id] = n; else delete cur[id];
      return { ...m, [c]: cur };
    });

  const hidden: React.ReactNode[] = [];
  let missing = 0;

  const blocks = setCourses(set).map((c) => {
    const label = COURSES.find((x) => x.key === c)!.label;
    const need = needFor(set, c, qty);
    const optional = isOptional(set, c);
    const active = itemsFor(set, c, menu).filter((m) => m.active);
    const cur = sel[c] ?? {};
    const opts = itemsFor(set, c, menu).filter((m) => m.active || cur[m.id]);

    // jedna pozycja w daniu → wybiera się sama
    if (active.length <= 1 && !optional) {
      const m = active[0];
      if (m) hidden.push(<input key={c} type="hidden" name={`pick_${set.id}|${c}|${m.id}`} value={need} />);
      return (
        <div key={c} className="min-w-0">
          <div className="text-[11px] text-muted-foreground">{label}{need > 1 && ` · ×${need}`}</div>
          <div className="truncate text-sm">{m ? nameOf(m) : <span className="text-warning">brak pozycji – dodaj w zakładce Zestawy</span>}</div>
        </div>
      );
    }

    const got = Object.values(cur).reduce((a, b) => a + b, 0);
    for (const [id, n] of Object.entries(cur)) if (n > 0) hidden.push(<input key={`${c}|${id}`} type="hidden" name={`pick_${set.id}|${c}|${id}`} value={n} />);
    if (!optional) missing += Math.max(0, need - got);

    // jedna porcja do wybrania → lista rozwijana
    if (need === 1) {
      const v = Object.keys(cur).find((id) => cur[id] > 0) ?? "";
      return (
        <div key={c} className="min-w-0">
          <div className="text-[11px] text-muted-foreground">{label}{optional && " · opcjonalnie"}</div>
          <NativeSelect value={v} onChange={(e) => set1(c, e.target.value)} className={`h-8 text-sm ${v || optional ? "" : "border-warning/60"}`}>
            <option value="">{optional ? "— bez —" : "— wybierz —"}</option>
            {opts.map((m) => <option key={m.id} value={m.id}>{nameOf(m)}</option>)}
          </NativeSelect>
        </div>
      );
    }

    // wiele porcji → liczniki przy pozycjach
    return (
      <div key={c} className="col-span-full space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium">{label}{optional && <span className="font-normal text-muted-foreground"> · opcjonalnie</span>}</span>
          <span className={got > need ? "text-destructive" : got === need ? "text-success" : optional ? "text-muted-foreground" : "text-warning"}>
            {optional ? `wybrano ${got} (maks. ${need})` : `wybrano ${got} / ${need}`}
          </span>
        </div>
        <div className="space-y-0.5">
          {opts.map((m) => (
            <div key={m.id} className="flex items-center justify-between gap-2 py-0.5 text-sm">
              <span className={`min-w-0 ${m.active ? "" : "text-muted-foreground"}`}>{m.name}{m.set_id !== set.id && <span className="ml-1.5 text-xs text-muted-foreground">{sets.find((x) => x.id === m.set_id)?.name}</span>}</span>
              <span className="flex shrink-0 items-center gap-1">
                <Button type="button" variant="outline" size="icon-xs" aria-label="mniej" disabled={!cur[m.id]} onClick={() => bump(c, m.id, -1)}><MinusIcon /></Button>
                <span className={`w-5 text-center tabular-nums ${cur[m.id] ? "font-semibold" : "text-muted-foreground"}`}>{cur[m.id] ?? 0}</span>
                <Button type="button" variant="outline" size="icon-xs" aria-label="więcej" disabled={got >= need} onClick={() => bump(c, m.id, 1)}><PlusIcon /></Button>
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  });

  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
      {hidden}
      <div className="grid grid-cols-2 gap-x-3 gap-y-2">{blocks}</div>
      {missing > 0 && <p className="text-xs text-warning">Do wyboru jeszcze: {missing}.</p>}
    </div>
  );
}
