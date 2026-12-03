"use client";

import { EyeIcon, EyeOffIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteMenuItem, saveMenuItem, saveMenuPull, toggleMenuItem } from "@/lib/actions";
import { COURSES, setCourses } from "@/lib/menu";
import { cn } from "@/lib/utils";
import type { Course, MenuItem, MenuSet } from "@/lib/types";

/** Dania jednego zestawu: własne pozycje + (opcjonalnie) pozycje pobierane z innych zestawów. */
export default function SetMenu({ set, sets, menu }: { set: MenuSet; sets: MenuSet[]; menu: MenuItem[] }) {
  const courses = COURSES.filter((c) => setCourses(set).includes(c.key));
  // pobierać dania mogą zestawy do dzielenia, i to z zestawów jednoosobowych
  const others = set.serves > 1 ? sets.filter((s) => s.serves === 1) : [];
  return (
    <div className="mt-3 grid gap-4 border-t pt-3 md:grid-cols-2">
      {courses.map((c) => (
        <Course key={c.key} set={set} course={c.key} title={c.plural} others={others}
          items={menu.filter((m) => m.set_id === set.id && m.course === c.key)}
          pulled={(set.menu_pull?.[c.key] ?? []).flatMap((id) => menu.filter((m) => m.set_id === id && m.course === c.key).map((m) => ({ ...m, from: sets.find((s) => s.id === id)?.name ?? "" })))} />
      ))}
    </div>
  );
}

function Course({ set, course, title, others, items, pulled }: { set: MenuSet; course: Course; title: string; others: MenuSet[]; items: MenuItem[]; pulled: (MenuItem & { from: string })[] }) {
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ error?: string } | void>, ok?: string) =>
    start(async () => {
      const r = await fn();
      if (r && "error" in r && r.error) toast.error(r.error);
      else if (ok) toast.success(ok);
    });
  const cur = set.menu_pull?.[course] ?? [];
  const toggleFrom = (id: string) => run(() => saveMenuPull(set.id, course, cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>

      {others.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>Pobierz z:</span>
          {others.map((o) => (
            <label key={o.id} className="flex items-center gap-1">
              <input type="checkbox" checked={cur.includes(o.id)} disabled={pending} onChange={() => toggleFrom(o.id)} className="size-3.5 accent-primary" />
              {o.name}
            </label>
          ))}
        </div>
      )}
      {pulled.length > 0 && (
        <ul className="space-y-0.5 text-sm text-muted-foreground">
          {pulled.map((m) => <li key={m.id} className={cn(!m.active && "line-through")}>{m.name} <span className="text-xs">· z: {m.from}</span></li>)}
        </ul>
      )}

      <ul className="space-y-1">
        {items.map((m) => (
          <li key={m.id} className={cn("flex items-center gap-1", !m.active && "opacity-50")}>
            <Input defaultValue={m.name} className="h-8" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== m.name) run(() => saveMenuItem(m.id, course, v), "Zapisano"); }} />
            <Button type="button" variant="ghost" size="icon-sm" title={m.active ? "Ukryj" : "Przywróć"} onClick={() => run(() => toggleMenuItem(m.id, !m.active))}>
              {m.active ? <EyeIcon /> : <EyeOffIcon />}
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" title="Usuń" className="text-destructive hover:text-destructive" onClick={() => { if (confirm(`Usunąć „${m.name}”?`)) run(() => deleteMenuItem(m.id), "Usunięto"); }}>
              <Trash2Icon />
            </Button>
          </li>
        ))}
        {items.length === 0 && pulled.length === 0 && <li className="text-sm text-muted-foreground">Brak pozycji.</li>}
      </ul>
      <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await saveMenuItem(null, course, name, set.id); if (!r.error) setName(""); return r; }); }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nowa pozycja…" className="h-8" />
        <Button size="sm" disabled={pending || !name.trim()}><PlusIcon /> Dodaj</Button>
      </form>
    </div>
  );
}
